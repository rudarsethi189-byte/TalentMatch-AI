import { AlertCircle, AlertTriangle, CheckCircle2, ClipboardList } from "lucide-react";
import type { CandidateTableRow } from "./MatchScoreCards";

interface RecruiterSkillGapOverviewProps {
  rows: CandidateTableRow[];
  totalRequiredSkills: number;
}

export function RecruiterSkillGapOverview({
  rows,
  totalRequiredSkills,
}: RecruiterSkillGapOverviewProps) {
  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="candidate-skill-gap-overview-heading"
      className="animate-enter stagger-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
    >
      <div className="flex flex-col gap-2 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-[#334155]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
            Interview Preparation &amp; Gap Verification
          </p>
          <h3
            id="candidate-skill-gap-overview-heading"
            className="mt-1 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
          >
            Candidate Skill Gap Overview
          </h3>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
            For each candidate, inspect detected Job Description requirements, skills not detected in the resume text, and suggested topics for human interview assessment.
          </p>
        </div>
        <span className="text-xs font-medium text-[#64748B] tabular-nums shrink-0 dark:text-[#CBD5E1]">
          {rows.length} {rows.length === 1 ? "candidate" : "candidates"} shown
        </span>
      </div>

      <div className="mt-6 space-y-6">
        {rows.map((row, idx) => {
          const cand = row.analysis;
          const displayHeading = row.detectedName ?? row.fileName;
          const matchedCount = cand.matchingSkills.length;
          const notDetectedCount = cand.notDetectedSkills.length;
          const totalCount =
            totalRequiredSkills > 0
              ? totalRequiredSkills
              : matchedCount + notDetectedCount;
          const coveragePct =
            totalCount > 0 ? Math.round((matchedCount / totalCount) * 100) : 0;

          const assessmentItems =
            cand.interviewAssessmentAreas && cand.interviewAssessmentAreas.length > 0
              ? cand.interviewAssessmentAreas
              : (cand.backgroundFacts?.reviewAreas ?? []).map((review) => ({
                  area: review,
                  relatedMissingSkill: "General JD Requirement",
                  assessmentFocus:
                    "Verify practical experience and depth during recruiter or technical screening.",
                }));

          return (
            <article
              key={`gap-overview-${cand.id}`}
              className={idx > 0 ? "border-t border-[#E2E8F0] pt-6 dark:border-[#334155]" : ""}
            >
              {/* Candidate Summary Row */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    {displayHeading}
                  </h4>
                  <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    {row.detectedName
                      ? `${row.fileName} · Candidate Name Detected`
                      : `${row.fileName} · Name not detected`}
                  </p>
                </div>

                {!cand.error && (
                  <div className="w-full shrink-0 sm:w-64">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#64748B] dark:text-[#CBD5E1]">
                        Required Skills Detected
                      </span>
                      <span className="font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                        {matchedCount} / {totalCount} ({coveragePct}%)
                      </span>
                    </div>
                    <div
                      className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#0F172A]"
                      role="progressbar"
                      aria-valuenow={coveragePct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${displayHeading} required skill coverage`}
                    >
                      <div
                        className="animate-bar h-full rounded-full bg-[#7C3AED] transition-all duration-300 dark:bg-[#22D3EE]"
                        style={{ width: `${coveragePct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {cand.error ? (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 p-4 text-sm text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                  <span>{cand.error}</span>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
                  {/* Column 1: Required Skills Detected */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        <CheckCircle2 className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
                        <span>Required Skills Detected</span>
                      </h5>
                      <span className="text-xs font-semibold text-[#16A34A] tabular-nums dark:text-[#4ADE80]">
                        {matchedCount}
                      </span>
                    </div>

                    {cand.matchingSkills.length === 0 ? (
                      <p className="mt-3 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        No required Job Description skills were detected in this resume.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2 text-xs">
                        {cand.matchingSkills.map((match) => (
                          <li
                            key={`ov-match-${cand.id}-${match.requiredSkill}`}
                            className="border-b border-[#E2E8F0] pb-2 last:border-b-0 last:pb-0 dark:border-[#334155]"
                          >
                            <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                              {match.requiredSkill}
                              {match.resumeSkill.toLowerCase() !==
                                match.requiredSkill.toLowerCase() && (
                                <span className="ml-1 font-normal text-[#64748B] dark:text-[#CBD5E1]">
                                  (via {match.resumeSkill})
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[#64748B] dark:text-[#CBD5E1]">
                              {match.category}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Column 2: Skills Not Detected */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                        <span>Skills Not Detected</span>
                      </h5>
                      <span className="text-xs font-semibold text-[#B45309] tabular-nums dark:text-[#FCD34D]">
                        {notDetectedCount}
                      </span>
                    </div>

                    {cand.notDetectedSkills.length === 0 ? (
                      <p className="mt-3 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        All extracted Job Description skills were detected in this resume.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2 text-xs">
                        {cand.notDetectedSkills.map((missing) => (
                          <li
                            key={`ov-miss-${cand.id}-${missing.name}`}
                            className="border-b border-[#E2E8F0] pb-2 last:border-b-0 last:pb-0 dark:border-[#334155]"
                          >
                            <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                              {missing.name}
                            </div>
                            <div className="mt-0.5 font-medium text-[#B45309] dark:text-[#FCD34D]">
                              {missing.category} · {missing.statusLabel}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Column 3: Areas Needing Further Interview Assessment */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="flex items-center gap-2 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        <ClipboardList className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                        <span>Interview Assessment Areas</span>
                      </h5>
                      <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                        {assessmentItems.length}
                      </span>
                    </div>

                    {assessmentItems.length === 0 ? (
                      <p className="mt-3 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        No additional interview verification flags generated for this candidate.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5 text-xs">
                        {assessmentItems.map((item, areaIdx) => (
                          <li
                            key={`ov-assess-${cand.id}-${areaIdx}`}
                            className="border-b border-[#E2E8F0] pb-2.5 last:border-b-0 last:pb-0 dark:border-[#334155]"
                          >
                            <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                              {item.area}
                            </div>
                            <div className="mt-0.5 text-[11px] font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                              Topic: {item.relatedMissingSkill}
                            </div>
                            <p className="mt-1 leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                              {item.assessmentFocus}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
