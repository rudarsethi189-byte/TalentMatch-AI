import { handleDemoStudentGuides } from "../../server/handlers.ts";
import {
  ensureMethod,
  requireVercelAuth,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../../server/vercelAdapter.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["GET"])) return;
  const authUser = await requireVercelAuth(req, res, "student");
  if (!authUser) return;
  sendJson(res, handleDemoStudentGuides());
}
