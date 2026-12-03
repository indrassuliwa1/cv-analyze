import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { getSupabase } from "@/utils/supabase";

export const runtime = "nodejs";

const MAX_COMMENTS = 100;
const MAX_NAME_LENGTH = 60;
const MAX_COMMENT_LENGTH = 500;
const POST_LIMIT = 5;
const POST_WINDOW_MS = 60 * 1000;

/**
 * Serialize error Supabase/JS jadi object biasa.
 * Properti error Supabase-js bersifat NON-enumerable, jadi console.error
 * dan JSON.stringify cuma nampilin `{}` kosong. Kita tarik field pentingnya
 * secara eksplisit biar sebabnya keliatan (mis. fetch failed / ENOTFOUND,
 * "relation does not exist", RLS policy, dll.).
 */
function serializeError(error: unknown): Record<string, unknown> {
  if (error && typeof error === "object") {
    const source = error as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of [
      "name",
      "message",
      "code",
      "details",
      "hint",
      "status",
      "statusCode",
    ]) {
      if (source[key] !== undefined) result[key] = source[key];
    }
    if (Object.keys(result).length === 0) result.message = String(error);
    return result;
  }
  return { message: String(error) };
}

// GET: Ambil komentar pengunjung terbaru (dibatasi agar tetap ringan)
export async function GET() {
  try {
    const { data, error } = await getSupabase()
      .from("visitor_comments")
      .select("id, created_at, name, comment")
      .order("created_at", { ascending: false })
      .limit(MAX_COMMENTS);

    if (error) {
      // Log lengkap server-side biar sebabnya kelihatan di console.
      console.error("Supabase GET error:", JSON.stringify(serializeError(error)));
      // Graceful fallback (sesuai README): kirim list kosong + warning,
      // frontend memakai komentar contoh statis.
      return NextResponse.json(
        {
          success: false,
          data: [],
          warning:
            "Komentar sedang tidak bisa dimuat; memakai contoh statis.",
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      success: true,
      data: data || [],
    });
  } catch (err: unknown) {
    // Mis. Supabase belum dikonfigurasi / tidak dapat dihubungi (ENOTFOUND).
    console.error("Unexpected error in GET /api/comments:", JSON.stringify(serializeError(err)));
    return NextResponse.json(
      {
        success: false,
        data: [],
        warning:
          "Komentar sedang tidak bisa dimuat; memakai contoh statis.",
      },
      { status: 200 }
    );
  }
}

// POST: Simpan komentar baru pengunjung ke Supabase
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`comments:${ip}`, POST_LIMIT, POST_WINDOW_MS);

  if (!limit.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak komentar. Coba lagi dalam ${limit.retryAfterSeconds} detik.` },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const { name, comment } = body ?? {};

    const trimmedName = typeof name === "string" ? name.trim() : "";
    const trimmedComment = typeof comment === "string" ? comment.trim() : "";

    if (!trimmedName) {
      return NextResponse.json({ error: "Nama wajib diisi." }, { status: 400 });
    }

    if (!trimmedComment) {
      return NextResponse.json(
        { error: "Komentar wajib diisi." },
        { status: 400 }
      );
    }

    if (trimmedName.length > MAX_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Nama maksimal ${MAX_NAME_LENGTH} karakter.` },
        { status: 400 }
      );
    }

    if (trimmedComment.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json(
        { error: `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter.` },
        { status: 400 }
      );
    }

    const { data, error } = await getSupabase()
      .from("visitor_comments")
      .insert([
        {
          name: trimmedName,
          comment: trimmedComment,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Supabase POST error:", error);
      return NextResponse.json(
        { error: "Gagal menyimpan komentar ke database." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Komentar berhasil ditambahkan.",
        data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error("Unexpected error in POST /api/comments:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses komentar." },
      { status: 500 }
    );
  }
}
