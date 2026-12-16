import type { IncomingMessage, ServerResponse } from "http";
import { verifyBearerUser, type AppRole, type AuthenticatedUser } from "./auth.ts";
import type { ApiBinaryResponse, ApiJsonResponse } from "./handlers.ts";

export interface VercelApiRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface VercelApiResponse extends ServerResponse {
  status: (statusCode: number) => VercelApiResponse;
  json: (body: unknown) => void;
  send: (body: unknown) => void;
}

export function getHeaderValue(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return typeof value === "string" ? value : undefined;
}

export function getQueryParam(req: VercelApiRequest, key: string): string | undefined {
  const fromQuery = req.query?.[key];
  if (Array.isArray(fromQuery)) return fromQuery[0];
  if (typeof fromQuery === "string") return fromQuery;

  const rawUrl = req.url || "";
  const qIndex = rawUrl.indexOf("?");
  if (qIndex === -1) return undefined;
  const params = new URLSearchParams(rawUrl.slice(qIndex + 1));
  return params.get(key) ?? undefined;
}

export function sendJson(res: VercelApiResponse, result: ApiJsonResponse): void {
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(result.status).json(result.body);
    return;
  }
  res.statusCode = result.status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(result.body));
}

export function sendBinary(res: VercelApiResponse, result: ApiBinaryResponse): void {
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  if (!result.buffer) {
    sendJson(res, {
      status: result.status,
      body: result.errorBody ?? { error: "Unable to process file request." },
    });
    return;
  }
  if (typeof res.status === "function" && typeof res.send === "function") {
    res.status(result.status).send(result.buffer);
    return;
  }
  res.statusCode = result.status;
  res.end(result.buffer);
}

export function ensureMethod(
  req: VercelApiRequest,
  res: VercelApiResponse,
  allowed: string[]
): boolean {
  const method = (req.method || "GET").toUpperCase();
  if (allowed.includes(method)) {
    return true;
  }
  res.setHeader("Allow", allowed.join(", "));
  sendJson(res, {
    status: 405,
    body: { error: `Method ${method} not allowed.` },
  });
  return false;
}

export async function requireVercelAuth(
  req: VercelApiRequest,
  res: VercelApiResponse,
  requiredRole?: AppRole
): Promise<AuthenticatedUser | null> {
  const authResult = await verifyBearerUser(
    getHeaderValue(req, "authorization"),
    requiredRole
  );
  if (!authResult.ok) {
    sendJson(res, { status: authResult.status, body: { error: authResult.error } });
    return null;
  }
  return authResult.user;
}

export async function readJsonBody(
  req: VercelApiRequest,
  maxBytes = 10 * 1024 * 1024
): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new PayloadTooLargeError("Request JSON payload is too large.");
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export class PayloadTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadTooLargeError";
  }
}

export async function readRawBinaryBody(
  req: VercelApiRequest,
  maxBytes: number
): Promise<Buffer | null> {
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > maxBytes) {
      throw new PayloadTooLargeError("Uploaded file exceeds maximum allowed size.");
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new PayloadTooLargeError("Uploaded file exceeds maximum allowed size.");
    }
    chunks.push(buf);
  }

  if (chunks.length === 0) return null;
  return Buffer.concat(chunks);
}
