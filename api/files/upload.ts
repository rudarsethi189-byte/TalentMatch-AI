import { MAX_PDF_BYTES } from "../../server/fileStorage.ts";
import { handleFileUpload } from "../../server/handlers.ts";
import {
  PayloadTooLargeError,
  ensureMethod,
  getHeaderValue,
  readRawBinaryBody,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../../server/vercelAdapter.ts";
import { requireVercelAuth } from "../../server/vercelAuth.ts";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["POST"])) return;
  const authUser = await requireVercelAuth(req, res);
  if (!authUser) return;

  try {
    const contentType = (getHeaderValue(req, "content-type") ?? "").toLowerCase();
    if (!contentType.includes("application/pdf")) {
      sendJson(res, {
        status: 400,
        body: { error: "Please upload a valid PDF file with Content-Type application/pdf." },
      });
      return;
    }

    const pdfBuffer = await readRawBinaryBody(req, MAX_PDF_BYTES);
    const result = await handleFileUpload({
      authUser,
      requestedScope: getHeaderValue(req, "x-workspace-scope"),
      pdfBuffer,
    });
    sendJson(res, result);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, { status: 413, body: { error: err.message } });
      return;
    }
    console.error("[/api/files/upload] Unexpected handler error:", err);
    sendJson(res, {
      status: 500,
      body: { error: "Unable to save the uploaded PDF resume right now." },
    });
  }
}
