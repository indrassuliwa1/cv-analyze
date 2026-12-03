"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSearch,
  FileText,
  Loader2,
  MessageSquare,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  UploadCloud,
  Zap,
} from "lucide-react";
import AnalysisResults from "@/components/AnalysisResults";
import CommentMarquee from "@/components/CommentMarquee";
import CommentModal, {
  type CommentFeedback,
} from "@/components/CommentModal";
import FeatureHighlights from "@/components/FeatureHighlights";
import PdfHoopUpload from "@/components/PdfHoopUpload";
import type { AnalysisResult, VisitorComment } from "@/lib/types";

const MAX_FILE_MB = 5;
const MIN_CV_CHARS = 50;
const MAX_CV_CHARS = 40_000;
const MAX_JOB_CHARS = 8_000;

const SAMPLE_CV_TEXT = `Ringkasan Profesional:
Full-Stack Web Developer dengan 3+ tahun pengalaman mengembangkan aplikasi web berskala besar menggunakan React, Next.js, Node.js, dan TypeScript. Terbiasa bekerja dengan metodologi Agile dan arsitektur microservices.

Keahlian:
- Frontend: React.js, Next.js, TypeScript, Tailwind CSS, Redux Toolkit
- Backend: Node.js, Express, PostgreSQL, Supabase, RESTful APIs
- Tools & DevOps: Git, Docker, CI/CD, Jest, AWS (S3, EC2)

Pengalaman Kerja:
Software Engineer - PT Teknologi Bangsa (2022 - Sekarang)
- Membangun dan mengoptimalkan platform e-commerce dengan Next.js yang meningkatkan kecepatan loading hingga 40%.
- Mengintegrasikan gateway pembayaran dan sistem notifikasi real-time via WebSocket.
- Berkolaborasi dengan tim UI/UX untuk merancang komponen desain yang konsisten dan aksesibel.

Pendidikan:
S1 Teknik Informatika - Universitas Indonesia (2018 - 2022) - IPK: 3.82`;

const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".txt"];

function getExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex === -1 ? "" : fileName.slice(dotIndex).toLowerCase();
}

function scrollToResults() {
  window.setTimeout(() => {
    document.getElementById("results-section")?.scrollIntoView({ behavior: "smooth" });
  }, 150);
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [cvText, setCvText] = useState<string>("");
  const [targetRole, setTargetRole] = useState<string>("");
  const [isMiniGameActive, setIsMiniGameActive] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Visitor comments state
  const [comments, setComments] = useState<VisitorComment[]>([]);
  const [commentName, setCommentName] = useState<string>("");
  const [commentContent, setCommentContent] = useState<string>("");
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);
  const [commentFeedback, setCommentFeedback] = useState<CommentFeedback | null>(null);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState<boolean>(false);

  const fetchComments = useCallback(async () => {
    try {
      const res = await fetch("/api/comments");
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setComments(json.data);
      }
    } catch (err) {
      console.warn("Gagal memuat komentar pengunjung:", err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/comments")
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && Array.isArray(json.data)) {
          setComments(json.data);
        }
      })
      .catch((err) => {
        console.warn("Gagal memuat komentar pengunjung:", err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const closeCommentModal = useCallback(() => {
    setIsCommentModalOpen(false);
  }, []);

  // Handle submit comment
  const handleCommentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCommentFeedback(null);

    const trimmedName = commentName.trim();
    const trimmedText = commentContent.trim();

    if (!trimmedName) {
      setCommentFeedback({ type: "error", message: "Silakan masukkan nama Anda." });
      return;
    }
    if (!trimmedText) {
      setCommentFeedback({ type: "error", message: "Silakan masukkan komentar Anda." });
      return;
    }

    setIsSubmittingComment(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          comment: trimmedText,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan komentar.");
      }

      setCommentFeedback({
        type: "success",
        message: "Komentar berhasil dikirim dan disinkronkan!",
      });
      setCommentContent("");
      await fetchComments();

      window.setTimeout(() => {
        setIsCommentModalOpen(false);
        setCommentFeedback(null);
      }, 1000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Terjadi kesalahan saat mengirim komentar.";
      setCommentFeedback({ type: "error", message: msg });
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Validasi file tetap sama seperti sebelumnya; hanya mengembalikan status
  // agar animasi hanya berjalan untuk file yang lolos validasi.
  const validateFile = (file: File): boolean => {
    setErrorMessage(null);
    const extension = getExtension(file.name);

    if (extension === ".doc") {
      setErrorMessage(
        "Format .doc lama tidak didukung. Silakan simpan ulang sebagai .docx atau PDF."
      );
      return false;
    }

    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      setErrorMessage("Format file tidak didukung. Silakan gunakan format PDF, DOCX, atau TXT.");
      return false;
    }

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setErrorMessage(`Ukuran file melebihi batas maksimal ${MAX_FILE_MB} MB.`);
      return false;
    }

    return true;
  };

  const removeFile = () => {
    setUploadedFile(null);
  };

  const handleUseSample = () => {
    setActiveTab("paste");
    setCvText(SAMPLE_CV_TEXT);
    setTargetRole("Senior Frontend Developer");
    setErrorMessage(null);
  };

  // Trigger analysis via API route (multipart untuk file, JSON untuk teks)
  const handleAnalyze = async () => {
    setErrorMessage(null);

    let endpointBody: BodyInit;
    let headers: HeadersInit | undefined;

    if (activeTab === "upload") {
      if (!uploadedFile) {
        setErrorMessage("Harap unggah berkas CV Anda terlebih dahulu.");
        return;
      }

      const formData = new FormData();
      formData.append("file", uploadedFile);
      if (targetRole.trim()) {
        formData.append("jobDescription", targetRole.trim().slice(0, MAX_JOB_CHARS));
      }
      endpointBody = formData;
      headers = undefined;
    } else {
      const trimmedText = cvText.trim();

      if (trimmedText.length < MIN_CV_CHARS) {
        setErrorMessage(
          `Teks CV terlalu pendek. Masukkan minimal ${MIN_CV_CHARS} karakter untuk dianalisis.`
        );
        return;
      }

      endpointBody = JSON.stringify({
        cvText: trimmedText.slice(0, MAX_CV_CHARS),
        jobDescription: targetRole.trim().slice(0, MAX_JOB_CHARS) || undefined,
      });
      headers = { "Content-Type": "application/json" };
    }

    setIsLoading(true);
    setAnalysisResult(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers,
        body: endpointBody,
      });

      const resJson = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(resJson?.error || "Gagal melakukan analisis CV.");
      }

      if (!resJson?.data) {
        throw new Error("Format respons tidak valid.");
      }

      setAnalysisResult(resJson.data as AnalysisResult);
      scrollToResults();
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : "Terjadi kesalahan saat menganalisis CV.";
      setErrorMessage(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const resetAnalysis = () => {
    setAnalysisResult(null);
    setUploadedFile(null);
    setCvText("");
    setTargetRole("");
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900 relative overflow-x-hidden">
      {/* Soft ambient background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[560px] overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full bg-gradient-to-b from-blue-200/50 via-blue-100/30 to-transparent blur-3xl" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 shrink-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-600/20 shrink-0">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold tracking-tight text-slate-900 leading-none">
                CV Analyze
              </span>
              <span className="text-[11px] text-blue-600 mt-1 tracking-wide">
                by Indra Suliwa
              </span>
            </div>
          </div>

          <button
            onClick={handleUseSample}
            className="text-sm font-medium text-slate-600 hover:text-blue-700 bg-white hover:bg-blue-50 px-4 py-2 rounded-xl border border-slate-200 hover:border-blue-300 transition-all duration-200 flex items-center gap-2 group cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-blue-500 group-hover:scale-110 transition-transform shrink-0" />
            <span className="hidden sm:inline">Coba Demo CV</span>
            <span className="sm:hidden">Demo</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-20 sm:pb-24 overflow-x-hidden box-border">
        {/* Hero */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 px-2 w-full box-border">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs sm:text-sm font-medium mb-5">
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-500 shrink-0" />
            <span>AI Resume Parser &amp; Job Matcher</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.15] text-slate-900">
            Analisis CV &amp; Temukan <br className="hidden sm:block" />
            <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
              Pekerjaan Impian Anda
            </span>
          </h1>

          <p className="mt-4 sm:mt-5 text-sm sm:text-base md:text-lg text-slate-500 leading-relaxed max-w-2xl mx-auto">
            Platform berbasis AI untuk memindai struktur ATS resume, mengidentifikasi kelebihan dan kekurangan, serta merekomendasikan peran karir paling optimal.
          </p>
        </div>

        {/* Main Card */}
        <div className="relative w-full rounded-2xl bg-white border border-slate-200 card-elevated overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-blue-500 via-blue-400 to-indigo-500" />

          <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-200 bg-slate-50/80 p-1.5 sm:p-2 gap-1.5 sm:gap-2 w-full box-border">
            <button
              type="button"
              onClick={() => setActiveTab("upload")}
              className={`w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer box-border ${
                activeTab === "upload"
                  ? "bg-white text-blue-700 border border-slate-200 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 hover:bg-white/60 border border-transparent"
              }`}
            >
              <UploadCloud className={`w-4 h-4 shrink-0 ${activeTab === "upload" ? "text-blue-600" : "text-slate-400"}`} />
              <span className="truncate">Berkas CV (PDF / DOCX)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("paste")}
              className={`w-full flex items-center justify-center gap-2 py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer box-border ${
                activeTab === "paste"
                  ? "bg-white text-blue-700 border border-slate-200 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 hover:bg-white/60 border border-transparent"
              }`}
            >
              <Terminal className={`w-4 h-4 shrink-0 ${activeTab === "paste" ? "text-blue-600" : "text-slate-400"}`} />
              <span className="truncate">Salin &amp; Tempel Teks</span>
            </button>
          </div>

          <div className="p-4 sm:p-6 md:p-8 space-y-6 w-full box-border">
            {/* Upload */}
            {activeTab === "upload" && (
              <div className="transition-all duration-300 w-full box-border">
                {!uploadedFile ? (
                  <PdfHoopUpload
                    maxFileMb={MAX_FILE_MB}
                    onValidate={validateFile}
                    onAccepted={setUploadedFile}
                    onBusyChange={setIsMiniGameActive}
                  />
                ) : (
                  <div className="w-full p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between transition-all box-border gap-2">
                    <div className="flex items-center gap-3 sm:gap-4 overflow-hidden min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="truncate min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {uploadedFile.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate inline-flex items-center gap-1">
                          {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB
                          <span className="text-slate-300">•</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="text-emerald-600">Berhasil diunggah</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeFile}
                      className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all duration-200 cursor-pointer shrink-0"
                      title="Hapus file"
                      aria-label="Hapus file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Paste */}
            {activeTab === "paste" && (
              <div className="space-y-2 transition-all duration-300 w-full box-border">
                <div className="flex justify-between items-center text-xs text-slate-500">
                  <label htmlFor="cv-text-input">Teks CV / Pengalaman Kerja</label>
                  <span>{cvText.length} karakter</span>
                </div>
                <textarea
                  id="cv-text-input"
                  rows={8}
                  value={cvText}
                  maxLength={MAX_CV_CHARS}
                  onChange={(event) => setCvText(event.target.value)}
                  placeholder="Tempelkan teks CV Anda di sini (Pengalaman Kerja, Keahlian Teknis, Pendidikan, dll.)..."
                  className="w-full box-border p-4 rounded-xl border border-slate-200 bg-white text-sm leading-relaxed text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none resize-y"
                />
              </div>
            )}

            {/* Job Requirements */}
            <div className="space-y-2 w-full box-border">
              <div className="flex justify-between items-center text-xs font-medium text-slate-600">
                <label htmlFor="target-role" className="flex items-center gap-1.5">
                  <FileSearch className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="truncate uppercase tracking-wide">Deskripsi Lowongan (Opsional)</span>
                </label>
                {targetRole.length > 0 && (
                  <span className="text-slate-400 font-normal shrink-0">{targetRole.length} char</span>
                )}
              </div>
              <textarea
                id="target-role"
                rows={5}
                value={targetRole}
                maxLength={MAX_JOB_CHARS}
                onChange={(event) => setTargetRole(event.target.value)}
                placeholder="Tempelkan detail kualifikasi atau deskripsi pekerjaan dari portal lowongan (LinkedIn, JobStreet, dll) di sini..."
                className="w-full box-border p-4 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none leading-relaxed resize-y"
              />
            </div>

            {/* Error */}
            {errorMessage && (
              <div
                role="alert"
                className="w-full box-border p-3.5 sm:p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="break-words">{errorMessage}</span>
              </div>
            )}

            {/* Action Button */}
            <div className="pt-2 w-full box-border">
              <button
                type="button"
                disabled={isLoading || isMiniGameActive}
                onClick={handleAnalyze}
                className="w-full box-border py-3.5 sm:py-4 px-4 sm:px-6 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none transition-all duration-200 shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer"
              >
                {isMiniGameActive ? (
                  <>
                    <Target className="w-5 h-5 shrink-0" />
                    <span className="truncate">Selesaikan tembakan dulu...</span>
                  </>
                ) : isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    <span className="truncate">Menganalisis CV...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 shrink-0" />
                    <span>Analisis CV Sekarang</span>
                    <ArrowRight className="w-5 h-5 ml-1 shrink-0" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {analysisResult && (
          <AnalysisResults result={analysisResult} onReset={resetAnalysis} />
        )}

        {!analysisResult && <FeatureHighlights />}
      </main>

      {/* Marquee trigger */}
      <div className="relative z-20 w-full mb-1">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-700 font-semibold">Komunitas</span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span className="hidden sm:inline text-slate-400">Live Community Feed</span>
          </div>
          <button
            type="button"
            onClick={() => setIsCommentModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all duration-200 cursor-pointer group"
          >
            <MessageSquare className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
            <span>+ Tulis Komentar</span>
          </button>
        </div>
      </div>

      <CommentMarquee comments={comments} />

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200 bg-white py-7 px-4 text-center text-xs text-slate-400">
        <p className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
          <span>© {new Date().getFullYear()} CV Analyze • AI Career Engine.</span>
          <span className="text-blue-600 font-medium">Created by Indra Suliwa</span>
        </p>
      </footer>

      <CommentModal
        open={isCommentModalOpen}
        onClose={closeCommentModal}
        name={commentName}
        onNameChange={setCommentName}
        comment={commentContent}
        onCommentChange={setCommentContent}
        feedback={commentFeedback}
        isSubmitting={isSubmittingComment}
        onSubmit={handleCommentSubmit}
      />
    </div>
  );
}
