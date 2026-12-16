import { handleDemoRecruiterActivities } from "../../server/publicHandlers.ts";
import {
  ensureMethod,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "../../server/vercelAdapter.ts";
import { requireVercelAuth } from "../../server/vercelAuth.ts";

export default async function handler(req: VercelApiRequest, res: VercelApiResponse) {
  if (!ensureMethod(req, res, ["GET"])) return;
  const authUser = await requireVercelAuth(req, res, "recruiter");
  if (!authUser) return;
  sendJson(res, handleDemoRecruiterActivities());
}
