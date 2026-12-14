import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthPage } from "./components/AuthPage";
import { Footer } from "./components/Footer";
import { LandingPage } from "./components/LandingPage";
import { Navbar } from "./components/Navbar";
import { RecruiterDashboard } from "./components/RecruiterDashboard";
import { StudentDashboard } from "./components/StudentDashboard";
import { useAuth } from "./context/AuthContext";
import type { AuthTabMode, UserRole, ViewMode } from "./types";

function parsePathname(pathname: string): {
  view: ViewMode;
  authTab: AuthTabMode;
} {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/recruiter") return { view: "recruiter", authTab: "login" };
  if (clean === "/student") return { view: "student", authTab: "login" };
  if (clean === "/login") return { view: "auth", authTab: "login" };
  if (clean === "/signup") return { view: "auth", authTab: "signup" };
  return { view: "landing", authTab: "login" };
}

function pathForView(view: ViewMode, authTab: AuthTabMode): string {
  if (view === "recruiter") return "/recruiter";
  if (view === "student") return "/student";
  if (view === "auth") return authTab === "signup" ? "/signup" : "/login";
  return "/";
}

export default function App() {
  const {
    user,
    userProfile,
    authReady,
    needsRoleSelection,
    clearAuthFeedback,
  } = useAuth();

  const initialRoute = parsePathname(window.location.pathname);

  const [currentView, setCurrentView] = useState<ViewMode>(initialRoute.view);
  const [authTab, setAuthTab] = useState<AuthTabMode>(initialRoute.authTab);
  const [preselectedRole, setPreselectedRole] = useState<UserRole>("student");
  const [accessNotice, setAccessNotice] = useState<string | null>(null);

  const userManuallyVisitedHomeRef = useRef(false);
  const previousUserUidRef = useRef<string | null>(null);

  const syncUrl = useCallback(
    (view: ViewMode, tab: AuthTabMode = "login", replace = false) => {
      const targetPath = pathForView(view, tab);
      if (window.location.pathname !== targetPath) {
        if (replace) {
          window.history.replaceState({}, "", targetPath);
        } else {
          window.history.pushState({}, "", targetPath);
        }
      }
    },
    []
  );

  const handleOpenAuth = useCallback(
    (tab: AuthTabMode, role: UserRole = "student", notice?: string) => {
      clearAuthFeedback();
      setAccessNotice(notice ?? null);
      setAuthTab(tab);
      setPreselectedRole(role);
      setCurrentView("auth");
      syncUrl("auth", tab);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [clearAuthFeedback, syncUrl]
  );

  const handleNavigate = useCallback(
    (view: ViewMode, sectionId?: string) => {
      setAccessNotice(null);

      if (view === "landing") {
        userManuallyVisitedHomeRef.current = true;
        setCurrentView("landing");
        syncUrl("landing");

        if (sectionId) {
          window.setTimeout(() => {
            const target = document.getElementById(sectionId);
            if (target) {
              target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }, 60);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      if (view === "auth") {
        handleOpenAuth(authTab, preselectedRole);
        return;
      }

      // Guard dashboard navigation against unauthenticated or cross-role access
      if (!authReady) return;

      if (!user || !userProfile) {
        if (needsRoleSelection && user) {
          setCurrentView("auth");
          syncUrl("auth", "signup");
          return;
        }
        const requestedRole: UserRole =
          view === "recruiter" ? "recruiter" : "student";
        handleOpenAuth(
          "signup",
          requestedRole,
          `Please sign in or sign up as a ${
            requestedRole === "recruiter" ? "Recruiter" : "Student"
          } to access the ${
            requestedRole === "recruiter" ? "Recruiter" : "Student"
          } Dashboard.`
        );
        return;
      }

      if (userProfile.role !== view) {
        setAccessNotice(
          `Access denied: Your account is registered as a ${
            userProfile.role === "recruiter" ? "Recruiter" : "Student"
          }. Redirected to your authorized dashboard.`
        );
        setCurrentView(userProfile.role);
        syncUrl(userProfile.role, "login", true);
        return;
      }

      setCurrentView(userProfile.role);
      syncUrl(userProfile.role);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [
      authReady,
      authTab,
      handleOpenAuth,
      needsRoleSelection,
      preselectedRole,
      syncUrl,
      user,
      userProfile,
    ]
  );

  // Sync browser back/forward navigation with auth & role enforcement
  useEffect(() => {
    const onPopState = () => {
      const next = parsePathname(window.location.pathname);
      if (next.view === "landing") {
        userManuallyVisitedHomeRef.current = true;
        setCurrentView("landing");
      } else if (next.view === "auth") {
        setAuthTab(next.authTab);
        setCurrentView("auth");
      } else {
        setCurrentView(next.view);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Enforce route & role protection whenever auth state or currentView changes
  useEffect(() => {
    if (!authReady) return;

    // Detect fresh login / logout transitions
    const currentUid = userProfile?.uid ?? null;
    const justAuthenticated =
      currentUid !== null && previousUserUidRef.current !== currentUid;
    if (justAuthenticated) {
      userManuallyVisitedHomeRef.current = false;
    }
    previousUserUidRef.current = currentUid;

    if (needsRoleSelection && user) {
      if (currentView !== "auth") {
        setCurrentView("auth");
        syncUrl("auth", "signup", true);
      }
      return;
    }

    if (!user || !userProfile) {
      if (currentView === "recruiter" || currentView === "student") {
        setAccessNotice(
          `Please log in to access the ${
            currentView === "recruiter" ? "Recruiter" : "Student"
          } Dashboard.`
        );
        setAuthTab("login");
        setCurrentView("auth");
        syncUrl("auth", "login", true);
      }
      return;
    }

    // Authenticated user with verified role in Firestore
    const authorizedView: ViewMode = userProfile.role;

    if (currentView === "auth") {
      setCurrentView(authorizedView);
      syncUrl(authorizedView, "login", true);
      return;
    }

    if (
      (currentView === "recruiter" || currentView === "student") &&
      currentView !== authorizedView
    ) {
      setAccessNotice(
        `Access denied: Your account role is ${
          authorizedView === "recruiter" ? "Recruiter" : "Student"
        }. Redirected to your authorized dashboard.`
      );
      setCurrentView(authorizedView);
      syncUrl(authorizedView, "login", true);
      return;
    }

    if (currentView === "landing" && !userManuallyVisitedHomeRef.current) {
      setCurrentView(authorizedView);
      syncUrl(authorizedView, "login", true);
    }
  }, [authReady, currentView, needsRoleSelection, syncUrl, user, userProfile]);

  const isCheckingProtectedRoute =
    !authReady && (currentView === "recruiter" || currentView === "student");

  const canShowRecruiterDashboard =
    authReady &&
    Boolean(user) &&
    userProfile?.role === "recruiter" &&
    currentView === "recruiter";

  const canShowStudentDashboard =
    authReady &&
    Boolean(user) &&
    userProfile?.role === "student" &&
    currentView === "student";

  return (
    <div className="flex min-h-screen flex-col bg-[#EDE9FE] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#FFFFFF]">
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenAuth={(tab) => handleOpenAuth(tab)}
      />

      <main className="flex-1">
        {isCheckingProtectedRoute && (
          <div className="animate-page-enter flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center px-4 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#7C3AED] dark:text-[#22D3EE]" />
            <p className="mt-4 font-display text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Verifying your TalentMatch AI session
            </p>
            <p className="mt-1 text-sm text-[#475569] dark:text-[#94A3B8]">
              Checking authentication and workspace role permissions.
            </p>
          </div>
        )}

        {!isCheckingProtectedRoute && currentView === "landing" && (
          <div key="view-landing" className="animate-page-enter">
            <LandingPage
              onSelectMode={(mode) => handleNavigate(mode)}
              onOpenAuth={handleOpenAuth}
            />
          </div>
        )}

        {!isCheckingProtectedRoute && currentView === "auth" && (
          <div key="view-auth" className="animate-page-enter">
            <AuthPage
              initialTab={authTab}
              preselectedRole={preselectedRole}
              accessNotice={accessNotice}
              onBackHome={() => handleNavigate("landing")}
              onTabChange={(nextTab) => {
                setAuthTab(nextTab);
                syncUrl("auth", nextTab, true);
              }}
            />
          </div>
        )}

        {canShowRecruiterDashboard && (
          <div key="view-recruiter" className="animate-page-enter">
            <RecruiterDashboard accessNotice={accessNotice} />
          </div>
        )}

        {canShowStudentDashboard && (
          <div key="view-student" className="animate-page-enter">
            <StudentDashboard accessNotice={accessNotice} />
          </div>
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        userRole={userProfile?.role ?? null}
        onOpenAuth={handleOpenAuth}
      />
    </div>
  );
}
