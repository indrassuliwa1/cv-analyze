import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  MAX_CV_CHARS,
  MAX_FILE_BYTES,
  MAX_JOB_CHARS,
  MIN_CV_CHARS,
  SUPPORTED_EXTENSIONS,
  extractTextFromFile,
  getFileExtension,
  normalizeExtractedText,
} from "@/lib/extract-text";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import type { AnalysisResult, JobRecommendation } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
const ANALYZE_LIMIT = 10;
const ANALYZE_WINDOW_MS = 10 * 60 * 1000;

const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
const ai = new GoogleGenAI({ apiKey });

const SYSTEM_INSTRUCTION = `Kamu adalah sistem ATS (Applicant Tracking System) profesional dan Recruiter Ahli.
Tugasmu adalah menganalisis teks CV dan mengevaluasi kesesuaiannya dengan kualifikasi atau standar industri.

WAJIB merespons HANYA dalam format JSON murni dan valid tanpa teks pembuka, penutup, atau markdown formatting (tanpa backticks \`\`\`json atau \`\`\`).

Struktur JSON yang WAJIB dipatuhi:
{
  "score": <angka integer 0-100>,
  "summary": "<string ringkasan komprehensif evaluasi>",
  "strengths": [
    "<string syarat/kualifikasi yang berhasil dipenuhi>",
    "<string kekuatan profil berikutnya>"
  ],
  "missing_keywords": [
    "<string skill atau kata kunci penting yang tidak ditemukan di CV>",
    "<string skill berikutnya>"
  ],
  "suggestions": [
    "<string saran taktis merombak atau meningkatkan kalimat di CV>",
    "<string saran taktis berikutnya>"
  ],
  "job_recommendations": [
    {
      "title": "<string judul posisi yang cocok>",
      "reason": "<string alasan singkat kecocokan>",
      "match_score": <angka integer 0-100>,
      "skills_match": ["<string skill pendukung>"]
    }
  ]
}`;

interface AnalyzePayload {
  cvText: string;
  jobRequirements: string;
}

class PayloadError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function isFile(value: FormDataEntryValue | null): value is File {
  return typeof value === "object" && value !== null && "arrayBuffer" in value;
}

async function readPayload(req: NextRequest): Promise<AnalyzePayload> {
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    const jobDescription = form.get("jobDescription");
    const jobRequirements =
      typeof jobDescription === "string" ? jobDescription.trim() : "";

    if (!isFile(file)) {
      throw new PayloadError("Berkas CV wajib diunggah.", 400);
    }

    if (file.size === 0) {
      throw new PayloadError("Berkas CV kosong.", 400);
    }

    if (file.size > MAX_FILE_BYTES) {
      throw new PayloadError("Ukuran file melebihi batas maksimal 5 MB.", 413);
    }

    const extension = getFileExtension(file.name);
    if (!SUPPORTED_EXTENSIONS.includes(extension as (typeof SUPPORTED_EXTENSIONS)[number])) {
      throw new PayloadError(
        "Format file tidak didukung. Gunakan PDF, DOCX, atau TXT.",
        415
      );
    }

    const extracted = normalizeExtractedText(await extractTextFromFile(file));

    if (extracted.length < MIN_CV_CHARS) {
      throw new PayloadError(
        "Teks tidak dapat dibaca dari berkas ini (kemungkinan PDF hasil scan). Gunakan PDF berbasis teks atau tempel teks CV secara manual.",
        422
      );
    }

    return { cvText: extracted, jobRequirements };
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new PayloadError("Format permintaan tidak valid.", 400);
  }

  const { cvText, targetRole, jobDescription } = (body ?? {}) as Record<string, unknown>;
  const jobRequirements =
    (typeof jobDescription === "string" && jobDescription.trim()) ||
    (typeof targetRole === "string" && targetRole.trim()) ||
    "";

  if (typeof cvText !== "string" || cvText.trim().length === 0) {
    throw new PayloadError("Teks CV wajib diisi untuk analisis.", 400);
  }

  return { cvText: cvText.trim(), jobRequirements };
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function clampScore(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(100, Math.max(0, Math.round(numeric)));
}

function normalizeJobRecommendations(value: unknown): JobRecommendation[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      company: typeof item.company === "string" ? item.company : undefined,
      location: typeof item.location === "string" ? item.location : undefined,
      reason: typeof item.reason === "string" ? item.reason : undefined,
      matchScore: clampScore(item.match_score ?? item.matchScore ?? item.score),
      skillsMatch: toStringArray(item.skills_match ?? item.skillsMatch),
    }))
    .filter((item) => item.title.length > 0);
}

function normalizeResult(parsed: Record<string, unknown>): AnalysisResult {
  return {
    score: clampScore(parsed.score ?? parsed.atsScore),
    summary: typeof parsed.summary === "string" ? parsed.summary : "",
    strengths: toStringArray(parsed.strengths),
    missing_keywords: toStringArray(
      parsed.missing_keywords ?? parsed.missingKeywords
    ),
    suggestions: toStringArray(
      parsed.suggestions ?? parsed.revisionTips ?? parsed.improvements
    ),
    jobRecommendations: normalizeJobRecommendations(
      parsed.job_recommendations ?? parsed.jobRecommendations
    ),
  };
}

function parseJsonResponse(text: string): Record<string, unknown> {
  const cleaned = text.replace(/```json\n?|```/g, "").trim();
  if (!cleaned) throw new Error("Respons AI kosong.");

  const parsed: unknown = JSON.parse(cleaned);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Struktur respons AI tidak valid.");
  }
  return parsed as Record<string, unknown>;
}

function mapUpstreamError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes("api key") || lower.includes("unauthenticated") || lower.includes("permission")) {
    return "Konfigurasi GEMINI_API_KEY tidak valid. Periksa kembali API key pada file .env.local.";
  }
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "Kuota AI sedang penuh. Silakan coba lagi beberapa saat lagi.";
  }
  if (lower.includes("not found") || lower.includes("404")) {
    return "Model AI tidak tersedia. Periksa konfigurasi GEMINI_MODEL.";
  }
  if (lower.includes("responsible") || lower.includes("safety")) {
    return "Konten CV ditolak oleh filter keamanan AI. Silakan periksa kembali teks CV Anda.";
  }

  return "Terjadi kesalahan saat menganalisis CV. Silakan coba lagi.";
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`analyze:${ip}`, ANALYZE_LIMIT, ANALYZE_WINDOW_MS);

  if (!limit.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.` },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY belum dikonfigurasi. Tambahkan API key Anda ke file .env.local lalu restart server.",
      },
      { status: 500 }
    );
  }

  try {
    const { cvText, jobRequirements } = await readPayload(req);

    if (cvText.length > MAX_CV_CHARS) {
      return NextResponse.json(
        { error: `Teks CV terlalu panjang (maksimal ${MAX_CV_CHARS.toLocaleString("id-ID")} karakter).` },
        { status: 413 }
      );
    }

    if (jobRequirements.length > MAX_JOB_CHARS) {
      return NextResponse.json(
        { error: `Deskripsi lowongan terlalu panjang (maksimal ${MAX_JOB_CHARS.toLocaleString("id-ID")} karakter).` },
        { status: 413 }
      );
    }

    const userPrompt = `${
      jobRequirements
        ? `DESKRIPSI LOWONGAN PEKERJAAN / JOB REQUIREMENTS TARGET:\n"""\n${jobRequirements}\n"""\n\n`
        : ""
    }TEKS CV KANDIDAT:\n"""\n${cvText}\n"""\n
Lakukan evaluasi kecocokan secara ketat. Hitung estimasi skor ATS (0-100), buat ringkasan evaluasi, sebutkan poin strengths, sebutkan missing_keywords (terutama dari lowongan yang tidak ada di CV), berikan suggestions perbaikan kalimat CV, dan rekomendasikan maksimal 3 posisi pekerjaan paling cocok. Kembalikan HANYA JSON.`;

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const parsedResult = parseJsonResponse(response.text ?? "");

    return NextResponse.json({
      success: true,
      data: normalizeResult(parsedResult),
    });
  } catch (error: unknown) {
    if (error instanceof PayloadError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("Error analyzing CV with LLM:", error);
    return NextResponse.json({ error: mapUpstreamError(error) }, { status: 500 });
  }
}
