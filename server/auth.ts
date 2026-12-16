import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";

export type AppRole = "student" | "recruiter";

export interface AuthenticatedUser {
  uid: string;
  role: AppRole;
}

interface FirebaseConfigFile {
  projectId: string;
  firestoreDatabaseId?: string;
}

let cachedFirebaseConfig: FirebaseConfigFile | null = null;
let cachedAdminAuth: Auth | null = null;

function loadFirebaseConfig(): FirebaseConfigFile {
  if (cachedFirebaseConfig) {
    return cachedFirebaseConfig;
  }

  const candidatePaths: string[] = [
    path.resolve(process.cwd(), "firebase-applet-config.json"),
  ];

  if (typeof import.meta !== "undefined" && typeof import.meta.url === "string") {
    try {
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      candidatePaths.push(path.resolve(currentDir, "..", "firebase-applet-config.json"));
    } catch {
      // Ignore if bundled into CJS where import.meta.url is not a file URL
    }
  }

  if (typeof __dirname === "string") {
    candidatePaths.push(path.resolve(__dirname, "..", "firebase-applet-config.json"));
  }

  for (const candidate of candidatePaths) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(
          fs.readFileSync(candidate, "utf-8")
        ) as Partial<FirebaseConfigFile>;
        if (typeof parsed.projectId === "string" && parsed.projectId.trim()) {
          cachedFirebaseConfig = {
            projectId: parsed.projectId.trim(),
            firestoreDatabaseId:
              typeof parsed.firestoreDatabaseId === "string"
                ? parsed.firestoreDatabaseId.trim()
                : undefined,
          };
          return cachedFirebaseConfig;
        }
      }
    } catch {
      // Continue trying fallback locations
    }
  }

  const envProjectId = (
    process.env.FIREBASE_PROJECT_ID ??
    process.env.VITE_FIREBASE_PROJECT_ID ??
    ""
  ).trim();

  if (envProjectId) {
    const envDbId = (
      process.env.FIREBASE_FIRESTORE_DATABASE_ID ??
      process.env.VITE_FIREBASE_DATABASE_ID ??
      ""
    ).trim();
    cachedFirebaseConfig = {
      projectId: envProjectId,
      firestoreDatabaseId: envDbId || undefined,
    };
    return cachedFirebaseConfig;
  }

  throw new Error("Missing firebase-applet-config.json configuration file.");
}

function getFirebaseAdminAuth(): { auth: Auth; config: FirebaseConfigFile } {
  const config = loadFirebaseConfig();
  if (!cachedAdminAuth) {
    const app = getApps().length
      ? getApp()
      : initializeApp({ projectId: config.projectId });
    cachedAdminAuth = getAuth(app);
  }
  return { auth: cachedAdminAuth, config };
}

async function fetchVerifiedUserRole(
  uid: string,
  idToken: string,
  config: FirebaseConfigFile
): Promise<AppRole | null> {
  const databaseId = config.firestoreDatabaseId || "(default)";
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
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

  const { auth: firebaseAdminAuth, config } = getFirebaseAdminAuth();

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
    userRole = await fetchVerifiedUserRole(decoded.uid, idToken, config);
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
