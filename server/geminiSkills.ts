import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import {
  SKILL_CATEGORIES,
  type CandidateBackgroundFacts,
  type CareerImprovementRoadmapStage,
  type EducationLevel,
  type ExperienceLevel,
  type ExtractedSkill,
  type InterviewAssessmentArea,
  type JdBackgroundRequirements,
  type LearningLevel,
  type MatchedSkillComparison,
  type MissingSkillGapDetail,
  type MissingSkillItem,
  type ResourceType,
  type RoadmapSkillItem,
  type RoadmapStageId,
  type SkillCategory,
  type SkillCertainty,
  type StudentSkillGapAnalysis,
} from "../src/types.ts";
import {
  resolveVerifiedResourcesForSkill,
  type CandidateResourceInput,
} from "./learningResources.ts";

const MODEL_FALLBACK_SEQUENCE: ReadonlyArray<{
  model: string;
  thinkingLevel: ThinkingLevel;
}> = [
  { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW },
  { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL },
];

const CATEGORY_SET = new Set<string>(SKILL_CATEGORIES);
const EDUCATION_LEVELS: EducationLevel[] = [
  "none",
  "associate",
  "bachelor",
  "master",
  "phd",
  "unspecified",
];
const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  "intern",
  "entry",
  "mid",
  "senior",
  "unspecified",
];

function normalizeCategory(raw: unknown): SkillCategory {
  if (typeof raw === "string" && CATEGORY_SET.has(raw)) {
    return raw as SkillCategory;
  }
  const lower = typeof raw === "string" ? raw.toLowerCase() : "";
  if (lower.includes("program") || lower.includes("language")) {
    return "Programming Languages";
  }
  if (lower.includes("framework") || lower.includes("librar")) {
    return "Frameworks and Libraries";
  }
  if (lower.includes("database") || lower.includes("sql")) {
    return "Databases";
  }
  if (lower.includes("tool") || lower.includes("platform")) {
    return "Tools and Technologies";
  }
  if (lower.includes("soft") || lower.includes("communication")) {
    return "Soft Skills";
  }
  return "Technical Skills";
}

function normalizeCertainty(raw: unknown): SkillCertainty {
  return raw === "uncertain" ? "uncertain" : "explicit";
}

function normalizeEducationLevel(raw: unknown): EducationLevel {
  if (typeof raw === "string" && EDUCATION_LEVELS.includes(raw as EducationLevel)) {
    return raw as EducationLevel;
  }
  return "unspecified";
}

function normalizeExperienceLevel(raw: unknown): ExperienceLevel {
  if (typeof raw === "string" && EXPERIENCE_LEVELS.includes(raw as ExperienceLevel)) {
    return raw as ExperienceLevel;
  }
  return "unspecified";
}

function sanitizeStringArray(raw: unknown, limit = 5): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, limit);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new GeminiServiceError(
      "Gemini API key is not configured on the server. Please check GEMINI_API_KEY in Settings > Secrets.",
      503
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 22000,
      retryOptions: { attempts: 1 },
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
  }
}

function getErrorStatusAndMessage(err: unknown): {
  status: number;
  message: string;
  name: string;
} {
  if (err instanceof GeminiServiceError) {
    return { status: err.statusCode, message: err.message, name: err.name };
  }
  const anyErr = err as { status?: unknown; message?: unknown; name?: unknown };
  const status = typeof anyErr?.status === "number" ? anyErr.status : 0;
  const message = typeof anyErr?.message === "string" ? anyErr.message : String(err ?? "");
  const name = typeof anyErr?.name === "string" ? anyErr.name : "";
  return { status, message, name };
}

function isTimeoutError(err: unknown): boolean {
  const { status, message, name } = getErrorStatusAndMessage(err);
  const lower = message.toLowerCase();
  return (
    status === 504 ||
    name === "AbortError" ||
    name === "TimeoutError" ||
    message.includes("DEADLINE_EXCEEDED") ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("aborted")
  );
}

function isTransientGeminiError(err: unknown): boolean {
  const { status, message } = getErrorStatusAndMessage(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  if (isTimeoutError(err)) {
    return true;
  }
  return (
    message.includes("UNAVAILABLE") ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.includes("high demand") ||
    message.includes("ECONNRESET") ||
    message.includes("ETIMEDOUT") ||
    message.includes("fetch failed")
  );
}

function mapGeminiSdkError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }
  const { status, message: msg } = getErrorStatusAndMessage(err);

  if (status === 400 && msg.includes("API_KEY_INVALID")) {
    return new GeminiServiceError(
      "The configured Gemini API key appears invalid. Please verify GEMINI_API_KEY in Settings > Secrets.",
      400
    );
  }
  if (status === 403 || msg.includes("PERMISSION_DENIED")) {
    return new GeminiServiceError(
      "Gemini API permission denied. Please check your GEMINI_API_KEY in Settings > Secrets.",
      403
    );
  }
  if (status === 429 || msg.includes("RESOURCE_EXHAUSTED")) {
    return new GeminiServiceError(
      "Gemini API rate limit reached. Please wait a moment and try again.",
      429
    );
  }
  if (status === 404 || msg.includes("NOT_FOUND")) {
    return new GeminiServiceError(
      "The requested Gemini model is unavailable. Please verify model configuration.",
      502
    );
  }
  if (isTimeoutError(err)) {
    return new GeminiServiceError(
      "The AI skill analysis request timed out while waiting for Gemini. Please try again.",
      504
    );
  }
  if (status === 503 || msg.includes("UNAVAILABLE") || msg.includes("high demand")) {
    return new GeminiServiceError(
      "The AI skill analysis service is temporarily experiencing high demand. Please wait a moment and try again.",
      503
    );
  }
  return new GeminiServiceError(
    "Unable to complete AI skill extraction right now. Please try again.",
    status >= 400 && status < 600 ? status : 502
  );
}

async function generateWithFallback(
  ai: GoogleGenAI,
  operationLabel: string,
  buildRequest: (
    model: string,
    thinkingLevel: ThinkingLevel,
    abortSignal: AbortSignal
  ) => Parameters<GoogleGenAI["models"]["generateContent"]>[0]
) {
  const attemptPlan = [
    MODEL_FALLBACK_SEQUENCE[0],
    MODEL_FALLBACK_SEQUENCE[1],
    MODEL_FALLBACK_SEQUENCE[0],
    MODEL_FALLBACK_SEQUENCE[1],
  ];

  let lastError: unknown;
  for (let i = 0; i < attemptPlan.length; i += 1) {
    const { model, thinkingLevel } = attemptPlan[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      const result = await ai.models.generateContent(
        buildRequest(model, thinkingLevel, controller.signal)
      );
      clearTimeout(timer);
      return result;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      const { status, message } = getErrorStatusAndMessage(err);
      console.error(
        `[Gemini:${operationLabel}] Attempt ${i + 1}/${attemptPlan.length} failed (${model}, status=${status || "unknown"}): ${message.slice(0, 220)}`
      );
      if (!isTransientGeminiError(err) || i === attemptPlan.length - 1) {
        throw mapGeminiSdkError(err);
      }
      const delayMs = 350 * (i + 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw mapGeminiSdkError(lastError);
}

function sanitizeExtractedSkillList(rawList: unknown): ExtractedSkill[] {
  if (!Array.isArray(rawList)) {
    return [];
  }
  const seen = new Set<string>();
  const cleaned: ExtractedSkill[] = [];

  for (const entry of rawList) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const evidence = typeof item.evidence === "string" ? item.evidence.trim() : "";
    if (!name) continue;

    const dedupeKey = name.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    cleaned.push({
      name,
      category: normalizeCategory(item.category),
      evidence: evidence || "Mentioned in source text",
      certainty: normalizeCertainty(item.certainty),
    });
  }
  return cleaned;
}

export interface JdExtractionOutput {
  skills: ExtractedSkill[];
  backgroundRequirements: JdBackgroundRequirements;
}

export async function extractJobDescriptionAnalysis(
  sanitizedJd: string
): Promise<JdExtractionOutput> {
  const ai = getGeminiClient();

  const response = await generateWithFallback(
    ai,
    "extractJobDescription",
    (model, thinkingLevel, abortSignal) => ({
      model,
      contents: `Job Description Text:\n"""\n${sanitizedJd.slice(0, 18000)}\n"""`,
      config: {
        abortSignal,
        systemInstruction: [
          "You are a factual hiring requirements extractor.",
          "Task 1: Extract ONLY skills, tools, languages, databases, frameworks, technical competencies, and soft skills explicitly stated or clearly implied in the Job Description. Do NOT invent skills.",
          "Classify every skill into exactly one of these six categories: Programming Languages, Frameworks and Libraries, Databases, Tools and Technologies, Technical Skills, Soft Skills.",
          "Provide a short supporting quote or brief factual explanation from the JD in 'evidence', and set 'certainty' to 'explicit' or 'uncertain'.",
          "Task 2: Extract factual experience and education requirements ONLY if explicitly mentioned in the JD. If the JD does not specify years of experience or a degree requirement, set experienceSpecified/educationSpecified to false.",
          "Do NOT output any match scores or rankings.",
        ].join("\n"),
        thinkingConfig: { thinkingLevel },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            skills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [...SKILL_CATEGORIES],
                  },
                  evidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["name", "category", "evidence", "certainty"],
              },
            },
            backgroundRequirements: {
              type: Type.OBJECT,
              properties: {
                experienceSpecified: { type: Type.BOOLEAN },
                hasMinYears: { type: Type.BOOLEAN },
                minYears: { type: Type.NUMBER },
                experienceLevel: {
                  type: Type.STRING,
                  enum: [...EXPERIENCE_LEVELS],
                },
                experienceSummary: { type: Type.STRING },
                experienceEvidence: { type: Type.STRING },
                educationSpecified: { type: Type.BOOLEAN },
                requiredEducationLevel: {
                  type: Type.STRING,
                  enum: [...EDUCATION_LEVELS],
                },
                preferredFields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                educationSummary: { type: Type.STRING },
                educationEvidence: { type: Type.STRING },
              },
              required: [
                "experienceSpecified",
                "hasMinYears",
                "minYears",
                "experienceLevel",
                "experienceSummary",
                "experienceEvidence",
                "educationSpecified",
                "requiredEducationLevel",
                "preferredFields",
                "educationSummary",
                "educationEvidence",
              ],
            },
          },
          required: ["skills", "backgroundRequirements"],
        },
      },
    })
  );

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new GeminiServiceError("Gemini returned an empty response for the Job Description.", 502);
  }

  let parsed: {
    skills?: unknown;
    backgroundRequirements?: Record<string, unknown>;
  };
  try {
    parsed = JSON.parse(rawText) as {
      skills?: unknown;
      backgroundRequirements?: Record<string, unknown>;
    };
  } catch {
    throw new GeminiServiceError(
      "Unable to parse structured skill JSON from the AI response.",
      502
    );
  }

  const rawBg = parsed.backgroundRequirements ?? {};
  const hasMinYears = Boolean(rawBg.hasMinYears);
  const minYearsNum =
    hasMinYears && typeof rawBg.minYears === "number" && rawBg.minYears > 0
      ? Number(rawBg.minYears.toFixed(1))
      : null;

  const backgroundRequirements: JdBackgroundRequirements = {
    experienceSpecified: Boolean(rawBg.experienceSpecified),
    minYears: minYearsNum,
    experienceLevel: normalizeExperienceLevel(rawBg.experienceLevel),
    experienceSummary:
      typeof rawBg.experienceSummary === "string"
        ? rawBg.experienceSummary.trim()
        : "",
    experienceEvidence:
      typeof rawBg.experienceEvidence === "string"
        ? rawBg.experienceEvidence.trim()
        : "",
    educationSpecified: Boolean(rawBg.educationSpecified),
    requiredEducationLevel: normalizeEducationLevel(rawBg.requiredEducationLevel),
    preferredFields: sanitizeStringArray(rawBg.preferredFields, 4),
    educationSummary:
      typeof rawBg.educationSummary === "string"
        ? rawBg.educationSummary.trim()
        : "",
    educationEvidence:
      typeof rawBg.educationEvidence === "string"
        ? rawBg.educationEvidence.trim()
        : "",
  };

  return {
    skills: sanitizeExtractedSkillList(parsed.skills),
    backgroundRequirements,
  };
}

export interface ResumeExtractionOutput {
  id: string;
  detectedSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
  backgroundFacts: CandidateBackgroundFacts;
  interviewAssessmentAreas?: InterviewAssessmentArea[];
}

export async function extractAndCompareResumeFacts(
  candidateId: string,
  sanitizedResume: string,
  jdSkills: ExtractedSkill[],
  jdBackground: JdBackgroundRequirements,
  options?: { includeInterviewAssessment?: boolean }
): Promise<ResumeExtractionOutput> {
  const ai = getGeminiClient();

  const jdSummaryList = jdSkills.map((s) => ({
    name: s.name,
    category: s.category,
  }));

  const promptContent = [
    "Required Job Description Skills (JSON):",
    JSON.stringify(jdSummaryList),
    "",
    "Job Description Background Requirements (JSON):",
    JSON.stringify({
      experienceSummary: jdBackground.experienceSpecified
        ? jdBackground.experienceSummary
        : "Not specified",
      educationSummary: jdBackground.educationSpecified
        ? jdBackground.educationSummary
        : "Not specified",
    }),
    "",
    "Redacted Resume Text:",
    '"""',
    sanitizedResume.slice(0, 24000),
    '"""',
  ].join("\n");

  const includeInterviewAssessment = Boolean(options?.includeInterviewAssessment);

  const response = await generateWithFallback(
    ai,
    `extractResume:${candidateId}`,
    (model, thinkingLevel, abortSignal) => ({
      model,
      contents: promptContent,
      config: {
        abortSignal,
        systemInstruction: [
          "You are a factual resume evidence extractor. Never invent skills, degrees, or experience.",
          "Never use personal identifiers or sensitive attributes (name, age, gender, photo, religion).",
          "Do NOT compute numerical scores, rankings, or fit percentages.",
          "Task 1: Extract ONLY skills supported by the Redacted Resume Text into the 6 categories (Programming Languages, Frameworks and Libraries, Databases, Tools and Technologies, Technical Skills, Soft Skills), with supporting text in 'evidence' and 'certainty' ('explicit' | 'uncertain').",
          "Task 2: In 'matches', list each Required JD Skill genuinely supported by the resume (including standard equivalents like JS/JavaScript, Postgres/PostgreSQL, React.js/React).",
          "Task 3: In 'backgroundFacts', extract ONLY explicit education and experience facts written in the resume. If duration/degree is absent, set hasYearsDetected/hasExperienceEvidence/hasEducationEvidence to false rather than guessing.",
          "Also provide up to 3 factual 'strengths' relevant to the JD, up to 3 'reviewAreas' needing human verification (e.g. unmentioned JD items), and up to 4 practical 'improvementSuggestions' for tailoring the resume to the JD.",
          includeInterviewAssessment
            ? "Task 4 (Recruiter Assessment): In 'interviewAssessmentAreas', provide up to 4 concise areas for human interview verification tied directly to JD requirements not clearly evidenced in the resume. Do NOT generate learning plans or study roadmaps."
            : "In 'interviewAssessmentAreas', return an empty array [].",
        ].join("\n"),
        thinkingConfig: { thinkingLevel },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [...SKILL_CATEGORIES],
                  },
                  evidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["name", "category", "evidence", "certainty"],
              },
            },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  requiredSkill: { type: Type.STRING },
                  resumeSkill: { type: Type.STRING },
                  resumeEvidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["requiredSkill", "resumeSkill", "resumeEvidence", "certainty"],
              },
            },
            backgroundFacts: {
              type: Type.OBJECT,
              properties: {
                hasYearsDetected: { type: Type.BOOLEAN },
                totalYearsDetected: { type: Type.NUMBER },
                hasExperienceEvidence: { type: Type.BOOLEAN },
                experienceSummary: { type: Type.STRING },
                experienceEvidence: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                highestEducationLevel: {
                  type: Type.STRING,
                  enum: [...EDUCATION_LEVELS],
                },
                hasEducationEvidence: { type: Type.BOOLEAN },
                fieldsDetected: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                educationSummary: { type: Type.STRING },
                educationEvidence: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                reviewAreas: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                improvementSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                "hasYearsDetected",
                "totalYearsDetected",
                "hasExperienceEvidence",
                "experienceSummary",
                "experienceEvidence",
                "highestEducationLevel",
                "hasEducationEvidence",
                "fieldsDetected",
                "educationSummary",
                "educationEvidence",
                "strengths",
                "reviewAreas",
                "improvementSuggestions",
              ],
            },
            interviewAssessmentAreas: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  area: { type: Type.STRING },
                  relatedMissingSkill: { type: Type.STRING },
                  assessmentFocus: { type: Type.STRING },
                },
                required: ["area", "relatedMissingSkill", "assessmentFocus"],
              },
            },
          },
          required: [
            "detectedSkills",
            "matches",
            "backgroundFacts",
            "interviewAssessmentAreas",
          ],
        },
      },
    })
  );

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new GeminiServiceError("Gemini returned an empty response for the resume.", 502);
  }

  let parsed: {
    detectedSkills?: unknown;
    matches?: unknown;
    backgroundFacts?: Record<string, unknown>;
    interviewAssessmentAreas?: unknown;
  };
  try {
    parsed = JSON.parse(rawText) as {
      detectedSkills?: unknown;
      matches?: unknown;
      backgroundFacts?: Record<string, unknown>;
      interviewAssessmentAreas?: unknown;
    };
  } catch {
    throw new GeminiServiceError(
      "Unable to parse structured skill comparison JSON from the AI response.",
      502
    );
  }

  const detectedSkills = sanitizeExtractedSkillList(parsed.detectedSkills);

  const matchByRequiredLower = new Map<
    string,
    { resumeSkill: string; resumeEvidence: string; certainty: SkillCertainty }
  >();

  if (Array.isArray(parsed.matches)) {
    for (const rawMatch of parsed.matches) {
      if (!rawMatch || typeof rawMatch !== "object") continue;
      const m = rawMatch as Record<string, unknown>;
      const reqName = typeof m.requiredSkill === "string" ? m.requiredSkill.trim() : "";
      const resName = typeof m.resumeSkill === "string" ? m.resumeSkill.trim() : "";
      const resEv = typeof m.resumeEvidence === "string" ? m.resumeEvidence.trim() : "";
      if (!reqName || !resName) continue;
      matchByRequiredLower.set(reqName.toLowerCase(), {
        resumeSkill: resName,
        resumeEvidence: resEv || "Mentioned in resume",
        certainty: normalizeCertainty(m.certainty),
      });
    }
  }

  const matchingSkills: MatchedSkillComparison[] = [];
  const notDetectedSkills: MissingSkillItem[] = [];

  for (const jdSkill of jdSkills) {
    const directMatch = matchByRequiredLower.get(jdSkill.name.toLowerCase());
    if (directMatch) {
      matchingSkills.push({
        requiredSkill: jdSkill.name,
        category: jdSkill.category,
        resumeSkill: directMatch.resumeSkill,
        jdEvidence: jdSkill.evidence,
        resumeEvidence: directMatch.resumeEvidence,
        certainty: directMatch.certainty,
      });
    } else {
      notDetectedSkills.push({
        name: jdSkill.name,
        category: jdSkill.category,
        jdEvidence: jdSkill.evidence,
        statusLabel: "Not detected in resume",
      });
    }
  }

  const rawBg = parsed.backgroundFacts ?? {};
  const hasYears = Boolean(rawBg.hasYearsDetected);
  const yearsNum =
    hasYears && typeof rawBg.totalYearsDetected === "number" && rawBg.totalYearsDetected >= 0
      ? Number(rawBg.totalYearsDetected.toFixed(1))
      : null;

  const backgroundFacts: CandidateBackgroundFacts = {
    totalYearsDetected: yearsNum,
    hasExperienceEvidence: Boolean(rawBg.hasExperienceEvidence),
    experienceSummary:
      typeof rawBg.experienceSummary === "string"
        ? rawBg.experienceSummary.trim()
        : "",
    experienceEvidence: sanitizeStringArray(rawBg.experienceEvidence, 4),
    highestEducationLevel: normalizeEducationLevel(rawBg.highestEducationLevel),
    hasEducationEvidence: Boolean(rawBg.hasEducationEvidence),
    fieldsDetected: sanitizeStringArray(rawBg.fieldsDetected, 4),
    educationSummary:
      typeof rawBg.educationSummary === "string" ? rawBg.educationSummary.trim() : "",
    educationEvidence: sanitizeStringArray(rawBg.educationEvidence, 4),
    strengths: sanitizeStringArray(rawBg.strengths, 4),
    reviewAreas: sanitizeStringArray(rawBg.reviewAreas, 4),
    improvementSuggestions: sanitizeStringArray(rawBg.improvementSuggestions, 5),
  };

  let interviewAssessmentAreas: InterviewAssessmentArea[] | undefined;
  if (includeInterviewAssessment) {
    const rawAreas = Array.isArray(parsed.interviewAssessmentAreas)
      ? parsed.interviewAssessmentAreas
      : [];
    const cleanedAreas: InterviewAssessmentArea[] = [];
    for (const entry of rawAreas) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const area = typeof obj.area === "string" ? obj.area.trim() : "";
      const relatedMissingSkill =
        typeof obj.relatedMissingSkill === "string" ? obj.relatedMissingSkill.trim() : "";
      const assessmentFocus =
        typeof obj.assessmentFocus === "string" ? obj.assessmentFocus.trim() : "";
      if (!area || !assessmentFocus) continue;
      cleanedAreas.push({
        area,
        relatedMissingSkill: relatedMissingSkill || "General JD Requirement",
        assessmentFocus,
      });
      if (cleanedAreas.length >= 4) break;
    }

    if (cleanedAreas.length === 0 && notDetectedSkills.length > 0) {
      for (const missing of notDetectedSkills.slice(0, 3)) {
        cleanedAreas.push({
          area: `Verify practical familiarity with ${missing.name}`,
          relatedMissingSkill: missing.name,
          assessmentFocus: `Not detected in the submitted resume text. Ask about hands-on experience or transferable concepts related to "${missing.jdEvidence}".`,
        });
      }
    }

    interviewAssessmentAreas = cleanedAreas;
  }

  return {
    id: candidateId,
    detectedSkills,
    matchingSkills,
    notDetectedSkills,
    backgroundFacts,
    ...(includeInterviewAssessment ? { interviewAssessmentAreas } : {}),
  };
}

export interface StudentJdAndResumeAnalysisOutput {
  jdAnalysis: JdExtractionOutput;
  comparison: ResumeExtractionOutput;
}

/**
 * Single-call factual extraction for Student Mode that extracts JD requirements,
 * resume skills, direct matches/gaps, and background facts together to avoid
 * multi-hop sequential latency.
 */
export async function analyzeStudentJdAndResume(
  sanitizedJd: string,
  sanitizedResume: string
): Promise<StudentJdAndResumeAnalysisOutput> {
  const ai = getGeminiClient();

  const promptContent = [
    "Job Description Text:",
    '"""',
    sanitizedJd.slice(0, 16000),
    '"""',
    "",
    "Redacted Student Resume Text:",
    '"""',
    sanitizedResume.slice(0, 20000),
    '"""',
  ].join("\n");

  const response = await generateWithFallback(
    ai,
    "analyzeStudentJdAndResume",
    (model, thinkingLevel, abortSignal) => ({
      model,
      contents: promptContent,
      config: {
        abortSignal,
        systemInstruction: [
          "You are a factual hiring requirements and resume evidence extractor. Never invent skills, degrees, or experience.",
          "Never use personal identifiers or sensitive attributes (name, age, gender, photo, religion).",
          "Do NOT compute numerical scores, rankings, or fit percentages.",
          "Task 1 (jdSkills & jdBackgroundRequirements): Extract ONLY skills and explicit experience/education requirements stated or clearly implied in the Job Description. If the JD omits years of experience or a degree requirement, set experienceSpecified/educationSpecified to false.",
          "Task 2 (resumeDetectedSkills): Extract ONLY skills supported by the Redacted Student Resume Text into the 6 categories (Programming Languages, Frameworks and Libraries, Databases, Tools and Technologies, Technical Skills, Soft Skills), with supporting quote/fact in 'evidence' and 'certainty' ('explicit' | 'uncertain').",
          "Task 3 (matches): For each skill in jdSkills that is genuinely supported by the resume (including standard equivalents like JS/JavaScript, Postgres/PostgreSQL, React.js/React), output a match entry where 'requiredSkill' matches the exact name in jdSkills.",
          "Task 4 (resumeBackgroundFacts): Extract ONLY explicit education and experience facts written in the resume. Set hasYearsDetected/hasExperienceEvidence/hasEducationEvidence to false if absent. Provide up to 3 factual 'strengths', up to 3 'reviewAreas', and up to 4 practical 'improvementSuggestions'.",
        ].join("\n"),
        thinkingConfig: { thinkingLevel },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            jdSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [...SKILL_CATEGORIES],
                  },
                  evidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["name", "category", "evidence", "certainty"],
              },
            },
            jdBackgroundRequirements: {
              type: Type.OBJECT,
              properties: {
                experienceSpecified: { type: Type.BOOLEAN },
                hasMinYears: { type: Type.BOOLEAN },
                minYears: { type: Type.NUMBER },
                experienceLevel: {
                  type: Type.STRING,
                  enum: [...EXPERIENCE_LEVELS],
                },
                experienceSummary: { type: Type.STRING },
                experienceEvidence: { type: Type.STRING },
                educationSpecified: { type: Type.BOOLEAN },
                requiredEducationLevel: {
                  type: Type.STRING,
                  enum: [...EDUCATION_LEVELS],
                },
                preferredFields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                educationSummary: { type: Type.STRING },
                educationEvidence: { type: Type.STRING },
              },
              required: [
                "experienceSpecified",
                "hasMinYears",
                "minYears",
                "experienceLevel",
                "experienceSummary",
                "experienceEvidence",
                "educationSpecified",
                "requiredEducationLevel",
                "preferredFields",
                "educationSummary",
                "educationEvidence",
              ],
            },
            resumeDetectedSkills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [...SKILL_CATEGORIES],
                  },
                  evidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["name", "category", "evidence", "certainty"],
              },
            },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  requiredSkill: { type: Type.STRING },
                  resumeSkill: { type: Type.STRING },
                  resumeEvidence: { type: Type.STRING },
                  certainty: {
                    type: Type.STRING,
                    enum: ["explicit", "uncertain"],
                  },
                },
                required: ["requiredSkill", "resumeSkill", "resumeEvidence", "certainty"],
              },
            },
            resumeBackgroundFacts: {
              type: Type.OBJECT,
              properties: {
                hasYearsDetected: { type: Type.BOOLEAN },
                totalYearsDetected: { type: Type.NUMBER },
                hasExperienceEvidence: { type: Type.BOOLEAN },
                experienceSummary: { type: Type.STRING },
                experienceEvidence: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                highestEducationLevel: {
                  type: Type.STRING,
                  enum: [...EDUCATION_LEVELS],
                },
                hasEducationEvidence: { type: Type.BOOLEAN },
                fieldsDetected: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                educationSummary: { type: Type.STRING },
                educationEvidence: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                reviewAreas: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                improvementSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                "hasYearsDetected",
                "totalYearsDetected",
                "hasExperienceEvidence",
                "experienceSummary",
                "experienceEvidence",
                "highestEducationLevel",
                "hasEducationEvidence",
                "fieldsDetected",
                "educationSummary",
                "educationEvidence",
                "strengths",
                "reviewAreas",
                "improvementSuggestions",
              ],
            },
          },
          required: [
            "jdSkills",
            "jdBackgroundRequirements",
            "resumeDetectedSkills",
            "matches",
            "resumeBackgroundFacts",
          ],
        },
      },
    })
  );

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new GeminiServiceError(
      "Gemini returned an empty response while analyzing your skills.",
      502
    );
  }

  let parsed: {
    jdSkills?: unknown;
    jdBackgroundRequirements?: Record<string, unknown>;
    resumeDetectedSkills?: unknown;
    matches?: unknown;
    resumeBackgroundFacts?: Record<string, unknown>;
  };
  try {
    parsed = JSON.parse(rawText) as {
      jdSkills?: unknown;
      jdBackgroundRequirements?: Record<string, unknown>;
      resumeDetectedSkills?: unknown;
      matches?: unknown;
      resumeBackgroundFacts?: Record<string, unknown>;
    };
  } catch {
    throw new GeminiServiceError(
      "Unable to parse structured skill JSON from the AI response.",
      502
    );
  }

  const jdSkills = sanitizeExtractedSkillList(parsed.jdSkills);
  const rawJdBg = parsed.jdBackgroundRequirements ?? {};
  const hasMinYears = Boolean(rawJdBg.hasMinYears);
  const minYearsNum =
    hasMinYears && typeof rawJdBg.minYears === "number" && rawJdBg.minYears > 0
      ? Number(rawJdBg.minYears.toFixed(1))
      : null;

  const jdBackground: JdBackgroundRequirements = {
    experienceSpecified: Boolean(rawJdBg.experienceSpecified),
    minYears: minYearsNum,
    experienceLevel: normalizeExperienceLevel(rawJdBg.experienceLevel),
    experienceSummary:
      typeof rawJdBg.experienceSummary === "string"
        ? rawJdBg.experienceSummary.trim()
        : "",
    experienceEvidence:
      typeof rawJdBg.experienceEvidence === "string"
        ? rawJdBg.experienceEvidence.trim()
        : "",
    educationSpecified: Boolean(rawJdBg.educationSpecified),
    requiredEducationLevel: normalizeEducationLevel(rawJdBg.requiredEducationLevel),
    preferredFields: sanitizeStringArray(rawJdBg.preferredFields, 4),
    educationSummary:
      typeof rawJdBg.educationSummary === "string"
        ? rawJdBg.educationSummary.trim()
        : "",
    educationEvidence:
      typeof rawJdBg.educationEvidence === "string"
        ? rawJdBg.educationEvidence.trim()
        : "",
  };

  const detectedSkills = sanitizeExtractedSkillList(parsed.resumeDetectedSkills);
  const matchByRequiredLower = new Map<
    string,
    { resumeSkill: string; resumeEvidence: string; certainty: SkillCertainty }
  >();

  if (Array.isArray(parsed.matches)) {
    for (const rawMatch of parsed.matches) {
      if (!rawMatch || typeof rawMatch !== "object") continue;
      const m = rawMatch as Record<string, unknown>;
      const reqName = typeof m.requiredSkill === "string" ? m.requiredSkill.trim() : "";
      const resName = typeof m.resumeSkill === "string" ? m.resumeSkill.trim() : "";
      const resEv = typeof m.resumeEvidence === "string" ? m.resumeEvidence.trim() : "";
      if (!reqName || !resName) continue;
      matchByRequiredLower.set(reqName.toLowerCase(), {
        resumeSkill: resName,
        resumeEvidence: resEv || "Mentioned in resume",
        certainty: normalizeCertainty(m.certainty),
      });
    }
  }

  const matchingSkills: MatchedSkillComparison[] = [];
  const notDetectedSkills: MissingSkillItem[] = [];

  for (const jdSkill of jdSkills) {
    const directMatch = matchByRequiredLower.get(jdSkill.name.toLowerCase());
    if (directMatch) {
      matchingSkills.push({
        requiredSkill: jdSkill.name,
        category: jdSkill.category,
        resumeSkill: directMatch.resumeSkill,
        jdEvidence: jdSkill.evidence,
        resumeEvidence: directMatch.resumeEvidence,
        certainty: directMatch.certainty,
      });
    } else {
      notDetectedSkills.push({
        name: jdSkill.name,
        category: jdSkill.category,
        jdEvidence: jdSkill.evidence,
        statusLabel: "Not detected in resume",
      });
    }
  }

  const rawResBg = parsed.resumeBackgroundFacts ?? {};
  const hasYears = Boolean(rawResBg.hasYearsDetected);
  const yearsNum =
    hasYears && typeof rawResBg.totalYearsDetected === "number" && rawResBg.totalYearsDetected >= 0
      ? Number(rawResBg.totalYearsDetected.toFixed(1))
      : null;

  const backgroundFacts: CandidateBackgroundFacts = {
    totalYearsDetected: yearsNum,
    hasExperienceEvidence: Boolean(rawResBg.hasExperienceEvidence),
    experienceSummary:
      typeof rawResBg.experienceSummary === "string"
        ? rawResBg.experienceSummary.trim()
        : "",
    experienceEvidence: sanitizeStringArray(rawResBg.experienceEvidence, 4),
    highestEducationLevel: normalizeEducationLevel(rawResBg.highestEducationLevel),
    hasEducationEvidence: Boolean(rawResBg.hasEducationEvidence),
    fieldsDetected: sanitizeStringArray(rawResBg.fieldsDetected, 4),
    educationSummary:
      typeof rawResBg.educationSummary === "string" ? rawResBg.educationSummary.trim() : "",
    educationEvidence: sanitizeStringArray(rawResBg.educationEvidence, 4),
    strengths: sanitizeStringArray(rawResBg.strengths, 4),
    reviewAreas: sanitizeStringArray(rawResBg.reviewAreas, 4),
    improvementSuggestions: sanitizeStringArray(rawResBg.improvementSuggestions, 5),
  };

  return {
    jdAnalysis: {
      skills: jdSkills,
      backgroundRequirements: jdBackground,
    },
    comparison: {
      id: "student-resume",
      detectedSkills,
      matchingSkills,
      notDetectedSkills,
      backgroundFacts,
    },
  };
}

const ROADMAP_STAGES: RoadmapStageId[] = [
  "start-learning",
  "build-practical-skills",
  "prepare-for-target-role",
];

const LEARNING_LEVELS: LearningLevel[] = ["Beginner", "Intermediate", "Advanced"];

const RESOURCE_TYPES: ResourceType[] = [
  "Official Documentation",
  "Free Tutorial",
  "Beginner-Friendly Website",
];

function stripUrlsFromText(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\bwww\.\S+/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeStageId(raw: unknown, fallbackIndex: number): RoadmapStageId {
  if (typeof raw === "string" && ROADMAP_STAGES.includes(raw as RoadmapStageId)) {
    return raw as RoadmapStageId;
  }
  if (fallbackIndex === 0) return "start-learning";
  if (fallbackIndex === 1) return "build-practical-skills";
  return "prepare-for-target-role";
}

function normalizeLearningLevel(raw: unknown): LearningLevel {
  if (typeof raw === "string" && LEARNING_LEVELS.includes(raw as LearningLevel)) {
    return raw as LearningLevel;
  }
  return "Beginner";
}

function normalizeResourceType(raw: unknown): ResourceType {
  if (typeof raw === "string" && RESOURCE_TYPES.includes(raw as ResourceType)) {
    return raw as ResourceType;
  }
  return "Official Documentation";
}

function slugifyId(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

const STAGE_DEFINITIONS: Array<{
  id: RoadmapStageId;
  stageNumber: 1 | 2 | 3;
  title: "Start Learning" | "Build Practical Skills" | "Prepare for the Target Role";
  description: string;
}> = [
  {
    id: "start-learning",
    stageNumber: 1,
    title: "Start Learning",
    description:
      "Build core conceptual understanding and foundational syntax for missing job requirements.",
  },
  {
    id: "build-practical-skills",
    stageNumber: 2,
    title: "Build Practical Skills",
    description:
      "Apply tools, workflows, and engineering practices through focused hands-on mini-projects.",
  },
  {
    id: "prepare-for-target-role",
    stageNumber: 3,
    title: "Prepare for the Target Role",
    description:
      "Integrate advanced or role-specific capabilities into portfolio evidence and interview readiness.",
  },
];

export async function generateStudentSkillGapAndRoadmap(params: {
  sanitizedJd: string;
  resumeSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
  jdBackground: JdBackgroundRequirements;
}): Promise<StudentSkillGapAnalysis> {
  const { sanitizedJd, resumeSkills, matchingSkills, notDetectedSkills, jdBackground } =
    params;

  const reliabilityNote =
    "This skill gap analysis and career roadmap are generated strictly from your resume text and the target Job Description. Completing suggested tutorials or projects helps build capability and portfolio evidence, but does not guarantee job placement or interviews.";

  if (notDetectedSkills.length === 0) {
    return {
      missingSkillDetails: [],
      roadmap: {
        summary:
          matchingSkills.length > 0
            ? `All ${matchingSkills.length} extracted Job Description skills had supporting evidence in your resume. Focus on articulating project impact and verifying depth for technical interviews.`
            : "No specific skill gaps were identified between your resume and the extracted Job Description requirements.",
        reliabilityNote,
        stages: STAGE_DEFINITIONS.map((stage) => ({
          ...stage,
          skills: [],
        })),
      },
    };
  }

  const targetMissingSkills = notDetectedSkills.slice(0, 10);
  const ai = getGeminiClient();

  const promptContent = [
    "Target Job Description (excerpt):",
    '"""',
    sanitizedJd.slice(0, 8000),
    '"""',
    "",
    "JD Background Summary:",
    JSON.stringify({
      experience: jdBackground.experienceSpecified
        ? jdBackground.experienceSummary
        : "Not specified",
      education: jdBackground.educationSpecified
        ? jdBackground.educationSummary
        : "Not specified",
    }),
    "",
    "Skills Already Detected in Student Resume:",
    JSON.stringify(resumeSkills.map((s) => ({ name: s.name, category: s.category }))),
    "",
    "Skills Not Detected in Student Resume (MUST address ONLY these exact skills):",
    JSON.stringify(
      targetMissingSkills.map((m) => ({
        name: m.name,
        category: m.category,
        jdContext: m.jdEvidence,
      }))
    ),
  ].join("\n");

  const response = await generateWithFallback(
    ai,
    "generateStudentRoadmap",
    (model, thinkingLevel, abortSignal) => ({
      model,
      contents: promptContent,
      config: {
        abortSignal,
        systemInstruction: [
          "You are an honest, practical career advisor and curriculum planner for students.",
          "Base ALL recommendations strictly on the student's detected resume skills and the Target Job Description.",
          "NEVER invent existing abilities, certifications, degrees, or work experience for the student.",
          "NEVER claim that completing any course or roadmap guarantees employment.",
          "NEVER invent, guess, or fabricate URLs or placeholder links. For 'resources', provide official documentation or free tutorial URLs ONLY when you are certain of the exact canonical https:// URL (e.g. docs.python.org, developer.mozilla.org, react.dev, w3schools.com, git-scm.com); otherwise leave 'url' as an empty string \"\".",
          "Distinguish clearly between skills not detected in resume text (which the student may already know but omitted) vs genuine skill gaps to learn.",
          "Task 1 (missingSkillDetails): For EVERY skill in 'Skills Not Detected in Student Resume', explain concisely in 'whyItMatters' why that skill matters for this specific target role.",
          "Task 2 (roadmapItems): Create one structured roadmap entry for EVERY skill in 'Skills Not Detected in Student Resume'. Assign each to one of the 3 stages: 'start-learning' (foundations/core concepts), 'build-practical-skills' (applied tools/implementation), or 'prepare-for-target-role' (system integration, production readiness, role alignment). Distribute meaningfully across stages when multiple skills exist.",
          "Set 'learningLevel' to 'Beginner', 'Intermediate', or 'Advanced' calibrated honestly against the student's detected resume skills and JD expectations.",
          "For each roadmap item provide: 3-5 important 'topicsToCover', 1 concrete 'practicalProjectIdea' (title + description), 3-4 actionable 'checklistSteps', and 1-3 free 'resources' (Official Documentation, Free Tutorial, or Beginner-Friendly Website).",
        ].join("\n"),
        thinkingConfig: { thinkingLevel },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            roadmapSummary: { type: Type.STRING },
            missingSkillDetails: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skillName: { type: Type.STRING },
                  whyItMatters: { type: Type.STRING },
                  distinctionNote: { type: Type.STRING },
                },
                required: ["skillName", "whyItMatters", "distinctionNote"],
              },
            },
            roadmapItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skillName: { type: Type.STRING },
                  stage: {
                    type: Type.STRING,
                    enum: [...ROADMAP_STAGES],
                  },
                  learningLevel: {
                    type: Type.STRING,
                    enum: [...LEARNING_LEVELS],
                  },
                  whyLearn: { type: Type.STRING },
                  topicsToCover: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  practicalProjectIdea: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: ["title", "description"],
                  },
                  checklistSteps: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  resources: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        resourceType: {
                          type: Type.STRING,
                          enum: [...RESOURCE_TYPES],
                        },
                        provider: { type: Type.STRING },
                        description: { type: Type.STRING },
                        url: { type: Type.STRING },
                      },
                      required: ["title", "resourceType", "provider", "description", "url"],
                    },
                  },
                },
                required: [
                  "skillName",
                  "stage",
                  "learningLevel",
                  "whyLearn",
                  "topicsToCover",
                  "practicalProjectIdea",
                  "checklistSteps",
                  "resources",
                ],
              },
            },
          },
          required: ["roadmapSummary", "missingSkillDetails", "roadmapItems"],
        },
      },
    })
  );

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    throw new GeminiServiceError(
      "Gemini returned an empty response while generating the skill gap roadmap.",
      502
    );
  }

  let parsed: {
    roadmapSummary?: unknown;
    missingSkillDetails?: unknown;
    roadmapItems?: unknown;
  };
  try {
    parsed = JSON.parse(rawText) as {
      roadmapSummary?: unknown;
      missingSkillDetails?: unknown;
      roadmapItems?: unknown;
    };
  } catch {
    throw new GeminiServiceError(
      "Unable to parse structured roadmap JSON from the AI response.",
      502
    );
  }

  // Reconcile missingSkillDetails strictly against targetMissingSkills
  const detailByLower = new Map<
    string,
    { whyItMatters: string; distinctionNote: string }
  >();
  if (Array.isArray(parsed.missingSkillDetails)) {
    for (const entry of parsed.missingSkillDetails) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const name = typeof obj.skillName === "string" ? obj.skillName.trim() : "";
      const whyItMatters =
        typeof obj.whyItMatters === "string"
          ? stripUrlsFromText(obj.whyItMatters)
          : "";
      const distinctionNote =
        typeof obj.distinctionNote === "string"
          ? stripUrlsFromText(obj.distinctionNote)
          : "";
      if (name && whyItMatters) {
        detailByLower.set(name.toLowerCase(), {
          whyItMatters,
          distinctionNote:
            distinctionNote ||
            "Not detected in your resume text. If you already use this skill, add explicit project evidence; otherwise follow the learning plan below.",
        });
      }
    }
  }

  const missingSkillDetails: MissingSkillGapDetail[] = targetMissingSkills.map((missing) => {
    const matchedDetail = detailByLower.get(missing.name.toLowerCase());
    return {
      skillName: missing.name,
      category: missing.category,
      statusLabel: "Not detected in resume",
      whyItMatters:
        matchedDetail?.whyItMatters ||
        `Listed in the target Job Description (${missing.jdEvidence}) as a capability expected for day-to-day role responsibilities.`,
      distinctionNote:
        matchedDetail?.distinctionNote ||
        "Not detected in your resume text — verify whether you already know this skill and simply need to document it, or treat it as a learning goal.",
    };
  });

  // Reconcile roadmapItems strictly against targetMissingSkills
  const roadmapByLower = new Map<string, Record<string, unknown>>();
  if (Array.isArray(parsed.roadmapItems)) {
    for (const rawItem of parsed.roadmapItems) {
      if (!rawItem || typeof rawItem !== "object") continue;
      const obj = rawItem as Record<string, unknown>;
      const skillName = typeof obj.skillName === "string" ? obj.skillName.trim() : "";
      if (skillName) {
        roadmapByLower.set(skillName.toLowerCase(), obj);
      }
    }
  }

  const stageBuckets = new Map<RoadmapStageId, RoadmapSkillItem[]>();
  for (const def of STAGE_DEFINITIONS) {
    stageBuckets.set(def.id, []);
  }

  const resolvedItems = await Promise.all(
    targetMissingSkills.map(async (missing, index): Promise<RoadmapSkillItem> => {
      const rawItem = roadmapByLower.get(missing.name.toLowerCase());
      const skillSlug = slugifyId(missing.name) || `skill-${index + 1}`;
      const stage = normalizeStageId(rawItem?.stage, index % 3);
      const learningLevel = normalizeLearningLevel(rawItem?.learningLevel);
      const whyLearn =
        typeof rawItem?.whyLearn === "string" && rawItem.whyLearn.trim()
          ? stripUrlsFromText(rawItem.whyLearn)
          : `Required in the target Job Description (${missing.jdEvidence}) and currently not evidenced in your resume.`;

      const rawTopics = sanitizeStringArray(rawItem?.topicsToCover, 5).map(
        stripUrlsFromText
      );
      const topicsToCover =
        rawTopics.length > 0
          ? rawTopics
          : [
              `Core fundamentals and terminology of ${missing.name}`,
              `Common workflows and best practices for ${missing.name}`,
              `Applying ${missing.name} in a real project aligned with the role`,
            ];

      const rawProject =
        rawItem?.practicalProjectIdea && typeof rawItem.practicalProjectIdea === "object"
          ? (rawItem.practicalProjectIdea as Record<string, unknown>)
          : {};
      const projectTitle =
        typeof rawProject.title === "string" && rawProject.title.trim()
          ? stripUrlsFromText(rawProject.title)
          : `Mini-Project: Apply ${missing.name} in a Role-Relevant Build`;
      const projectDesc =
        typeof rawProject.description === "string" && rawProject.description.trim()
          ? stripUrlsFromText(rawProject.description)
          : `Build a small, documented example demonstrating ${missing.name} and add clear measurable outcomes to your portfolio.`;

      const rawChecklist = sanitizeStringArray(rawItem?.checklistSteps, 4).map(
        stripUrlsFromText
      );
      const checklistSteps =
        rawChecklist.length > 0
          ? rawChecklist
          : [
              `Read the official beginner guide or overview for ${missing.name}`,
              `Complete a hands-on tutorial covering core concepts`,
              `Build and document the suggested practice project`,
              `Update your resume with verified evidence once proficient`,
            ];

      const rawResources = Array.isArray(rawItem?.resources) ? rawItem.resources : [];
      const aiCandidateResources: CandidateResourceInput[] = [];
      for (const r of rawResources) {
        if (!r || typeof r !== "object") continue;
        const resObj = r as Record<string, unknown>;
        const title =
          typeof resObj.title === "string" ? stripUrlsFromText(resObj.title) : "";
        const provider =
          typeof resObj.provider === "string" ? stripUrlsFromText(resObj.provider) : "";
        const description =
          typeof resObj.description === "string"
            ? stripUrlsFromText(resObj.description)
            : "";
        const url = typeof resObj.url === "string" ? resObj.url.trim() : "";
        if (!title || !provider) continue;
        aiCandidateResources.push({
          title,
          resourceType: normalizeResourceType(resObj.resourceType),
          provider,
          description:
            description || `Free structured learning material focused on ${missing.name}.`,
          url,
        });
      }

      // Live HTTP-verified resources strictly matched to this skill (returns [] if none verified)
      const verifiedResources = await resolveVerifiedResourcesForSkill(
        missing.name,
        aiCandidateResources
      );

      return {
        id: `rm-${skillSlug}-${index}`,
        skillName: missing.name,
        category: missing.category,
        stage,
        learningLevel,
        whyLearn,
        topicsToCover,
        practicalProjectIdea: {
          title: projectTitle,
          description: projectDesc,
        },
        checklist: checklistSteps.map((label, taskIdx) => ({
          id: `rm-${skillSlug}-${index}-task-${taskIdx}`,
          label,
        })),
        resources: verifiedResources,
      };
    })
  );

  for (const item of resolvedItems) {
    stageBuckets.get(item.stage)!.push(item);
  }

  const summary =
    typeof parsed.roadmapSummary === "string" && parsed.roadmapSummary.trim()
      ? stripUrlsFromText(parsed.roadmapSummary)
      : `Organised across three progressive stages targeting ${targetMissingSkills.length} Job Description ${
          targetMissingSkills.length === 1 ? "skill" : "skills"
        } not detected in your resume.`;

  return {
    missingSkillDetails,
    roadmap: {
      summary,
      reliabilityNote,
      stages: STAGE_DEFINITIONS.map((def) => ({
        id: def.id,
        stageNumber: def.stageNumber,
        title: def.title,
        description: def.description,
        skills: stageBuckets.get(def.id) ?? [],
      })),
    },
  };
}

