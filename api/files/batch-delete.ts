import { handleFileBatchDelete } from "../../server/handlers.ts";
import {
  PayloadTooLargeError,
  ensureMethod,
  readJsonBody,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../../server/vercelAdapter.ts";
import { requireVercelAuth } from "../../server/vercelAuth.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["POST"])) return;
  const authUser = await requireVercelAuth(req, res);
  if (!authUser) return;

  try {
    const body = await readJsonBody(req, 1024 * 1024);
    const result = await handleFileBatchDelete({ authUser, rawBody: body });
    sendJson(res, result);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, { status: 413, body: { error: err.message } });
      return;
    }
    sendJson(res, { status: 500, body: { error: "Unable to delete stored PDF files." } });
  }
}
