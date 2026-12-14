import { ArrowUpDown, BarChart3, CheckCircle2, Info, Scale, ShieldCheck } from "lucide-react";
import type {
  CandidateSkillAnalysis,
  MatchScoreBreakdown,
} from "../types";

export function FairnessDisclaimerBanner({ redactedCount }: { redactedCount?: number }) {
  return (
    <div className="animate-enter rounded-xl border border-[#7C3AED]/25 bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
          <div>
            <p className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Approximate Alignment Indicator · Human Review Required
            </p>
            <p className="mt-0.5 text-[#64748B] dark:text-[#CBD5E1]">
              Scores combine detected skill coverage (50%), TF-IDF cosine text similarity (30%), and explicit experience/education evidence (20%). Sensitive personal characteristics are excluded, and skills marked “Not detected in resume” are never assumed absent.
            </p>
          </div>
        </div>
        {typeof redactedCount === "number" && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap shrink-0 tabular-nums dark:text-[#CBD5E1]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
            <span>{redactedCount} personal identifiers masked</span>
          </div>
        )}
      </div>
    </div>
  );
}

interface ScoreBreakdownCardProps {
  title: string;
  subtitle?: string;
  scoreBreakdown: MatchScoreBreakdown;
}

export function ScoreBreakdownCard({
  title,
  subtitle,
  scoreBreakdown,
}: ScoreBreakdownCardProps) {
  const {
    finalMatchScore,
    skillMatchScore,
    textSimilarityScore,
    experienceEducationScore,
    skillStats,
    textSimilarityDetails,
    experienceEducationDetails,
  } = scoreBreakdown;

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, finalMatchScore));
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const weightedSkill = (0.5 * skillMatchScore).toFixed(1);
  const weightedText = (0.3 * textSimilarityScore).toFixed(1);
  const weightedExpEdu = (0.2 * experienceEducationScore).toFixed(1);

  return (
    <div className="animate-enter stagger-1 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex flex-col gap-6 border-b border-[#E2E8F0] pb-6 md:flex-row md:items-center md:justify-between dark:border-[#334155]">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
              {subtitle}
            </p>
          )}
          <p className="mt-2 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
            Formula: (0.50 × {skillMatchScore}) + (0.30 × {textSimilarityScore}) + (0.20 ×{" "}
            {experienceEducationScore}) = {weightedSkill} + {weightedText} + {weightedExpEdu} ={" "}
            <strong className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              {finalMatchScore}
            </strong>
          </p>
        </div>

        {/* Circular Gauge for Final Match Score */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="relative h-22 w-22">
            <svg className="h-22 w-22 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                strokeWidth="8"
                className="stroke-[#E2E8F0] transition-colors duration-200 dark:stroke-[#334155]"
              />
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="stroke-[#7C3AED] transition-all duration-300 dark:stroke-[#22D3EE]"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-lg font-bold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                {finalMatchScore}
              </span>
              <span className="text-[10px] font-medium text-[#64748B] dark:text-[#CBD5E1]">
                / 100
              </span>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Overall Match Score
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
              Weighted alignment index
            </p>
          </div>
        </div>
      </div>

      {/* Three Component Progress Bars */}
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* 1. Skill Match Score (50%) */}
        <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Skill Match (50%)
            </span>
            <span className="text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#A78BFA]">
              {skillMatchScore} / 100
            </span>
          </div>
          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#334155]"
            role="progressbar"
            aria-valuenow={skillMatchScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Skill Match Score"
          >
            <div
              className="animate-bar h-full rounded-full bg-[#0F172A] transition-all duration-300 dark:bg-[#A78BFA]"
              style={{ width: `${skillMatchScore}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
            {skillStats.matchedCount} of {skillStats.totalRequiredCount} JD skills detected
          </p>
        </div>

        {/* 2. Text Similarity Score (30%) */}
        <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Text Similarity (30%)
            </span>
            <span className="text-sm font-bold text-[#7C3AED] tabular-nums dark:text-[#A78BFA]">
              {textSimilarityScore} / 100
            </span>
          </div>
          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#334155]"
            role="progressbar"
            aria-valuenow={textSimilarityScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Text Similarity Score"
          >
            <div
              className="animate-bar h-full rounded-full bg-[#7C3AED] transition-all duration-300"
              style={{ width: `${textSimilarityScore}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
            TF-IDF cosine:{" "}
            <span className="font-medium text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
              {textSimilarityDetails.cosineSimilarity.toFixed(2)}
            </span>
            {textSimilarityDetails.sharedTerms.length > 0 && (
              <span className="mt-1 block truncate text-[#64748B] dark:text-[#CBD5E1]">
                Overlap: {textSimilarityDetails.sharedTerms.slice(0, 5).join(", ")}
              </span>
            )}
          </p>
        </div>

        {/* 3. Experience / Education Fit Score (20%) */}
        <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Experience &amp; Education (20%)
            </span>
            <span className="text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#22D3EE]">
              {experienceEducationScore} / 100
            </span>
          </div>
          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#334155]"
            role="progressbar"
            aria-valuenow={experienceEducationScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Experience and Education Fit Score"
          >
            <div
              className="animate-bar h-full rounded-full bg-[#22D3EE] transition-all duration-300"
              style={{ width: `${experienceEducationScore}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
            Status:{" "}
            <span
              className={`font-semibold ${
                experienceEducationDetails.status === "Insufficient information"
                  ? "text-[#B45309] dark:text-[#FCD34D]"
                  : "text-[#0F172A] dark:text-[#FFFFFF]"
              }`}
            >
              {experienceEducationDetails.status}
            </span>
          </p>
        </div>
      </div>

      {/* Experience & Education Transparent Explanation */}
      <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
          <div className="text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
            <p className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Experience &amp; Education Fit Explanation
            </p>
            <p className="mt-1">{experienceEducationDetails.explanation}</p>
            <p className="mt-1.5 text-[#64748B] dark:text-[#CBD5E1]">
              <strong className="font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                JD Requirement:
              </strong>{" "}
              {experienceEducationDetails.jdRequirementSummary}
            </p>
            {experienceEducationDetails.resumeEvidence.length > 0 && (
              <p className="mt-1 text-[#64748B] dark:text-[#CBD5E1]">
                <strong className="font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                  Resume Evidence:
                </strong>{" "}
                {experienceEducationDetails.resumeEvidence.join(" · ")}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export interface CandidateTableRow {
  analysis: CandidateSkillAnalysis;
  fileName: string;
  detectedName: string | null;
}

interface CandidateComparisonSectionProps {
  rows: CandidateTableRow[];
  sortOrder: "desc" | "asc";
  onToggleSort: () => void;
  onSelectCandidate: (candidateId: string) => void;
}

export function CandidateComparisonSection({
  rows,
  sortOrder,
  onToggleSort,
  onSelectCandidate,
}: CandidateComparisonSectionProps) {
  const scoredRows = rows.filter((r) => Boolean(r.analysis.scoreBreakdown));

  return (
    <div className="space-y-6">
      {/* Candidate Comparison Table */}
      <div className="animate-enter stagger-1 overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-6 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#334155]">
          <div>
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Candidate Comparison Table
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
              Sorted by Overall Match Score for reference only · Click any candidate to inspect full breakdown
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleSort}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
            <span>
              Sort: {sortOrder === "desc" ? "Highest Score First" : "Lowest Score First"}
            </span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#EDE9FE]/50 text-xs font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                <th className="px-5 py-3.5">Candidate</th>
                <th className="px-4 py-3.5 text-right">Overall Score</th>
                <th className="px-4 py-3.5 text-right">Skill (50%)</th>
                <th className="px-4 py-3.5 text-right">Text Sim (30%)</th>
                <th className="px-4 py-3.5 text-right">Exp/Edu (20%)</th>
                <th className="px-5 py-3.5 text-right">Matched Skills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {rows.map((row) => {
                const sb = row.analysis.scoreBreakdown;
                return (
                  <tr
                    key={row.analysis.id}
                    onClick={() => onSelectCandidate(row.analysis.id)}
                    className="cursor-pointer transition-colors duration-200 hover:bg-[#EDE9FE]/40 dark:hover:bg-[#0F172A]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                        {row.detectedName ?? row.fileName}
                      </div>
                      <div className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        {row.detectedName
                          ? `${row.fileName}`
                          : "Name not detected in header"}
                      </div>
                    </td>

                    {sb ? (
                      <>
                        <td className="px-4 py-3.5 text-right text-sm font-bold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                          {sb.finalMatchScore}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                          {sb.skillMatchScore}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                          {sb.textSimilarityScore}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                          {sb.experienceEducationScore}
                          {sb.experienceEducationDetails.status ===
                            "Insufficient information" && (
                            <span className="block text-[11px] font-medium text-[#B45309] dark:text-[#FCD34D]">
                              Insufficient info
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                          {sb.skillStats.matchedCount} / {sb.skillStats.totalRequiredCount}
                        </td>
                      </>
                    ) : (
                      <td
                        colSpan={5}
                        className="px-4 py-3.5 text-right text-xs font-medium text-[#DC2626] dark:text-[#F87171]"
                      >
                        {row.analysis.error ?? "Extraction error"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual Score Comparison Bar Chart */}
      {scoredRows.length > 0 && (
        <div className="animate-enter stagger-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Weighted Score Comparison Chart
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  Visualizing each candidate’s Skill Match (50%), Text Similarity (30%), and Exp/Edu Fit (20%)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B] dark:text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0F172A] dark:bg-[#A78BFA]" />
                Skill (50%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#7C3AED]" />
                Text Similarity (30%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#22D3EE]" />
                Exp/Edu (20%)
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {scoredRows.map((row) => {
              const sb = row.analysis.scoreBreakdown!;
              const wSkill = 0.5 * sb.skillMatchScore;
              const wText = 0.3 * sb.textSimilarityScore;
              const wExp = 0.2 * sb.experienceEducationScore;

              return (
                <div key={`chart-${row.analysis.id}`} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-4 text-xs">
                    <span className="truncate font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      {row.detectedName ?? row.fileName}
                    </span>
                    <span className="font-bold text-[#0F172A] tabular-nums shrink-0 dark:text-[#FFFFFF]">
                      {sb.finalMatchScore} / 100
                    </span>
                  </div>
                  <div
                    className="flex h-3.5 w-full overflow-hidden rounded-lg bg-[#E2E8F0] transition-colors duration-200 dark:bg-[#0F172A]"
                    aria-label={`${row.detectedName ?? row.fileName} weighted score ${sb.finalMatchScore} out of 100`}
                  >
                    <div
                      className="animate-bar h-full bg-[#0F172A] dark:bg-[#A78BFA]"
                      style={{ width: `${wSkill}%` }}
                      title={`Skill Match contribution: ${wSkill.toFixed(1)}`}
                    />
                    <div
                      className="animate-bar h-full bg-[#7C3AED]"
                      style={{ width: `${wText}%` }}
                      title={`Text Similarity contribution: ${wText.toFixed(1)}`}
                    />
                    <div
                      className="animate-bar h-full bg-[#22D3EE]"
                      style={{ width: `${wExp}%` }}
                      title={`Experience/Education contribution: ${wExp.toFixed(1)}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function StudentWeightedContributionChart({
  scoreBreakdown,
}: {
  scoreBreakdown: MatchScoreBreakdown;
}) {
  const wSkill = Number((0.5 * scoreBreakdown.skillMatchScore).toFixed(1));
  const wText = Number((0.3 * scoreBreakdown.textSimilarityScore).toFixed(1));
  const wExp = Number((0.2 * scoreBreakdown.experienceEducationScore).toFixed(1));

  const items = [
    {
      label: "Skill Match (50% max 50 pts)",
      points: wSkill,
      max: 50,
      color: "bg-[#0F172A] dark:bg-[#A78BFA]",
    },
    {
      label: "Text Similarity (30% max 30 pts)",
      points: wText,
      max: 30,
      color: "bg-[#7C3AED]",
    },
    {
      label: "Experience & Education (20% max 20 pts)",
      points: wExp,
      max: 20,
      color: "bg-[#22D3EE]",
    },
  ];

  return (
    <div className="animate-enter stagger-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <BarChart3 className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            Weighted Score Contribution Chart
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
            Points contributed by each component toward your {scoreBreakdown.finalMatchScore} / 100 match index
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {items.map((item) => {
          const fillPercent = Math.min(100, (item.points / item.max) * 100);
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                  {item.label}
                </span>
                <span className="font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                  {item.points.toFixed(1)} / {item.max} pts
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] transition-colors duration-200 dark:bg-[#0F172A]">
                <div
                  className={`animate-bar h-full rounded-full transition-all duration-300 ${item.color}`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B] dark:border-[#334155] dark:text-[#CBD5E1]">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
        <span>
          Total Weighted Score:{" "}
          <strong className="font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
            {wSkill.toFixed(1)} + {wText.toFixed(1)} + {wExp.toFixed(1)} ={" "}
            {scoreBreakdown.finalMatchScore} / 100
          </strong>
        </span>
      </div>
    </div>
  );
}
