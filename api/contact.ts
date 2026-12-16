import { handleContact } from "../server/publicHandlers.ts";
import {
  PayloadTooLargeError,
  ensureMethod,
  readJsonBody,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../server/vercelAdapter.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["POST"])) return;
  try {
    const body = await readJsonBody(req, 1024 * 1024);
    sendJson(res, handleContact(body));
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, { status: 413, body: { ok: false, error: err.message } });
      return;
    }
    sendJson(res, {
      status: 400,
      body: { ok: false, error: "Invalid request payload." },
    });
  }
}
