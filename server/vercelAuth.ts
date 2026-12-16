import { verifyBearerUser, type AppRole, type AuthenticatedUser } from "./auth.ts";
import {
  getHeaderValue,
  sendJson,
  type VercelApiRequest,
  type VercelApiResponse,
} from "./vercelAdapter.ts";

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
