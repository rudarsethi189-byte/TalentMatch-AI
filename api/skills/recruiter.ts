import { handleRecruiterSkills } from "../../server/handlers.ts";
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
  const authUser = await requireVercelAuth(req, res, "recruiter");
  if (!authUser) return;

  try {
    const body = await readJsonBody(req, 10 * 1024 * 1024);
    const result = await handleRecruiterSkills(body);
    sendJson(res, result);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, { status: 413, body: { error: err.message } });
      return;
    }
    console.error("[/api/skills/recruiter] Unexpected handler error:", err);
    sendJson(res, {
      status: 500,
      body: { error: "Unable to complete skill extraction right now. Please try again." },
    });
  }
}
