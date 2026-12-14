import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Info,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { AuthTabMode, UserRole } from "../types";

interface AuthPageProps {
  initialTab: AuthTabMode;
  preselectedRole: UserRole;
  accessNotice: string | null;
  onBackHome: () => void;
  onTabChange?: (tab: AuthTabMode) => void;
}

function GoogleIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPage({
  initialTab,
  preselectedRole,
  accessNotice,
  onBackHome,
  onTabChange,
}: AuthPageProps) {
  const {
    user,
    authActionLoading,
    needsRoleSelection,
    authError,
    authNotice,
    signInWithGoogle,
    completeRoleSelection,
    logout,
    clearAuthFeedback,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AuthTabMode>(initialTab);
  const [selectedRole, setSelectedRole] = useState<UserRole>(preselectedRole);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSelectedRole(preselectedRole);
  }, [preselectedRole]);

  const handleTabSwitch = (nextTab: AuthTabMode) => {
    clearAuthFeedback();
    setActiveTab(nextTab);
    onTabChange?.(nextTab);
  };

  const renderRoleSelector = () => (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
        Choose Your Workspace Role
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setSelectedRole("student")}
          disabled={authActionLoading}
          className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] ${
            selectedRole === "student"
              ? "border-[#7C3AED] bg-[#EDE9FE]/55 ring-2 ring-[#22D3EE]/40 dark:border-[#22D3EE] dark:bg-[#0F172A] dark:ring-[#22D3EE]/30"
              : "border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#7C3AED]/50 dark:border-[#334155] dark:bg-[#0F172A]/60 dark:hover:border-[#22D3EE]/50"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#1E293B] dark:text-[#22D3EE]">
              <GraduationCap className="h-4 w-4" />
            </span>
            {selectedRole === "student" && (
              <CheckCircle2 className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
            )}
          </div>
          <span className="mt-3 font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            Student
          </span>
          <span className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
            Analyze your resume, detect missing skills, and follow a career roadmap.
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedRole("recruiter")}
          disabled={authActionLoading}
          className={`flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] ${
            selectedRole === "recruiter"
              ? "border-[#7C3AED] bg-[#EDE9FE]/55 ring-2 ring-[#22D3EE]/40 dark:border-[#22D3EE] dark:bg-[#0F172A] dark:ring-[#22D3EE]/30"
              : "border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#7C3AED]/50 dark:border-[#334155] dark:bg-[#0F172A]/60 dark:hover:border-[#22D3EE]/50"
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#1E293B] dark:text-[#22D3EE]">
              <Briefcase className="h-4 w-4" />
            </span>
            {selectedRole === "recruiter" && (
              <CheckCircle2 className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
            )}
          </div>
          <span className="mt-3 font-display text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            Recruiter
          </span>
          <span className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
            Screen multiple candidate PDFs, compare scores, and export hiring reports.
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#EDE9FE] px-4 py-12 text-[#0F172A] transition-colors duration-200 sm:px-6 sm:py-16 lg:px-8 dark:bg-[#0F172A] dark:text-[#FFFFFF]">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#475569] cursor-pointer transition-colors duration-200 hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#22D3EE]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to TalentMatch AI Home</span>
        </button>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Midnight Navy Context Panel */}
          <div className="animate-enter flex flex-col justify-between rounded-xl border border-[#0F172A] bg-[#0F172A] p-8 text-[#FFFFFF] transition-colors duration-200 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
            <div>
              <p className="text-xs font-semibold text-[#22D3EE]">
                TalentMatch AI Account Access
              </p>
              <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#FFFFFF] text-balance sm:text-3xl">
                {needsRoleSelection
                  ? "Finish Setting Up Your Workspace"
                  : activeTab === "signup"
                  ? "Create Your TalentMatch AI Account"
                  : "Welcome Back to TalentMatch AI"}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
                Sign in securely with your Google account. Your selected role is persisted in Firestore so you are routed directly to your dedicated Student or Recruiter workspace.
              </p>

              <div className="mt-8 space-y-4 border-t border-[#1E293B] pt-6 text-sm text-[#CBD5E1] dark:border-[#334155]">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
                  <span>
                    Verified Google Sign-In via Firebase Authentication—no manual passwords stored.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
                  <span>
                    <strong className="font-semibold text-[#FFFFFF]">Student Role:</strong>{" "}
                    Resume analysis, skill-gap breakdown, 3-stage roadmap, and personal PDF report.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
                  <span>
                    <strong className="font-semibold text-[#FFFFFF]">Recruiter Role:</strong>{" "}
                    Multi-resume screening, candidate match scoring, and PDF/CSV shortlists.
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-8 border-t border-[#1E293B] pt-4 text-xs text-[#94A3B8] dark:border-[#334155]">
              Role-protected workspaces · Personal resume identifiers masked during AI analysis
            </p>
          </div>

          {/* Right Minimalist Auth Card */}
          <div className="animate-enter stagger-1 flex flex-col justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 lg:col-span-7 dark:border-[#334155] dark:bg-[#1E293B]">
            {(accessNotice || authNotice) && (
              <div
                role="status"
                className="mb-6 flex items-start gap-3 rounded-lg border border-[#7C3AED]/30 bg-[#EDE9FE]/55 px-4 py-3 text-sm text-[#0F172A] dark:border-[#22D3EE]/35 dark:bg-[#0F172A] dark:text-[#FFFFFF]"
              >
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                <span>{authNotice ?? accessNotice}</span>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="mb-6 flex items-start gap-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-4 py-3 text-sm text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {needsRoleSelection && user ? (
              <div>
                <div className="border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                  <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                    One-Time Account Setup
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Select Your Role to Continue
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                    Signed in as{" "}
                    <strong className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      {user.displayName || user.email}
                    </strong>{" "}
                    ({user.email}). Choose how you want to use TalentMatch AI.
                  </p>
                </div>

                <div className="mt-6">{renderRoleSelector()}</div>

                <p className="mt-4 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  Your role determines which dashboard your account can access and cannot be changed from URL or client state.
                </p>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    disabled={authActionLoading}
                    onClick={() => completeRoleSelection(selectedRole)}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-3 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-all duration-200 hover:bg-[#6D28D9] active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                  >
                    {authActionLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Your Workspace...</span>
                      </>
                    ) : (
                      <>
                        <span>
                          Continue as {selectedRole === "recruiter" ? "Recruiter" : "Student"}
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#22D3EE]" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={authActionLoading}
                    onClick={logout}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#0F172A] hover:text-[#0F172A] disabled:opacity-60 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:border-[#22D3EE] dark:hover:text-[#FFFFFF]"
                  >
                    Use Different Account
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {/* Segmented Login / Sign Up Switcher */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/55 p-1 dark:border-[#334155] dark:bg-[#0F172A]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "login"}
                    onClick={() => handleTabSwitch("login")}
                    className={`rounded-md px-4 py-2 text-sm font-semibold cursor-pointer transition-colors duration-200 ${
                      activeTab === "login"
                        ? "bg-[#7C3AED] text-[#FFFFFF]"
                        : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                    }`}
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "signup"}
                    onClick={() => handleTabSwitch("signup")}
                    className={`rounded-md px-4 py-2 text-sm font-semibold cursor-pointer transition-colors duration-200 ${
                      activeTab === "signup"
                        ? "bg-[#7C3AED] text-[#FFFFFF]"
                        : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                    }`}
                  >
                    Sign Up
                  </button>
                </div>

                {activeTab === "login" ? (
                  <div className="mt-6">
                    <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Log In to Your Workspace
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      Sign in with the Google account you registered with. Returning students are directed to the Student Dashboard, and recruiters are directed to the Recruiter Dashboard.
                    </p>

                    <div className="mt-6">
                      <button
                        type="button"
                        disabled={authActionLoading}
                        onClick={() => signInWithGoogle("login")}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3 text-sm font-semibold text-[#0F172A] cursor-pointer transition-all duration-200 hover:border-[#7C3AED] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE]"
                      >
                        {authActionLoading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-[#7C3AED] dark:text-[#22D3EE]" />
                            <span>Signing in with Google...</span>
                          </>
                        ) : (
                          <>
                            <GoogleIcon />
                            <span>Continue with Google</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 text-xs leading-relaxed text-[#475569] dark:border-[#334155] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]">
                      New to TalentMatch AI?{" "}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch("signup")}
                        className="font-semibold text-[#7C3AED] cursor-pointer hover:underline dark:text-[#22D3EE]"
                      >
                        Switch to Sign Up
                      </button>{" "}
                      to choose your Student or Recruiter role before creating your account.
                    </div>
                  </div>
                ) : (
                  <div className="mt-6">
                    <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Sign Up &amp; Choose Your Role
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      Select whether you are using TalentMatch AI as a Student or a Recruiter, then register with your Google account.
                    </p>

                    <div className="mt-6">{renderRoleSelector()}</div>

                    <div className="mt-6">
                      <button
                        type="button"
                        disabled={authActionLoading}
                        onClick={() => signInWithGoogle("signup", selectedRole)}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg bg-[#7C3AED] px-5 py-3 text-sm font-semibold text-[#FFFFFF] cursor-pointer transition-all duration-200 hover:bg-[#6D28D9] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                      >
                        {authActionLoading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Creating your account...</span>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#FFFFFF]">
                              <GoogleIcon />
                            </span>
                            <span>
                              Sign Up with Google as{" "}
                              {selectedRole === "recruiter" ? "Recruiter" : "Student"}
                            </span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 text-xs leading-relaxed text-[#475569] dark:border-[#334155] dark:bg-[#0F172A]/60 dark:text-[#CBD5E1]">
                      Already have an account?{" "}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch("login")}
                        className="font-semibold text-[#7C3AED] cursor-pointer hover:underline dark:text-[#22D3EE]"
                      >
                        Log In here
                      </button>
                      .
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
