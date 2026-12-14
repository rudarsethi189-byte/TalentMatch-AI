import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Layers, Sparkles } from "lucide-react";
import {
  SKILL_CATEGORIES,
  type ExtractedSkill,
  type MatchedSkillComparison,
  type MissingSkillItem,
  type SkillCategory,
} from "../types";

interface CategorizedSkillsCardProps {
  title: string;
  subtitle: string;
  skills: ExtractedSkill[];
  accentTone?: "navy" | "sky";
  emptyText: string;
}

export function CategorizedSkillsCard({
  title,
  subtitle,
  skills,
  accentTone = "navy",
  emptyText,
}: CategorizedSkillsCardProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | SkillCategory>("all");

  const grouped = useMemo(() => {
    const map = new Map<SkillCategory, ExtractedSkill[]>();
    for (const cat of SKILL_CATEGORIES) {
      map.set(cat, []);
    }
    for (const skill of skills) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return map;
  }, [skills]);

  const categoriesToDisplay =
    selectedCategory === "all"
      ? SKILL_CATEGORIES.filter((cat) => (grouped.get(cat)?.length ?? 0) > 0)
      : SKILL_CATEGORIES.filter((cat) => cat === selectedCategory);

  return (
    <div className="animate-enter rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#334155]">
        <div>
          <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">{subtitle}</p>
        </div>
        <span
          className={`text-xs font-semibold tabular-nums ${
            accentTone === "sky"
              ? "text-[#7C3AED] dark:text-[#22D3EE]"
              : "text-[#0F172A] dark:text-[#A78BFA]"
          }`}
        >
          {skills.length} {skills.length === 1 ? "skill" : "skills"}
        </span>
      </div>

      {skills.length > 0 && (
        <div
          role="tablist"
          aria-label={`Filter ${title} by category`}
          className="mt-4 flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === "all"}
            onClick={() => setSelectedCategory("all")}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
              selectedCategory === "all"
                ? "bg-[#7C3AED] text-[#FFFFFF]"
                : "border border-[#E2E8F0] bg-[#EDE9FE]/45 text-[#64748B] hover:border-[#7C3AED]/40 hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:border-[#22D3EE]/50 dark:hover:text-[#FFFFFF]"
            }`}
          >
            All ({skills.length})
          </button>
          {SKILL_CATEGORIES.map((cat) => {
            const count = grouped.get(cat)?.length ?? 0;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                  selectedCategory === cat
                    ? "bg-[#7C3AED] text-[#FFFFFF]"
                    : "border border-[#E2E8F0] bg-[#EDE9FE]/45 text-[#64748B] hover:border-[#7C3AED]/40 hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:border-[#22D3EE]/50 dark:hover:text-[#FFFFFF]"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {skills.length === 0 ? (
        <p className="mt-5 text-sm text-[#64748B] dark:text-[#CBD5E1]">{emptyText}</p>
      ) : (
        <div className="mt-5 space-y-5">
          {categoriesToDisplay.map((cat) => {
            const items = grouped.get(cat) ?? [];
            if (items.length === 0) return null;
            return (
              <div key={cat}>
                <h4 className="flex items-center gap-2 text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                  <Layers className="h-3.5 w-3.5" />
                  <span>{cat}</span>
                </h4>
                <ul className="mt-2.5 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
                  {items.map((skill) => (
                    <li key={`${cat}-${skill.name}`} className="px-4 py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                          {skill.name}
                        </span>
                        {skill.certainty === "uncertain" && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                            <HelpCircle className="h-3.5 w-3.5 text-[#F59E0B]" />
                            <span>Uncertain</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                        {skill.evidence}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ComparisonCardsGridProps {
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
}

export function ComparisonCardsGrid({
  matchingSkills,
  notDetectedSkills,
}: ComparisonCardsGridProps) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Matching Skills Card */}
      <div className="animate-enter stagger-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#16A34A] dark:text-[#4ADE80]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Matching Skills
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                Required by the Job Description and supported in the resume
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#16A34A] tabular-nums dark:text-[#4ADE80]">
            {matchingSkills.length} matched
          </span>
        </div>

        {matchingSkills.length === 0 ? (
          <p className="mt-5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
            No matching skills were detected between the Job Description and this resume.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
            {matchingSkills.map((match) => (
              <li key={`${match.category}-${match.requiredSkill}`} className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    {match.requiredSkill}
                    {match.resumeSkill.toLowerCase() !== match.requiredSkill.toLowerCase() && (
                      <span className="ml-1.5 text-xs font-normal text-[#64748B] dark:text-[#CBD5E1]">
                        (matched via {match.resumeSkill})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-[#7C3AED] dark:text-[#22D3EE]">
                      {match.category}
                    </span>
                    {match.certainty === "uncertain" && (
                      <span className="inline-flex items-center gap-1 font-medium text-[#B45309] dark:text-[#FCD34D]">
                        · Uncertain
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  <strong className="font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                    Resume evidence:
                  </strong>{" "}
                  {match.resumeEvidence}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Not Detected in Resume Card */}
      <div className="animate-enter stagger-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#F59E0B]" />
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Not Detected in Resume
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                Mentioned in the Job Description without clear evidence in the resume text
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#B45309] tabular-nums dark:text-[#FCD34D]">
            {notDetectedSkills.length} not detected
          </span>
        </div>

        {notDetectedSkills.length === 0 ? (
          <p className="mt-5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
            All extracted Job Description skills had supporting evidence in this resume.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
            {notDetectedSkills.map((missing) => (
              <li key={`${missing.category}-${missing.name}`} className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    {missing.name}
                  </span>
                  <span className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                    {missing.category} · {missing.statusLabel}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                  <strong className="font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                    JD context:
                  </strong>{" "}
                  {missing.jdEvidence}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AiProcessingBanner({ redactedCount }: { redactedCount?: number }) {
  return (
    <div className="animate-enter flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#7C3AED]/25 bg-[#FFFFFF] px-4 py-3 text-xs text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF]">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
        <span>
          Extracted with Gemini AI · No candidate ranking or fit percentages are computed · Unclear items are marked Uncertain
        </span>
      </div>
      {typeof redactedCount === "number" && (
        <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
          {redactedCount} personal {redactedCount === 1 ? "identifier" : "identifiers"} masked before AI processing
        </span>
      )}
    </div>
  );
}
