import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Compass,
  Cpu,
  FileSearch,
  Gauge,
  GitCompare,
  GraduationCap,
  Layout,
  LogIn,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { AuthTabMode, UserRole, ViewMode } from "../types";

interface LandingPageProps {
  onSelectMode: (mode: ViewMode) => void;
  onOpenAuth: (tab: AuthTabMode, role?: UserRole) => void;
}

export function LandingPage({ onSelectMode, onOpenAuth }: LandingPageProps) {
  const { userProfile } = useAuth();
  const [workflowTab, setWorkflowTab] = useState<"recruiter" | "student">("recruiter");

  const recruiterSteps = [
    {
      step: "01. Define Job Criteria",
      detail:
        "Paste your target role description and required competencies so every candidate is evaluated against consistent criteria.",
    },
    {
      step: "02. Extract & Screen Multiple PDFs",
      detail:
        "Upload multiple applicant PDF resumes in one batch, extract readable text locally, and analyze skill coverage per candidate.",
    },
    {
      step: "03. Compare Scores & Export Reports",
      detail:
        "Inspect weighted match breakdowns, interview review flags, and download structured PDF or CSV reports.",
    },
  ];

  const studentSteps = [
    {
      step: "01. Paste a Target Job Description",
      detail:
        "Enter the job posting for your target internship or role so TalentMatch AI extracts core technical and soft skill requirements.",
    },
    {
      step: "02. Benchmark Your PDF Resume",
      detail:
        "Upload your PDF resume to compute your weighted match score, matched skills, and skills not yet detected.",
    },
    {
      step: "03. Follow Your Improvement Roadmap",
      detail:
        "Work through your 3-stage learning roadmap with verified free resources, project ideas, and downloadable PDF feedback.",
    },
  ];

  const activeSteps = workflowTab === "recruiter" ? recruiterSteps : studentSteps;

  return (
    <div className="bg-[#EDE9FE] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#FFFFFF]">
      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy & Dual Entry Actions */}
            <div className="animate-enter flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                TalentMatch AI · Resume Screener &amp; Skill Gap Analyzer
              </p>

              <h1
                className="mt-4 font-display font-bold tracking-tight text-[#0F172A] text-balance dark:text-[#FFFFFF]"
                style={{ fontSize: "clamp(2rem, 3.6vw, 3rem)", lineHeight: 1.15 }}
              >
                Find the Right Talent. Discover Your Career Potential.
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                One minimal workspace built for two sides of hiring: recruiters comparing multiple candidate resumes against job descriptions, and students identifying missing skills for their target careers.
              </p>

              {userProfile ? (
                <div className="mt-8 space-y-4">
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/55 px-4 py-3 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF]">
                    Signed in as{" "}
                    <strong className="font-semibold">{userProfile.displayName}</strong> ·{" "}
                    {userProfile.role === "recruiter" ? "Recruiter" : "Student"} Account
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectMode(userProfile.role)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                  >
                    {userProfile.role === "recruiter" ? (
                      <Briefcase className="h-4 w-4" />
                    ) : (
                      <GraduationCap className="h-4 w-4" />
                    )}
                    <span>
                      Open{" "}
                      {userProfile.role === "recruiter"
                        ? "Recruiter Dashboard"
                        : "Student Dashboard"}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#22D3EE]" />
                  </button>
                </div>
              ) : (
                <div className="mt-8 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup", "recruiter")}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                    >
                      <Briefcase className="h-4 w-4" />
                      <span>Recruiter Mode</span>
                      <ArrowRight className="h-4 w-4 text-[#22D3EE]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup", "student")}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#0F172A] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 hover:border-[#7C3AED] hover:bg-[#EDE9FE]/50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE]"
                    >
                      <GraduationCap className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                      <span>Student Mode</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] whitespace-nowrap cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                    >
                      <LogIn className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                      <span>Log In with Google</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup", "student")}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#0F172A] whitespace-nowrap cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                    >
                      <UserPlus className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                      <span>Sign Up &amp; Choose Role</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Minimal Architectural Workspace Preview */}
            <div className="animate-enter stagger-1 lg:col-span-6">
              <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-6 text-[#FFFFFF] sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]">
                <div className="flex items-center justify-between gap-4 border-b border-[#1E293B] pb-4 dark:border-[#334155]">
                  <div>
                    <p className="text-xs font-semibold text-[#22D3EE]">
                      Evaluation Architecture
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-[#FFFFFF]">
                      Weighted Alignment Formula
                    </h2>
                  </div>
                  <BarChart3 className="h-5 w-5 text-[#A78BFA]" />
                </div>

                <div className="mt-6 space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#CBD5E1]">
                        Skill Match Coverage
                      </span>
                      <span className="font-semibold text-[#A78BFA] tabular-nums">
                        50% weight
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E293B] dark:bg-[#0F172A]">
                      <div
                        className="animate-bar h-full rounded-full bg-[#A78BFA]"
                        style={{ width: "50%" }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#CBD5E1]">
                        TF-IDF Text Similarity
                      </span>
                      <span className="font-semibold text-[#7C3AED] tabular-nums">
                        30% weight
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E293B] dark:bg-[#0F172A]">
                      <div
                        className="animate-bar stagger-1 h-full rounded-full bg-[#7C3AED]"
                        style={{ width: "30%" }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#CBD5E1]">
                        Experience &amp; Education Fit
                      </span>
                      <span className="font-semibold text-[#22D3EE] tabular-nums">
                        20% weight
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E293B] dark:bg-[#0F172A]">
                      <div
                        className="animate-bar stagger-2 h-full rounded-full bg-[#22D3EE]"
                        style={{ width: "20%" }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#1E293B] pt-5 sm:grid-cols-2 dark:border-[#334155]">
                  <div className="rounded-lg border border-[#1E293B] bg-[#1E293B]/60 p-4 dark:border-[#334155] dark:bg-[#0F172A]/60">
                    <p className="text-xs font-semibold text-[#22D3EE]">
                      Recruiter Mode
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Batch PDF screening, ranking table, skill gaps, PDF &amp; CSV exports.
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E293B] bg-[#1E293B]/60 p-4 dark:border-[#334155] dark:bg-[#0F172A]/60">
                    <p className="text-xs font-semibold text-[#A78BFA]">
                      Student Mode
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      Gap analysis, 3-stage learning roadmap, verified free docs, PDF export.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width audience summary row below hero split */}
          <div className="mt-12 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  For Recruiters &amp; Hiring Teams
                </h2>
                <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                  Multi-Resume Screening
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                Evaluate multiple applicant resumes against a single job description in one organized dashboard, keeping hiring criteria consistent across every role.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  For Students &amp; Job Seekers
                </h2>
                <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                  Personal Skill Audit
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                Compare your resume directly against a target job posting to spot missing technical skills, clarify project impact, and prepare before applying.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How the Platform Works */}
      <section
        id="how-it-works"
        className="border-b border-[#E2E8F0] bg-[#EDE9FE] py-16 transition-colors duration-200 sm:py-20 dark:border-[#334155] dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                How It Works
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]">
                A structured workflow tailored to your goal
              </h2>
              <p className="mt-3 text-base text-[#475569] dark:text-[#CBD5E1]">
                Switch between the Recruiter and Student tracks below to preview how TalentMatch AI structures resume review and skill-gap analysis.
              </p>
            </div>

            {/* Interactive Segmented Control */}
            <div
              role="tablist"
              aria-label="Select workflow track"
              className="inline-flex w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-1 sm:w-auto dark:border-[#334155] dark:bg-[#1E293B]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workflowTab === "recruiter"}
                onClick={() => setWorkflowTab("recruiter")}
                className={`flex-1 rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 sm:flex-none ${
                  workflowTab === "recruiter"
                    ? "bg-[#7C3AED] text-[#FFFFFF]"
                    : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                }`}
              >
                Recruiter Workflow
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workflowTab === "student"}
                onClick={() => setWorkflowTab("student")}
                className={`flex-1 rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 sm:flex-none ${
                  workflowTab === "student"
                    ? "bg-[#7C3AED] text-[#FFFFFF]"
                    : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                }`}
              >
                Student Workflow
              </button>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Numbered Steps Panel */}
            <div className="flex flex-col justify-between divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 lg:col-span-7 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#1E293B]">
              {activeSteps.map((item) => (
                <div key={item.step} className="p-6 sm:p-8">
                  <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    {item.step}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                    {item.detail}
                  </p>
                </div>
              ))}
              <div className="flex flex-col gap-3 bg-[#EDE9FE]/35 p-6 sm:flex-row sm:items-center sm:justify-between dark:bg-[#0F172A]/60">
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                  Role-protected workspaces · Verified Google Sign-In
                </p>
                <button
                  type="button"
                  onClick={() =>
                    userProfile
                      ? onSelectMode(userProfile.role)
                      : onOpenAuth("signup", workflowTab)
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C3AED] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:text-[#0F172A] dark:text-[#22D3EE] dark:hover:text-[#FFFFFF]"
                >
                  <span>
                    {workflowTab === "recruiter"
                      ? "Open Recruiter Dashboard"
                      : "Open Student Dashboard"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Track Deliverables Summary Card */}
            <div className="lg:col-span-5">
              <div className="flex h-full flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]">
                <div>
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#0F172A] dark:text-[#22D3EE]">
                    {workflowTab === "recruiter" ? (
                      <Users className="h-5 w-5" />
                    ) : (
                      <Compass className="h-5 w-5" />
                    )}
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {workflowTab === "recruiter"
                      ? "What Recruiters Receive"
                      : "What Students Receive"}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                    {workflowTab === "recruiter"
                      ? "Every screening session produces transparent scoring and verifiable skill evidence across all uploaded applicants."
                      : "Every analysis turns missing job requirements into concrete learning actions backed by verified documentation."}
                  </p>

                  <ul className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-6 text-sm text-[#0F172A] dark:border-[#334155] dark:text-[#FFFFFF]">
                    {(workflowTab === "recruiter"
                      ? [
                          "Sortable candidate comparison table",
                          "Weighted Skill, Text Sim & Fit bar chart",
                          "Strengths and interview verification areas",
                          "Formatted PDF and Excel-ready CSV reports",
                        ]
                      : [
                          "Overall resume-to-JD match score gauge",
                          "Categorized matched and missing skills",
                          "3-stage personalised learning roadmap",
                          "Verified free learning links & PDF export",
                        ]
                    ).map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
                  <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                    <span>Personal identifiers masked prior to AI processing</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features Section (Asymmetric 2x2 Bento Grid) */}
      <section
        id="features"
        className="border-b border-[#E2E8F0] bg-[#FFFFFF] py-16 transition-colors duration-200 sm:py-20 dark:border-[#334155] dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]">
              Built for clear screening and actionable career feedback
            </h2>
            <p className="mt-3 text-base text-[#64748B] dark:text-[#CBD5E1]">
              Four focused tools designed to remove guesswork from resume evaluation and early-career preparation.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Feature 1: Featured Midnight Navy Card (7 cols) */}
            <div className="flex flex-col justify-between rounded-xl border border-[#0F172A] bg-[#0F172A] p-6 text-[#FFFFFF] transition-colors duration-200 hover:border-[#7C3AED] md:col-span-7 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#22D3EE]">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#1E293B] text-[#22D3EE] dark:bg-[#0F172A]">
                    <FileSearch className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-[#A78BFA]">
                    Recruiter Mode · Core Workflow
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#FFFFFF]">
                  01. AI Resume Screening
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#CBD5E1]">
                  Organize incoming applicant PDF resumes alongside a single job description so hiring teams can review relevant skills, projects, and qualifications in a consistent format.
                </p>
              </div>
              <div className="mt-8 border-t border-[#1E293B] pt-5 dark:border-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    userProfile
                      ? onSelectMode(userProfile.role)
                      : onOpenAuth("signup", "recruiter")
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#22D3EE] cursor-pointer transition-colors duration-200 hover:text-[#FFFFFF]"
                >
                  <span>Open Recruiter Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Feature 2: Candidate Matching (5 cols) */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/45 p-6 transition-colors duration-200 hover:border-[#7C3AED] md:col-span-5 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#22D3EE]">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFFFF] text-[#7C3AED] dark:bg-[#0F172A] dark:text-[#A78BFA]">
                    <Users className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#CBD5E1]">
                    Recruiter Mode
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  02. Candidate Matching
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  Compare multiple applicants side by side with transparent weighted scoring, TF-IDF similarity, and exportable PDF &amp; CSV reports.
                </p>
              </div>
              <div className="mt-8 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    userProfile
                      ? onSelectMode(userProfile.role)
                      : onOpenAuth("signup", "recruiter")
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C3AED] cursor-pointer transition-colors duration-200 hover:text-[#0F172A] dark:text-[#22D3EE] dark:hover:text-[#FFFFFF]"
                >
                  <span>Explore Screening Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Feature 3: Skill-Gap Analysis (5 cols) */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/45 p-6 transition-colors duration-200 hover:border-[#7C3AED] md:col-span-5 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#22D3EE]">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFFFF] text-[#7C3AED] dark:bg-[#0F172A] dark:text-[#A78BFA]">
                    <GitCompare className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#CBD5E1]">
                    Student Mode
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  03. Skill-Gap Analysis
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  Benchmark your current resume against a target role description to pinpoint technical competencies, frameworks, or domain keywords not yet detected.
                </p>
              </div>
              <div className="mt-8 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    userProfile
                      ? onSelectMode(userProfile.role)
                      : onOpenAuth("signup", "student")
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C3AED] cursor-pointer transition-colors duration-200 hover:text-[#0F172A] dark:text-[#22D3EE] dark:hover:text-[#FFFFFF]"
                >
                  <span>Open Student Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Feature 4: Career Guidance (7 cols) */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 hover:border-[#7C3AED] md:col-span-7 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#22D3EE]">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#7C3AED] dark:bg-[#0F172A] dark:text-[#22D3EE]">
                    <Compass className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                    Student Mode · Career Readiness
                  </span>
                </div>
                <h3 className="mt-6 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  04. Career Improvement Roadmap
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  Turn skill gaps into a structured 3-stage learning roadmap complete with verified free documentation links, practice projects, and completion checklists.
                </p>
              </div>
              <div className="mt-8 border-t border-[#E2E8F0] pt-5 dark:border-[#334155]">
                <button
                  type="button"
                  onClick={() =>
                    userProfile
                      ? onSelectMode(userProfile.role)
                      : onOpenAuth("signup", "student")
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C3AED] cursor-pointer transition-colors duration-200 hover:text-[#0F172A] dark:text-[#22D3EE] dark:hover:text-[#FFFFFF]"
                >
                  <span>Build Your Career Roadmap</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section
        id="about"
        className="bg-[#EDE9FE] py-16 transition-colors duration-200 sm:py-20 dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <p className="text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                About TalentMatch AI
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]">
                Transparent design for hiring teams and emerging talent
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-base dark:text-[#CBD5E1]">
                TalentMatch AI bridges the communication gap between job descriptions and resumes. Rather than treating screening as an opaque black box, our workspace structures requirements clearly for both recruiters and students.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
                <CheckCircle2 className="h-5 w-5 text-[#16A34A] dark:text-[#4ADE80]" />
                <h3 className="mt-3 font-display text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Transparent Weighted Scoring
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  Skill alignment, TF-IDF cosine similarity, and verified evidence shown clearly.
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
                <CheckCircle2 className="h-5 w-5 text-[#16A34A] dark:text-[#4ADE80]" />
                <h3 className="mt-3 font-display text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Privacy &amp; Role Security
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  Google Sign-In with role-protected dashboards and PII masking before AI analysis.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Meet Our Team Section */}
      <section
        id="team"
        aria-labelledby="meet-our-team-heading"
        className="border-t border-[#E2E8F0] bg-[#FFFFFF] py-16 transition-colors duration-200 sm:py-20 dark:border-[#334155] dark:bg-[#0F172A]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
              Our Team
            </p>
            <h2
              id="meet-our-team-heading"
              className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]"
            >
              Meet Our Team
            </h2>
            <p className="mt-3 text-base text-[#64748B] dark:text-[#CBD5E1]">
              The four contributors behind TalentMatch AI’s architecture, research, AI integration, and system quality.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                initials: "RS",
                name: "Rudar Sethi",
                role: "Website Structure & Design",
                summary:
                  "Led layout architecture, responsive grids, design system hierarchy, and interface polish.",
                icon: Layout,
                stagger: "stagger-1",
              },
              {
                initials: "TA",
                name: "Tanish Agrawal",
                role: "Problem Analysis & Research",
                summary:
                  "Defined screening requirements, skill-gap workflows, and fairness evaluation criteria.",
                icon: Search,
                stagger: "stagger-2",
              },
              {
                initials: "MP",
                name: "Mahi Patel",
                role: "AI Functionality & Integration",
                summary:
                  "Engineered Gemini AI extraction pipelines, matching logic, and roadmap generation.",
                icon: Cpu,
                stagger: "stagger-3",
              },
              {
                initials: "AU",
                name: "Ayush Uikey",
                role: "Testing & Performance",
                summary:
                  "Validated end-to-end reliability, scoring accuracy, export integrity, and responsiveness.",
                icon: Gauge,
                stagger: "stagger-4",
              },
            ].map((member) => {
              const Icon = member.icon;
              return (
                <article
                  key={member.name}
                  className={`group animate-enter ${member.stagger} flex h-full flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/35 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7C3AED] hover:bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#22D3EE]`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <div
                        aria-hidden="true"
                        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0F172A] font-display text-sm font-bold tracking-wide text-[#22D3EE] transition-transform duration-200 group-hover:scale-105 dark:border-[#334155] dark:bg-[#0F172A]"
                      >
                        {member.initials}
                      </div>
                      <Icon
                        className="h-4 w-4 shrink-0 text-[#7C3AED] transition-colors duration-200 group-hover:text-[#0F172A] dark:text-[#A78BFA] dark:group-hover:text-[#22D3EE]"
                        aria-hidden="true"
                      />
                    </div>

                    <h3 className="mt-5 font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {member.name}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                      {member.role}
                    </p>
                  </div>

                  <p className="mt-5 border-t border-[#E2E8F0] pt-4 text-xs leading-relaxed text-[#64748B] transition-colors duration-200 dark:border-[#334155] dark:text-[#CBD5E1]">
                    {member.summary}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
