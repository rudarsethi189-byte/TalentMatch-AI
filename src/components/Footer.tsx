import type { AuthTabMode, UserRole, ViewMode } from "../types";

interface FooterProps {
  onNavigate: (view: ViewMode, sectionId?: string) => void;
  userRole: UserRole | null;
  onOpenAuth: (tab: AuthTabMode, role?: UserRole) => void;
}

export function Footer({ onNavigate, userRole, onOpenAuth }: FooterProps) {
  return (
    <footer className="border-t border-[#1E293B] bg-[#0F172A] text-[#FFFFFF] transition-colors duration-200 dark:border-[#334155]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 border-b border-[#1E293B] pb-10 dark:border-[#334155] md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <button
              type="button"
              onClick={() => onNavigate("landing")}
              className="font-display text-xl font-bold tracking-tight text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:text-[#22D3EE]"
            >
              TalentMatch <span className="text-[#22D3EE]">AI</span>
            </button>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
              Resume Screener and Skill Gap Analyzer designed for transparent hiring shortlists and focused student career preparation.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#A78BFA]">
                Platform
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate("landing", "about")}
                    className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                  >
                    About
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate("landing", "features")}
                    className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                  >
                    Features
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-[#A78BFA]">
                Workspaces
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#CBD5E1]">
                {userRole ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(userRole)}
                      className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                    >
                      {userRole === "recruiter"
                        ? "Recruiter Dashboard"
                        : "Student Dashboard"}
                    </button>
                  </li>
                ) : (
                  <>
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("login")}
                        className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                      >
                        Log In
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("signup", "recruiter")}
                        className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                      >
                        Recruiter Sign Up
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("signup", "student")}
                        className="cursor-pointer transition-colors duration-200 hover:text-[#22D3EE] hover:underline underline-offset-4"
                      >
                        Student Sign Up
                      </button>
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="font-display text-sm font-semibold text-[#A78BFA]">
                Architecture
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
                Role-protected workspaces with local PDF parsing, Gemini AI skill extraction, and exportable reports.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 text-xs text-[#94A3B8] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 TalentMatch AI. All rights reserved.</p>
          <p>Resume Screener &amp; Skill Gap Analyzer</p>
        </div>
      </div>
    </footer>
  );
}
