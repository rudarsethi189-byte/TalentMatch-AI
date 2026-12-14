import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline")
    ) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const message =
    error instanceof Error ? error.message : String(error ?? "");

  if (code === "auth/popup-closed-by-user") {
    return "Google Sign-In was closed before completing. Click the button again to sign in.";
  }
  if (code === "auth/cancelled-popup-request") {
    return "Only one sign-in window can be open at a time. Please try again.";
  }
  if (code === "auth/popup-blocked") {
    return "Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.";
  }
  if (code === "auth/network-request-failed") {
    return "Network connection error during sign-in. Please check your internet connection and try again.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized for Google Sign-In in Firebase Authentication settings.";
  }
  if (code === "auth/user-disabled") {
    return "This account has been disabled. Please contact support or try another Google account.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many sign-in attempts. Please wait a moment and try again.";
  }
  if (message.includes("Quota exceeded")) {
    return "Daily free-tier database quota has been reached. Quota resets tomorrow at midnight Pacific.";
  }
  if (
    code === "permission-denied" ||
    message.includes("Missing or insufficient permissions")
  ) {
    return "Unable to verify account permissions in Firestore. Please sign out and sign in again.";
  }
  if (message.includes("the client is offline")) {
    return "Unable to reach Firebase right now because your connection appears offline.";
  }

  return "Unable to complete sign-in right now. Please try again.";
}
