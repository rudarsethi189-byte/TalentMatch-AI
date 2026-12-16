import type { AuthenticatedUser } from "./auth.ts";
import {
  FileStorageError,
  batchDeleteProtectedPdfs,
  deleteProtectedPdf,
  readProtectedPdf,
  sanitizeDownloadFilename,
  saveProtectedPdf,
} from "./fileStorage.ts";
import {
  GeminiServiceError,
  analyzeStudentJdAndResume,
  extractAndCompareResumeFacts,
  extractJobDescriptionAnalysis,
  generateStudentSkillGapAndRoadmap,
} from "./geminiSkills.ts";
import {
  buildMatchScoreBreakdown,
  computeTfIdfBatchSimilarity,
} from "./scoringEngine.ts";
import { redactPersonalInfo } from "../src/utils/piiSanitizer.ts";

import type { ApiBinaryResponse, ApiJsonResponse } from "./publicHandlers.ts";

export {
  handleContact,
  handleDemoRecruiterActivities,
  handleDemoStudentGuides,
  handleHealth,
  type ApiBinaryResponse,
  type ApiJsonResponse,
} from "./publicHandlers.ts";

export async function handleFileUpload(params: {
  authUser: AuthenticatedUser;
  requestedScope?: string;
  pdfBuffer: Buffer | null;
}): Promise<ApiJsonResponse> {
  try {
    const requestedScope = params.requestedScope?.trim();
    if (
      requestedScope &&
      requestedScope !== "student" &&
      requestedScope !== "recruiter"
    ) {
      return { status: 400, body: { error: "Invalid workspace scope." } };
    }
    if (requestedScope && requestedScope !== params.authUser.role) {
      return {
        status: 403,
        body: { error: "Workspace scope does not match your account role." },
      };
    }

    if (!Buffer.isBuffer(params.pdfBuffer) || params.pdfBuffer.length === 0) {
      return {
        status: 400,
        body: { error: "Please upload a valid PDF file with Content-Type application/pdf." },
      };
    }

    const stored = await saveProtectedPdf(params.authUser.uid, params.pdfBuffer);
    return { status: 201, body: stored };
  } catch (err) {
    if (err instanceof FileStorageError) {
      return { status: err.statusCode, body: { error: err.message } };
    }
    console.error("[/api/files/upload] Unexpected error:", err);
    return {
      status: 500,
      body: { error: "Unable to save the uploaded PDF resume right now." },
    };
  }
}

export async function handleFileBatchDelete(params: {
  authUser: AuthenticatedUser;
  rawBody: unknown;
}): Promise<ApiJsonResponse> {
  try {
    const body = (params.rawBody ?? {}) as { fileIds?: unknown };
    const fileIds = Array.isArray(body?.fileIds)
      ? body.fileIds
          .filter((item): item is string => typeof item === "string")
          .slice(0, 200)
      : [];
    const result = await batchDeleteProtectedPdfs(params.authUser.uid, fileIds);
    return { status: 200, body: { ok: true, ...result } };
  } catch (err) {
    if (err instanceof FileStorageError) {
      return { status: err.statusCode, body: { error: err.message } };
    }
    console.error("[/api/files/batch-delete] Unexpected error:", err);
    return {
      status: 500,
      body: { error: "Unable to delete stored PDF files." },
    };
  }
}

export async function handleFileDownload(params: {
  authUser: AuthenticatedUser;
  fileId: string;
  rawFilename?: string;
}): Promise<ApiBinaryResponse> {
  try {
    const safeFilename = sanitizeDownloadFilename(params.rawFilename);
    const pdfBuffer = await readProtectedPdf(params.authUser.uid, params.fileId);

    return {
      status: 200,
      buffer: pdfBuffer,
      headers: {
        "Content-Type": "application/pdf",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
      },
    };
  } catch (err) {
    if (err instanceof FileStorageError) {
      return { status: err.statusCode, errorBody: { error: err.message } };
    }
    console.error("[/api/files/:fileId GET] Unexpected error:", err);
    return {
      status: 500,
      errorBody: { error: "Unable to retrieve the requested PDF." },
    };
  }
}

export async function handleFileDelete(params: {
  authUser: AuthenticatedUser;
  fileId: string;
}): Promise<ApiJsonResponse> {
  try {
    const deleted = await deleteProtectedPdf(params.authUser.uid, params.fileId);
    return { status: 200, body: { ok: true, deleted } };
  } catch (err) {
    if (err instanceof FileStorageError) {
      return { status: err.statusCode, body: { error: err.message } };
    }
    console.error("[/api/files/:fileId DELETE] Unexpected error:", err);
    return {
      status: 500,
      body: { error: "Unable to delete the requested PDF." },
    };
  }
}

export async function handleRecruiterSkills(rawBody: unknown): Promise<ApiJsonResponse> {
  try {
    const body = (rawBody ?? {}) as {
      jobDescription?: string;
      candidates?: Array<{ id?: string; text?: string }>;
    };

    const rawJd = typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";
    if (!rawJd) {
      return {
        status: 400,
        body: { error: "Please enter a Job Description before extracting skills." },
      };
    }

    const rawCandidates = Array.isArray(body?.candidates) ? body.candidates : [];
    if (rawCandidates.length === 0) {
      return {
        status: 400,
        body: { error: "Please provide at least one extracted resume." },
      };
    }
    if (rawCandidates.length > 25) {
      return {
        status: 400,
        body: { error: "Please extract skills for up to 25 resumes at a time." },
      };
    }

    const sanitizedJd = redactPersonalInfo(rawJd, false);
    let totalRedacted = sanitizedJd.redactedCount;

    const sanitizedCandidatePairs = rawCandidates.map((cand, idx) => {
      const candidateId =
        typeof cand?.id === "string" && cand.id.trim()
          ? cand.id.trim()
          : `candidate-${idx + 1}`;
      const rawText = typeof cand?.text === "string" ? cand.text.trim() : "";
      const sanitized = redactPersonalInfo(rawText, true);
      totalRedacted += sanitized.redactedCount;
      return {
        id: candidateId,
        sanitizedText: sanitized.sanitizedText,
        hasText: rawText.length > 0,
      };
    });

    const similarityResults = computeTfIdfBatchSimilarity(
      sanitizedJd.sanitizedText,
      sanitizedCandidatePairs.map((c) => c.sanitizedText)
    );

    const jdAnalysis = await extractJobDescriptionAnalysis(sanitizedJd.sanitizedText);

    const results = [];
    for (let i = 0; i < sanitizedCandidatePairs.length; i += 3) {
      const batch = sanitizedCandidatePairs.slice(i, i + 3);
      const batchResults = await Promise.all(
        batch.map(async (cand, offset) => {
          const simResult = similarityResults[i + offset];
          if (!cand.hasText) {
            return {
              id: cand.id,
              detectedSkills: [],
              matchingSkills: [],
              notDetectedSkills: [],
              error: "Resume text is empty.",
            };
          }

          try {
            const extracted = await extractAndCompareResumeFacts(
              cand.id,
              cand.sanitizedText,
              jdAnalysis.skills,
              jdAnalysis.backgroundRequirements,
              { includeInterviewAssessment: true }
            );

            const scoreBreakdown = buildMatchScoreBreakdown({
              jdSkills: jdAnalysis.skills,
              matchingSkills: extracted.matchingSkills,
              similarity: simResult,
              jdBackground: jdAnalysis.backgroundRequirements,
              candidateBackground: extracted.backgroundFacts,
            });

            return {
              ...extracted,
              scoreBreakdown,
            };
          } catch (err) {
            const message =
              err instanceof GeminiServiceError
                ? err.message
                : "Failed to extract skills for this resume.";
            return {
              id: cand.id,
              detectedSkills: [],
              matchingSkills: [],
              notDetectedSkills: [],
              error: message,
            };
          }
        })
      );
      results.push(...batchResults);
    }

    return {
      status: 200,
      body: {
        jobDescriptionSkills: jdAnalysis.skills,
        jdBackgroundRequirements: jdAnalysis.backgroundRequirements,
        candidates: results,
        redactedSummary: {
          redactedCount: totalRedacted,
        },
      },
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      console.error(
        `[/api/skills/recruiter] GeminiServiceError (${err.statusCode}): ${err.message}`
      );
      return { status: err.statusCode, body: { error: err.message } };
    }
    console.error("[/api/skills/recruiter] Unexpected error:", err);
    return {
      status: 500,
      body: { error: "Unable to complete skill extraction right now. Please try again." },
    };
  }
}

export async function handleStudentSkills(rawBody: unknown): Promise<ApiJsonResponse> {
  try {
    const body = (rawBody ?? {}) as {
      jobDescription?: string;
      resumeText?: string;
    };

    const rawJd = typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";
    const rawResume = typeof body?.resumeText === "string" ? body.resumeText.trim() : "";

    if (!rawJd) {
      return { status: 400, body: { error: "Please paste a target Job Description first." } };
    }
    if (!rawResume) {
      return {
        status: 400,
        body: { error: "Please upload and extract a resume PDF first." },
      };
    }

    const sanitizedJd = redactPersonalInfo(rawJd, false);
    const sanitizedResume = redactPersonalInfo(rawResume, true);

    const [similarity] = computeTfIdfBatchSimilarity(sanitizedJd.sanitizedText, [
      sanitizedResume.sanitizedText,
    ]);

    const { jdAnalysis, comparison } = await analyzeStudentJdAndResume(
      sanitizedJd.sanitizedText,
      sanitizedResume.sanitizedText
    );

    const scoreBreakdown = buildMatchScoreBreakdown({
      jdSkills: jdAnalysis.skills,
      matchingSkills: comparison.matchingSkills,
      similarity,
      jdBackground: jdAnalysis.backgroundRequirements,
      candidateBackground: comparison.backgroundFacts,
    });

    const skillGapAnalysis = await generateStudentSkillGapAndRoadmap({
      sanitizedJd: sanitizedJd.sanitizedText,
      resumeSkills: comparison.detectedSkills,
      matchingSkills: comparison.matchingSkills,
      notDetectedSkills: comparison.notDetectedSkills,
      jdBackground: jdAnalysis.backgroundRequirements,
    });

    return {
      status: 200,
      body: {
        jobDescriptionSkills: jdAnalysis.skills,
        jdBackgroundRequirements: jdAnalysis.backgroundRequirements,
        resumeSkills: comparison.detectedSkills,
        matchingSkills: comparison.matchingSkills,
        notDetectedSkills: comparison.notDetectedSkills,
        backgroundFacts: comparison.backgroundFacts,
        scoreBreakdown,
        skillGapAnalysis,
        redactedSummary: {
          redactedCount: sanitizedJd.redactedCount + sanitizedResume.redactedCount,
        },
      },
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      console.error(
        `[/api/skills/student] GeminiServiceError (${err.statusCode}): ${err.message}`
      );
      return { status: err.statusCode, body: { error: err.message } };
    }
    console.error("[/api/skills/student] Unexpected error:", err);
    return {
      status: 500,
      body: { error: "Unable to analyze skills right now. Please try again." },
    };
  }
}
