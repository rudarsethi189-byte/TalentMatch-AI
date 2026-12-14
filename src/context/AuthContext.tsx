import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  auth,
  db,
  formatFirebaseAuthError,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from "../firebase";
import type { AuthTabMode, UserProfile, UserRole } from "../types";

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  authActionLoading: boolean;
  needsRoleSelection: boolean;
  authError: string | null;
  authNotice: string | null;
  signInWithGoogle: (mode: AuthTabMode, chosenRole?: UserRole) => Promise<void>;
  completeRoleSelection: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  clearAuthFeedback: () => void;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function buildSafeDisplayName(firebaseUser: User): string {
  const raw =
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split("@")[0]?.trim() ||
    "TalentMatch User";
  return raw.slice(0, 120);
}

function isValidRole(value: unknown): value is UserRole {
  return value === "student" || value === "recruiter";
}

function isPermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";
  return (
    code === "permission-denied" ||
    msg.includes("Missing or insufficient permissions")
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const pendingSignUpRoleRef = useRef<UserRole | null>(null);

  const clearAuthFeedback = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
  }, []);

  const persistNewProfile = useCallback(
    async (firebaseUser: User, role: UserRole): Promise<UserProfile> => {
      if (!VALID_UID_REGEX.test(firebaseUser.uid)) {
        throw new Error("Invalid user identifier.");
      }
      const email = (firebaseUser.email ?? "").trim().slice(0, 254);
      if (!email || !firebaseUser.emailVerified) {
        throw new Error("A verified Google email address is required.");
      }

      const displayName = buildSafeDisplayName(firebaseUser);
      const photoURL = firebaseUser.photoURL?.trim().slice(0, 500);
      const profilePath = `users/${firebaseUser.uid}`;

      const payload: Record<string, unknown> = {
        uid: firebaseUser.uid,
        role,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        payload.photoURL = photoURL;
      }

      try {
        await setDoc(doc(db, "users", firebaseUser.uid), payload);
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.CREATE, profilePath);
        }
        throw err;
      }

      return {
        uid: firebaseUser.uid,
        role,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
      };
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setUserProfile(null);
        setNeedsRoleSelection(false);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);

      if (!VALID_UID_REGEX.test(firebaseUser.uid)) {
        setUserProfile(null);
        setNeedsRoleSelection(false);
        setAuthError("Invalid account identifier returned by authentication provider.");
        setAuthReady(true);
        return;
      }

      const profilePath = `users/${firebaseUser.uid}`;
      try {
        let snap;
        try {
          snap = await getDoc(doc(db, "users", firebaseUser.uid));
        } catch (err) {
          if (isPermissionError(err)) {
            handleFirestoreError(err, OperationType.GET, profilePath);
          }
          throw err;
        }

        if (snap.exists()) {
          const data = snap.data();
          if (!isValidRole(data.role)) {
            setUserProfile(null);
            setNeedsRoleSelection(false);
            setAuthError("Your account profile is missing a valid workspace role.");
            setAuthReady(true);
            return;
          }

          const intendedSignUpRole = pendingSignUpRoleRef.current;
          pendingSignUpRoleRef.current = null;

          if (intendedSignUpRole && intendedSignUpRole !== data.role) {
            setAuthNotice(
              `This Google account is already registered as a ${
                data.role === "recruiter" ? "Recruiter" : "Student"
              }. Redirecting to your ${
                data.role === "recruiter" ? "Recruiter" : "Student"
              } Dashboard.`
            );
          }

          const safeDisplayName = buildSafeDisplayName(firebaseUser);
          const safePhoto = firebaseUser.photoURL?.trim().slice(0, 500);

          // Targeted update only when profile metadata actually changed
          if (
            data.displayName !== safeDisplayName ||
            (safePhoto && data.photoURL !== safePhoto)
          ) {
            const updates: Record<string, unknown> = {
              displayName: safeDisplayName,
              updatedAt: serverTimestamp(),
            };
            if (safePhoto) {
              updates.photoURL = safePhoto;
            }
            try {
              await updateDoc(doc(db, "users", firebaseUser.uid), updates);
            } catch (err) {
              if (isPermissionError(err)) {
                handleFirestoreError(err, OperationType.UPDATE, profilePath);
              }
              // Non-fatal metadata sync error; keep user signed in with existing profile
            }
          }

          setUserProfile({
            uid: firebaseUser.uid,
            role: data.role,
            displayName:
              typeof data.displayName === "string" && data.displayName.trim()
                ? data.displayName
                : safeDisplayName,
            email:
              typeof data.email === "string" && data.email.trim()
                ? data.email
                : firebaseUser.email ?? "",
            ...(safePhoto || typeof data.photoURL === "string"
              ? { photoURL: safePhoto ?? (data.photoURL as string) }
              : {}),
          });
          setNeedsRoleSelection(false);
        } else {
          const requestedRole = pendingSignUpRoleRef.current;
          pendingSignUpRoleRef.current = null;

          if (requestedRole) {
            const created = await persistNewProfile(firebaseUser, requestedRole);
            setUserProfile(created);
            setNeedsRoleSelection(false);
          } else {
            // Returning-login clicked by a brand new Google user -> let them pick Student or Recruiter
            setUserProfile(null);
            setNeedsRoleSelection(true);
          }
        }
      } catch (err) {
        pendingSignUpRoleRef.current = null;
        setUserProfile(null);
        setAuthError(formatFirebaseAuthError(err));
      } finally {
        setAuthActionLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [persistNewProfile]);

  const signInWithGoogle = useCallback(
    async (mode: AuthTabMode, chosenRole?: UserRole) => {
      setAuthError(null);
      setAuthNotice(null);
      setAuthActionLoading(true);

      pendingSignUpRoleRef.current =
        mode === "signup" && chosenRole ? chosenRole : null;

      try {
        await signInWithPopup(auth, googleProvider);
      } catch (err) {
        pendingSignUpRoleRef.current = null;
        setAuthError(formatFirebaseAuthError(err));
        setAuthActionLoading(false);
      }
    },
    []
  );

  const completeRoleSelection = useCallback(
    async (role: UserRole) => {
      if (!auth.currentUser) {
        setAuthError("Your sign-in session expired. Please sign in with Google again.");
        return;
      }

      setAuthError(null);
      setAuthNotice(null);
      setAuthActionLoading(true);
      try {
        const created = await persistNewProfile(auth.currentUser, role);
        setUserProfile(created);
        setNeedsRoleSelection(false);
      } catch (err) {
        setAuthError(formatFirebaseAuthError(err));
      } finally {
        setAuthActionLoading(false);
      }
    },
    [persistNewProfile]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthActionLoading(true);
    pendingSignUpRoleRef.current = null;
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
      setNeedsRoleSelection(false);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        authReady,
        authActionLoading,
        needsRoleSelection,
        authError,
        authNotice,
        signInWithGoogle,
        completeRoleSelection,
        logout,
        clearAuthFeedback,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
