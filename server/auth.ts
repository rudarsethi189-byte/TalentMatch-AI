import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export type AppRole = "student" | "recruiter";

export interface AuthenticatedUser {
  uid: string;
  role: AppRole;
}

interface FirebaseConfigFile {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseConfigFile {
  try {
    const require = createRequire(import.meta.url);
    return require("../firebase-applet-config.json") as FirebaseConfigFile;
  } catch {
    const candidates = [
      path.resolve(process.cwd(), "firebase-applet-config.json"),
      path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "firebase-applet-config.json"),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return JSON.parse(fs.readFileSync(candidate, "utf-8")) as FirebaseConfigFile;
      }
    }
    throw new Error("Missing firebase-applet-config.json configuration file.");
  }
}

const firebaseConfig = loadFirebaseConfig();

const firebaseAdminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });

const firebaseAdminAuth = getAuth(firebaseAdminApp);

async function fetchVerifiedUserRole(uid: string, idToken: string): Promise<AppRole | null> {
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(uid)}`;

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Firestore role lookup failed with HTTP ${response.status}`);
  }

  const docJson = (await response.json()) as {
    fields?: {
      role?: { stringValue?: string };
    };
  };
  const roleValue = docJson.fields?.role?.stringValue;
  return roleValue === "student" || roleValue === "recruiter" ? roleValue : null;
}

export type AuthVerificationResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; status: number; error: string };

export async function verifyBearerUser(
  authHeader: string | undefined,
  requiredRole?: AppRole
): Promise<AuthVerificationResult> {
  const header = typeof authHeader === "string" ? authHeader : "";
  if (!header.startsWith("Bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required. Please log in to access this workspace.",
    };
  }

  const idToken = header.slice("Bearer ".length).trim();
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: "Missing authentication token. Please sign in again.",
    };
  }

  let decoded;
  try {
    decoded = await firebaseAdminAuth.verifyIdToken(idToken);
  } catch (err) {
    console.error("[Auth] verifyIdToken failed:", err instanceof Error ? err.message : err);
    return {
      ok: false,
      status: 401,
      error: "Your authentication session is invalid or expired. Please sign in again.",
    };
  }

  if (!decoded.uid || decoded.email_verified !== true) {
    return {
      ok: false,
      status: 403,
      error: "A verified Google account is required to access this workspace.",
    };
  }

  let userRole: AppRole | null = null;
  try {
    userRole = await fetchVerifiedUserRole(decoded.uid, idToken);
  } catch (err) {
    console.error(
      "[Auth] fetchVerifiedUserRole failed:",
      err instanceof Error ? err.message : err
    );
    return {
      ok: false,
      status: 503,
      error: "Unable to verify your workspace role right now. Please try again.",
    };
  }

  if (!userRole) {
    return {
      ok: false,
      status: 403,
      error: "Account setup is incomplete. Please select your workspace role first.",
    };
  }

  if (requiredRole && userRole !== requiredRole) {
    return {
      ok: false,
      status: 403,
      error: `Access denied. This action requires a ${
        requiredRole === "recruiter" ? "Recruiter" : "Student"
      } account.`,
    };
  }

  return {
    ok: true,
    user: { uid: decoded.uid, role: userRole },
  };
}
