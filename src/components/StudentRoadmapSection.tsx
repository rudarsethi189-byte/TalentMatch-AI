import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  FolderCode,
  Info,
  Layers,
  RotateCcw,
} from "lucide-react";
import type {
  ExtractedSkill,
  MatchedSkillComparison,
  MissingSkillItem,
  RoadmapSkillItem,
  StudentSkillGapAnalysis,
} from "../types";

interface StudentSkillGapSectionProps {
  resumeSkills: ExtractedSkill[];
  jobDescriptionSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
  skillGapAnalysis?: StudentSkillGapAnalysis;
}

export function StudentSkillGapSection({
  resumeSkills,
  jobDescriptionSkills,
  matchingSkills,
  notDetectedSkills,
  skillGapAnalysis,
}: StudentSkillGapSectionProps) {
  const [selfAuditStatus, setSelfAuditStatus] = useState<
    Record<string, "learn" | "already-know">
  >({});

  const totalRequired = jobDescriptionSkills.length;
  const matchedCount = matchingSkills.length;
  const missingCount = notDetectedSkills.length;
  const coveragePct =
    totalRequired > 0 ? Math.round((matchedCount / totalRequired) * 100) : 0;

  const missingDetailsByLower = useMemo(() => {
    const map = new Map<string, { whyItMatters: string; distinctionNote: string }>();
    if (skillGapAnalysis?.missingSkillDetails) {
      for (const detail of skillGapAnalysis.missingSkillDetails) {
        map.set(detail.skillName.toLowerCase(), {
          whyItMatters: detail.whyItMatters,
          distinctionNote: detail.distinctionNote,
        });
      }
    }
    return map;
  }, [skillGapAnalysis]);

  return (
    <section
      aria-labelledby="student-skill-gap-analysis-heading"
      className="animate-enter stagger-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
    >
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-6 md:flex-row md:items-end md:justify-between dark:border-[#334155]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
            Gap Assessment · Based on Your Resume &amp; Target Job Description
          </p>
          <h3
            id="student-skill-gap-analysis-heading"
            className="mt-1 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
          >
            Your Skill Gap Analysis
          </h3>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
            Compares skills detected in your PDF resume against target Job Description requirements. Skills marked “Not detected in resume” may be areas to learn or existing abilities missing from your document text.
          </p>
        </div>

        <div className="w-full shrink-0 md:w-64">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              JD Skill Coverage
            </span>
            <span className="font-bold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
              {matchedCount} / {totalRequired} ({coveragePct}%)
            </span>
          </div>
          <div
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#0F172A]"
            role="progressbar"
            aria-valuenow={coveragePct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Job Description skill coverage"
          >
            <div
              className="animate-bar h-full rounded-full bg-[#7C3AED] transition-all duration-300 dark:bg-[#22D3EE]"
              style={{ width: `${coveragePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Four-part Skill Inventory Summary */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Skills Detected in Resume */}
        <div className="border-b border-[#E2E8F0] pb-6 lg:border-b-0 lg:border-r lg:pr-6 dark:border-[#334155]">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Skills Detected in Your Resume
            </h4>
            <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
              {resumeSkills.length} detected
            </span>
          </div>
          {resumeSkills.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748B] dark:text-[#CBD5E1]">
              No explicit skills were detected in your uploaded resume text.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
              {resumeSkills.map((skill) => (
                <li key={`gap-res-${skill.name}`} className="px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      {skill.name}
                    </span>
                    <span className="text-[#64748B] dark:text-[#CBD5E1]">{skill.category}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 2. Skills Required by Target Job Description */}
        <div className="pb-2 lg:pl-2">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Skills Required by Target Job Description
            </h4>
            <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
              {jobDescriptionSkills.length} required
            </span>
          </div>
          {jobDescriptionSkills.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748B] dark:text-[#CBD5E1]">
              No explicit skills were extracted from the target Job Description.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
              {jobDescriptionSkills.map((skill) => (
                <li key={`gap-jd-${skill.name}`} className="px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      {skill.name}
                    </span>
                    <span className="font-medium text-[#7C3AED] dark:text-[#22D3EE]">
                      {skill.category}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Matching Skills & Skills Not Detected with Why-It-Matters Explanations */}
      <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[#E2E8F0] pt-6 lg:grid-cols-12 dark:border-[#334155]">
        {/* Matching Skills */}
        <div className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
              <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Matching Skills
              </h4>
            </div>
            <span className="text-xs font-semibold text-[#16A34A] tabular-nums dark:text-[#4ADE80]">
              {matchedCount} matched
            </span>
          </div>

          {matchingSkills.length === 0 ? (
            <p className="mt-3 text-sm text-[#64748B] dark:text-[#CBD5E1]">
              No direct overlap was detected between your resume text and the Job Description requirements.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
              {matchingSkills.map((match) => (
                <li key={`gap-match-${match.requiredSkill}`} className="px-4 py-3 text-xs">
                  <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    {match.requiredSkill}
                    {match.resumeSkill.toLowerCase() !==
                      match.requiredSkill.toLowerCase() && (
                      <span className="ml-1.5 font-normal text-[#64748B] dark:text-[#CBD5E1]">
                        (via {match.resumeSkill})
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[#64748B] dark:text-[#CBD5E1]">
                    {match.resumeEvidence}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Skills Not Detected + Why Each May Matter */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
              <h4 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                Skills Not Detected in Resume &amp; Why They Matter
              </h4>
            </div>
            <span className="text-xs font-semibold text-[#B45309] tabular-nums dark:text-[#FCD34D]">
              {missingCount} not detected
            </span>
          </div>

          {notDetectedSkills.length === 0 ? (
            <div className="mt-3 rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 p-4 text-sm text-[#15803D] dark:border-[#16A34A]/40 dark:bg-[#052E16]/50 dark:text-[#86EFAC]">
              All extracted Job Description skills were detected in your resume text. Continue refining measurable project outcomes for interviews.
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
              {notDetectedSkills.map((missing) => {
                const detail = missingDetailsByLower.get(missing.name.toLowerCase());
                const selfStatus = selfAuditStatus[missing.name] ?? "learn";
                return (
                  <li key={`gap-miss-${missing.name}`} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {missing.name}
                        </span>
                        <span className="ml-2 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                          · {missing.category} · {missing.statusLabel}
                        </span>
                      </div>

                      <div
                        role="group"
                        aria-label={`Self-audit status for ${missing.name}`}
                        className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-0.5 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelfAuditStatus((prev) => ({
                              ...prev,
                              [missing.name]: "learn",
                            }))
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                            selfStatus === "learn"
                              ? "bg-[#7C3AED] text-[#FFFFFF]"
                              : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                          }`}
                        >
                          Need to learn
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelfAuditStatus((prev) => ({
                              ...prev,
                              [missing.name]: "already-know",
                            }))
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                            selfStatus === "already-know"
                              ? "bg-[#0F172A] text-[#22D3EE] dark:bg-[#22D3EE] dark:text-[#0F172A]"
                              : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                          }`}
                        >
                          Know it (add to CV)
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      <strong className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                        Why it matters for this role:
                      </strong>{" "}
                      {detail?.whyItMatters ??
                        `Listed in the Job Description (“${missing.jdEvidence}”).`}
                    </p>

                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      {selfStatus === "already-know"
                        ? "Marked as existing knowledge omitted from your PDF: add a bullet point or project example demonstrating this skill to your resume."
                        : detail?.distinctionNote ??
                          "Not detected in your resume text — verify whether you already know this skill or plan to study it below."}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

interface CareerImprovementRoadmapSectionProps {
  skillGapAnalysis: StudentSkillGapAnalysis;
  analysisKey: string;
  checkedMap?: Record<string, boolean>;
  onToggleTask?: (taskId: string) => void;
  onResetChecklist?: () => void;
}

export function CareerImprovementRoadmapSection({
  skillGapAnalysis,
  analysisKey,
  checkedMap: controlledCheckedMap,
  onToggleTask: controlledToggleTask,
  onResetChecklist: controlledResetChecklist,
}: CareerImprovementRoadmapSectionProps) {
  const { roadmap } = skillGapAnalysis;
  const [checkedTasksByAnalysis, setCheckedTasksByAnalysis] = useState<
    Record<string, Record<string, boolean>>
  >({});

  const checkedMap =
    controlledCheckedMap ?? checkedTasksByAnalysis[analysisKey] ?? {};

  const toggleTask = (taskId: string) => {
    if (controlledToggleTask) {
      controlledToggleTask(taskId);
      return;
    }
    setCheckedTasksByAnalysis((prev) => {
      const current = prev[analysisKey] ?? {};
      return {
        ...prev,
        [analysisKey]: {
          ...current,
          [taskId]: !current[taskId],
        },
      };
    });
  };

  const resetChecklist = () => {
    if (controlledResetChecklist) {
      controlledResetChecklist();
      return;
    }
    setCheckedTasksByAnalysis((prev) => ({
      ...prev,
      [analysisKey]: {},
    }));
  };

  const allChecklistIds = useMemo(() => {
    const ids: string[] = [];
    for (const stage of roadmap.stages) {
      for (const skill of stage.skills) {
        for (const task of skill.checklist) {
          ids.push(task.id);
        }
      }
    }
    return ids;
  }, [roadmap]);

  const totalTasks = allChecklistIds.length;
  const completedTasks = allChecklistIds.filter((id) => Boolean(checkedMap[id])).length;
  const overallProgressPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <section
      aria-labelledby="career-improvement-roadmap-heading"
      className="space-y-6"
    >
      {/* Roadmap Header & Overall Progress Indicator */}
      <div className="animate-enter stagger-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-col gap-5 border-b border-[#E2E8F0] pb-6 lg:flex-row lg:items-center lg:justify-between dark:border-[#334155]">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                Personalised 3-Stage Learning Plan
              </p>
            </div>
            <h3
              id="career-improvement-roadmap-heading"
              className="mt-1 font-display text-xl font-bold text-[#0F172A] sm:text-2xl dark:text-[#FFFFFF]"
            >
              Your Career Improvement Roadmap
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
              {roadmap.summary}
            </p>
          </div>

          {totalTasks > 0 && (
            <div className="w-full shrink-0 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 lg:w-80 dark:border-[#334155] dark:bg-[#0F172A]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Overall Roadmap Progress
                </span>
                <span className="text-sm font-bold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                  {overallProgressPct}%
                </span>
              </div>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#334155]"
                role="progressbar"
                aria-valuenow={overallProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall roadmap task completion"
              >
                <div
                  className="animate-bar h-full rounded-full bg-[#7C3AED] transition-all duration-300 dark:bg-[#22D3EE]"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                <span className="tabular-nums">
                  {completedTasks} of {totalTasks} tasks completed
                </span>
                {completedTasks > 0 && (
                  <button
                    type="button"
                    onClick={resetChecklist}
                    className="inline-flex items-center gap-1 font-semibold text-[#7C3AED] cursor-pointer hover:underline dark:text-[#22D3EE]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Reliability & Scope Disclaimer */}
        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#7C3AED]/25 bg-[#EDE9FE]/55 px-4 py-3 text-xs leading-relaxed text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
          <p>{roadmap.reliabilityNote}</p>
        </div>
      </div>

      {/* Three Separate Stage Cards */}
      <div className="space-y-6">
        {roadmap.stages.map((stage) => {
          const stageTaskIds = stage.skills.flatMap((s) =>
            s.checklist.map((task) => task.id)
          );
          const stageCompleted = stageTaskIds.filter((id) =>
            Boolean(checkedMap[id])
          ).length;
          const stageTotal = stageTaskIds.length;
          const stagePct =
            stageTotal > 0 ? Math.round((stageCompleted / stageTotal) * 100) : 0;

          return (
            <article
              key={stage.id}
              aria-labelledby={`stage-heading-${stage.id}`}
              className="animate-enter rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-7 dark:border-[#334155] dark:bg-[#1E293B]"
            >
              {/* Stage Header & Progress */}
              <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 md:flex-row md:items-center md:justify-between dark:border-[#334155]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] tabular-nums dark:text-[#A78BFA]">
                    Stage {stage.stageNumber} of 3
                  </p>
                  <h4
                    id={`stage-heading-${stage.id}`}
                    className="mt-0.5 font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                  >
                    {stage.stageNumber}. {stage.title}
                  </h4>
                  <p className="mt-1 text-xs text-[#64748B] sm:text-sm dark:text-[#CBD5E1]">
                    {stage.description}
                  </p>
                </div>

                <div className="w-full shrink-0 md:w-56">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-medium text-[#64748B] dark:text-[#CBD5E1]">
                      Stage Progress
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                      {stageCompleted} / {stageTotal} tasks ({stagePct}%)
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#0F172A]"
                    role="progressbar"
                    aria-valuenow={stagePct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${stage.title} stage progress`}
                  >
                    <div
                      className="animate-bar h-full rounded-full bg-[#7C3AED] transition-all duration-300 dark:bg-[#22D3EE]"
                      style={{ width: `${stagePct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Skills in This Stage */}
              {stage.skills.length === 0 ? (
                <p className="mt-5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  No unaddressed skills from your current gap analysis were placed in this stage.
                </p>
              ) : (
                <div className="mt-6 space-y-6">
                  {stage.skills.map((skill, idx) => (
                    <RoadmapSkillCard
                      key={skill.id}
                      skill={skill}
                      checkedMap={checkedMap}
                      onToggleTask={toggleTask}
                      showDivider={idx > 0}
                    />
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

interface RoadmapSkillCardProps {
  skill: RoadmapSkillItem;
  checkedMap: Record<string, boolean>;
  onToggleTask: (taskId: string) => void;
  showDivider: boolean;
}

function RoadmapSkillCard({
  skill,
  checkedMap,
  onToggleTask,
  showDivider,
}: RoadmapSkillCardProps) {
  const skillCompleted = skill.checklist.filter((t) =>
    Boolean(checkedMap[t.id])
  ).length;
  const skillTotal = skill.checklist.length;
  const skillPct =
    skillTotal > 0 ? Math.round((skillCompleted / skillTotal) * 100) : 0;

  return (
    <div className={showDivider ? "border-t border-[#E2E8F0] pt-6 dark:border-[#334155]" : ""}>
      {/* Skill Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h5 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              {skill.skillName}
            </h5>
            <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
              · {skill.learningLevel} Level
            </span>
            <span className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
              · {skill.category}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
            <strong className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Why learn it:
            </strong>{" "}
            {skill.whyLearn}
          </p>
        </div>

        <div className="shrink-0 text-xs font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
          {skillCompleted} / {skillTotal} completed ({skillPct}%)
        </div>
      </div>

      {/* Topics, Practical Project & Completion Checklist Grid */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Topics to Cover & Practical Project Idea */}
        <div className="space-y-5 lg:col-span-6">
          <div>
            <h6 className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              <Layers className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
              <span>Important Topics to Cover</span>
            </h6>
            <ul className="mt-2.5 space-y-1.5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
              {skill.topicsToCover.map((topic, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                    0{idx + 1}.
                  </span>
                  <span>{topic}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
            <h6 className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              <FolderCode className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
              <span>Practical Project Idea</span>
            </h6>
            <p className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              {skill.practicalProjectIdea.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
              {skill.practicalProjectIdea.description}
            </p>
          </div>
        </div>

        {/* Interactive Completion Checklist */}
        <div className="lg:col-span-6">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <h6 className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                <ClipboardCheck className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                <span>Completion Checklist</span>
              </h6>
              <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                {skillCompleted}/{skillTotal}
              </span>
            </div>

            <ul className="mt-3 space-y-2.5">
              {skill.checklist.map((task) => {
                const isChecked = Boolean(checkedMap[task.id]);
                return (
                  <li key={task.id}>
                    <label className="flex min-h-[36px] cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors duration-200 hover:bg-[#FFFFFF] dark:hover:bg-[#1E293B]">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleTask(task.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#E2E8F0] accent-[#7C3AED] cursor-pointer dark:border-[#334155] dark:accent-[#22D3EE]"
                      />
                      <span
                        className={
                          isChecked
                            ? "line-through text-[#64748B]/60 dark:text-[#CBD5E1]/50"
                            : "text-[#0F172A] dark:text-[#FFFFFF]"
                        }
                      >
                        {task.label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Verified Free Learning Resources */}
      <div className="mt-5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h6 className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
            <BookOpen className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
            <span>Free Verified Learning Resources</span>
          </h6>
          <span className="text-[11px] text-[#64748B] dark:text-[#CBD5E1]">
            Verified public documentation &amp; tutorials · Opens in new tab
          </span>
        </div>

        {(() => {
          const verifiedResources = skill.resources.filter(
            (resource) =>
              typeof resource.url === "string" &&
              resource.url.trim().startsWith("https://")
          );

          if (verifiedResources.length === 0) {
            return (
              <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 px-4 py-3 text-xs text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                No verified resource available yet
              </div>
            );
          }

          return (
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              {verifiedResources.map((resource, idx) => (
                <a
                  key={`${skill.id}-res-${idx}`}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 transition-colors duration-200 hover:border-[#7C3AED] hover:bg-[#EDE9FE]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#22D3EE] dark:hover:bg-[#1E293B]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[11px] font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                        {resource.resourceType} · {resource.provider}
                      </p>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0 text-[#64748B] transition-colors group-hover:text-[#7C3AED] dark:text-[#CBD5E1] dark:group-hover:text-[#22D3EE]"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#0F172A] group-hover:text-[#7C3AED] dark:text-[#FFFFFF] dark:group-hover:text-[#22D3EE]">
                      {resource.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      {resource.description}
                    </p>
                  </div>
                  <p className="mt-2.5 text-[11px] font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                    Open free resource
                  </p>
                </a>
              ))}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
