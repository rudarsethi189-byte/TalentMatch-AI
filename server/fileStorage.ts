import crypto from "crypto";
import fsSync from "fs";
import fs from "fs/promises";
import os from "os";
import path from "path";

export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

const PRIMARY_STORAGE_ROOT = path.resolve(process.cwd(), "storage", "resumes");
const FALLBACK_STORAGE_ROOT = path.join(os.tmpdir(), "talentmatch-resumes");
const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cachedStorageRoot: string | null = null;

function getStorageRoot(): string {
  if (cachedStorageRoot) {
    return cachedStorageRoot;
  }
  try {
    fsSync.mkdirSync(PRIMARY_STORAGE_ROOT, { recursive: true });
    fsSync.accessSync(PRIMARY_STORAGE_ROOT, fsSync.constants.W_OK | fsSync.constants.R_OK);
    cachedStorageRoot = PRIMARY_STORAGE_ROOT;
    return cachedStorageRoot;
  } catch {
    fsSync.mkdirSync(FALLBACK_STORAGE_ROOT, { recursive: true });
    cachedStorageRoot = FALLBACK_STORAGE_ROOT;
    return cachedStorageRoot;
  }
}

export class FileStorageError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "FileStorageError";
    this.statusCode = statusCode;
  }
}

export function sanitizeDownloadFilename(rawName?: string): string {
  const base = path.basename((rawName ?? "resume.pdf").trim() || "resume.pdf");
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
  if (!cleaned) return "resume.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

function assertValidUid(uid: string): string {
  if (!uid || !VALID_UID_REGEX.test(uid)) {
    throw new FileStorageError("Invalid user identifier.", 400);
  }
  return uid;
}

function assertValidFileId(fileId: string): string {
  if (!fileId || !VALID_UUID_REGEX.test(fileId)) {
    throw new FileStorageError("Invalid file identifier.", 400);
  }
  return fileId.toLowerCase();
}

function resolveUserDirectory(uid: string): string {
  const root = getStorageRoot();
  const safeUid = assertValidUid(uid);
  const userDir = path.resolve(root, safeUid);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!userDir.startsWith(rootPrefix)) {
    throw new FileStorageError("Invalid storage directory path.", 400);
  }
  return userDir;
}

function resolvePdfPath(uid: string, fileId: string): string {
  const userDir = resolveUserDirectory(uid);
  const safeFileId = assertValidFileId(fileId);
  const targetPath = path.resolve(userDir, `${safeFileId}.pdf`);
  const dirPrefix = userDir.endsWith(path.sep) ? userDir : `${userDir}${path.sep}`;
  if (!targetPath.startsWith(dirPrefix)) {
    throw new FileStorageError("Invalid file path.", 400);
  }
  return targetPath;
}

export function isPdfBuffer(buffer: Buffer): boolean {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return false;
  }
  // Standard PDF files begin with "%PDF-" (allow leading whitespace/BOM if small)
  const head = buffer.subarray(0, 16).toString("latin1");
  return head.includes("%PDF-");
}

export async function saveProtectedPdf(
  uid: string,
  pdfBuffer: Buffer
): Promise<{ storageFileId: string; byteLength: number }> {
  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length === 0) {
    throw new FileStorageError("Uploaded PDF file is empty.", 400);
  }
  if (pdfBuffer.length > MAX_PDF_BYTES) {
    throw new FileStorageError("PDF file exceeds the 15 MB size limit.", 413);
  }
  if (!isPdfBuffer(pdfBuffer)) {
    throw new FileStorageError(
      "Uploaded file does not have a valid PDF binary header.",
      400
    );
  }

  const userDir = resolveUserDirectory(uid);
  await fs.mkdir(userDir, { recursive: true });

  const storageFileId = crypto.randomUUID();
  const targetPath = resolvePdfPath(uid, storageFileId);
  await fs.writeFile(targetPath, pdfBuffer);

  return {
    storageFileId,
    byteLength: pdfBuffer.length,
  };
}

export async function readProtectedPdf(uid: string, fileId: string): Promise<Buffer> {
  const targetPath = resolvePdfPath(uid, fileId);
  try {
    return await fs.readFile(targetPath);
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code ?? "")
        : "";
    if (code === "ENOENT") {
      throw new FileStorageError("Requested resume PDF was not found.", 404);
    }
    throw err;
  }
}

export async function deleteProtectedPdf(uid: string, fileId: string): Promise<boolean> {
  const targetPath = resolvePdfPath(uid, fileId);
  try {
    await fs.unlink(targetPath);
    return true;
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code ?? "")
        : "";
    if (code === "ENOENT") {
      return false;
    }
    throw err;
  }
}

export async function batchDeleteProtectedPdfs(
  uid: string,
  fileIds: string[]
): Promise<{ deletedCount: number }> {
  let deletedCount = 0;
  for (const rawId of fileIds) {
    if (typeof rawId !== "string" || !VALID_UUID_REGEX.test(rawId.trim())) {
      continue;
    }
    const removed = await deleteProtectedPdf(uid, rawId.trim());
    if (removed) {
      deletedCount += 1;
    }
  }
  return { deletedCount };
}
