import type { DocumentFormat } from "@/lib/types";
import { AppError } from "../errors";

const starts = (data: Uint8Array, ...bytes: number[]) => bytes.every((b, i) => data[i] === b);

/** Trusts the bytes, not the file name; the name only separates the two Office formats and plain text. */
export function detectFormat(data: Uint8Array, name: string): { format: DocumentFormat; mime: string } {
  const head = Buffer.from(data.subarray(0, 1024));
  if (head.includes("%PDF-")) return { format: "pdf", mime: "application/pdf" };
  if (starts(data, 0x89, 0x50, 0x4e, 0x47)) return { format: "image", mime: "image/png" };
  if (starts(data, 0xff, 0xd8, 0xff)) return { format: "image", mime: "image/jpeg" };
  if (head.subarray(0, 4).toString() === "RIFF" && head.subarray(8, 12).toString() === "WEBP") return { format: "image", mime: "image/webp" };
  if (starts(data, 0x49, 0x49, 0x2a) || starts(data, 0x4d, 0x4d, 0x00, 0x2a)) return { format: "image", mime: "image/tiff" };
  if (starts(data, 0x50, 0x4b, 0x03, 0x04)) {
    const whole = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    if (whole.includes("word/document.xml"))
      return { format: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
    if (whole.includes("ppt/presentation.xml"))
      return { format: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
  }
  const textual = /\.(txt|md|markdown|csv|text)$/i.test(name) && !head.includes(0);
  if (textual) return { format: "text", mime: "text/plain; charset=utf-8" };
  if (starts(data, 0xd0, 0xcf, 0x11, 0xe0)) {
    throw new AppError(
      415,
      "legacy_office",
      "Format .doc/.ppt lama belum didukung. Simpan sebagai .docx atau .pptx, lalu unggah lagi.",
      "Legacy .doc/.ppt files aren't supported. Save as .docx or .pptx and upload again.",
    );
  }
  throw new AppError(
    415,
    "unsupported",
    "Format berkas tidak didukung. Gunakan PDF, DOCX, PPTX, TXT, PNG, JPG, atau WebP.",
    "Unsupported file type. Use PDF, DOCX, PPTX, TXT, PNG, JPG or WebP.",
  );
}
