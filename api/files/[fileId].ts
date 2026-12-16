import { handleFileDelete, handleFileDownload } from "../../server/handlers.ts";
import {
  ensureMethod,
  getQueryParam,
  sendBinary,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../../server/vercelAdapter.ts";
import { requireVercelAuth } from "../../server/vercelAuth.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["GET", "DELETE"])) return;
  const authUser = await requireVercelAuth(req, res);
  if (!authUser) return;

  const fileId = getQueryParam(req, "fileId") ?? "";
  if (req.method?.toUpperCase() === "GET") {
    const rawFilename = getQueryParam(req, "filename");
    const result = await handleFileDownload({
      authUser,
      fileId,
      rawFilename,
    });
    sendBinary(res, result);
    return;
  }

  const result = await handleFileDelete({ authUser, fileId });
  sendJson(res, result);
}
