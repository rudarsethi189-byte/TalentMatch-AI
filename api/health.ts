import { handleHealth } from "../server/handlers.ts";
import {
  ensureMethod,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../server/vercelAdapter.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["GET"])) return;
  sendJson(res, handleHealth());
}
