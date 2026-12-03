import mammoth from "mammoth";
import { extractText } from "unpdf";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MIN_CV_CHARS = 50;
export const MAX_CV_CHARS = 40_000;
export const MAX_JOB_CHARS = 8_000;

export const SUPPORTED_EXTENSIONS = [".pdf", ".docx", ".txt"] as const;

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex === -1 ? "" : fileName.slice(dotIndex).toLowerCase();
}

/**
 * Mengekstrak teks dari PDF (unpdf), DOCX (mammoth), atau TXT.
 * Melempar Error dengan pesan yang aman ditampilkan ke pengguna.
 */
export async function extractTextFromFile(file: File): Promise<string> {
  const extension = getFileExtension(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (extension === ".pdf") {
    try {
      const { text } = await extractText(bytes, { mergePages: true });
      return text;
    } catch {
      throw new Error(
        "Gagal membaca berkas PDF. Pastikan file tidak rusak atau terenkripsi."
      );
    }
  }

  if (extension === ".docx") {
    try {
      const { value } = await mammoth.extractRawText({
        buffer: Buffer.from(bytes),
      });
      return value;
    } catch {
      throw new Error("Gagal membaca berkas DOCX. Pastikan file tidak rusak.");
    }
  }

  if (extension === ".txt") {
    return new TextDecoder("utf-8").decode(bytes);
  }

  if (extension === ".doc") {
    throw new Error(
      "Format .doc lama tidak didukung. Silakan simpan ulang sebagai .docx atau PDF."
    );
  }

  throw new Error("Format file tidak didukung. Gunakan PDF, DOCX, atau TXT.");
}

/** Membersihkan spasi berlebih hasil ekstraksi PDF. */
export function normalizeExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
