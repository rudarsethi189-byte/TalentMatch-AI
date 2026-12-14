import { GlobalWorkerOptions, VerbosityLevel, getDocument } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB per file

export interface PdfExtractionOutput {
  text: string;
  pageCount: number;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function validatePdfFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasPdfExtension = lowerName.endsWith(".pdf");
  const isPdfMime = file.type === "application/pdf" || file.type === "";

  if (!hasPdfExtension || !isPdfMime) {
    return `"${file.name}" is not a valid PDF file. Only .pdf files are accepted.`;
  }

  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes) and cannot be read.`;
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    return `"${file.name}" exceeds the 15 MB file size limit.`;
  }

  return null;
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  const searchLimit = Math.min(bytes.length, 1024);
  // Look for "%PDF-" (0x25, 0x50, 0x44, 0x46, 0x2D)
  for (let i = 0; i <= searchLimit - 5; i += 1) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

interface PdfTextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

function reconstructPageText(items: unknown[]): string {
  const lines: string[] = [];
  let currentLine = "";
  let lastY: number | null = null;

  for (const rawItem of items) {
    if (!rawItem || typeof rawItem !== "object") {
      continue;
    }
    const item = rawItem as PdfTextItemLike;
    if (typeof item.str !== "string") {
      continue;
    }

    const y = Array.isArray(item.transform) && item.transform.length >= 6 ? item.transform[5] : null;
    const yChanged = lastY !== null && y !== null && Math.abs(y - lastY) > 3;

    if (yChanged && currentLine.trim().length > 0) {
      lines.push(currentLine.trimEnd());
      currentLine = "";
    }

    if (item.str.length > 0) {
      if (
        currentLine.length > 0 &&
        !currentLine.endsWith(" ") &&
        !item.str.startsWith(" ")
      ) {
        currentLine += " ";
      }
      currentLine += item.str;
    }

    if (item.hasEOL) {
      if (currentLine.trim().length > 0) {
        lines.push(currentLine.trimEnd());
      }
      currentLine = "";
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.trim().length > 0) {
    lines.push(currentLine.trimEnd());
  }

  return lines.join("\n").trim();
}

export async function extractTextFromPdfFile(file: File): Promise<PdfExtractionOutput> {
  const validationError = validatePdfFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (!hasPdfMagicHeader(bytes)) {
    throw new Error(
      `"${file.name}" does not have a valid PDF structure and could not be opened.`
    );
  }

  const loadingTask = getDocument({
    data: bytes,
    useSystemFonts: true,
    verbosity: VerbosityLevel.ERRORS,
  });

  let pdfDocument: Awaited<typeof loadingTask.promise> | null = null;

  try {
    pdfDocument = await loadingTask.promise;
    const totalPages = pdfDocument.numPages;

    if (totalPages < 1) {
      throw new Error(`"${file.name}" contains no pages.`);
    }

    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      try {
        const textContent = await page.getTextContent();
        const reconstructed = reconstructPageText(textContent.items);
        if (reconstructed.length > 0) {
          pageTexts.push(reconstructed);
        }
      } finally {
        page.cleanup();
      }
    }

    const fullText = pageTexts.join("\n\n").trim();

    if (!fullText) {
      throw new Error(
        `No readable text was found in "${file.name}". It may be empty or a scanned image-only PDF.`
      );
    }

    return {
      text: fullText,
      pageCount: totalPages,
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === "PasswordException") {
        throw new Error(
          `"${file.name}" is password-protected. Please upload an unlocked PDF.`
        );
      }
      if (error.name === "InvalidPDFException") {
        throw new Error(`"${file.name}" appears corrupted or is not a valid PDF document.`);
      }
      throw error;
    }
    throw new Error(`Failed to extract text from "${file.name}".`);
  } finally {
    if (pdfDocument) {
      await pdfDocument.cleanup();
    }
    await loadingTask.destroy();
  }
}
