import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  CandidateSkillAnalysis,
  ExtractedSkill,
  JdBackgroundRequirements,
  SavedRecruiterCandidate,
  SavedRecruiterSession,
  SavedStudentAnalysis,
  SavedStudentResume,
  StudentSkillAnalysisResponse,
  UserRole,
} from "../types";

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

function createFirestoreId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now()}-${random}`;
}

export function deriveTitleFromJobDescription(
  jobDescription: string,
  fallback = "Target Role Analysis"
): string {
  const lines = jobDescription
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return fallback;

  let first = lines[0]
    .replace(/^(job\s*title|role|position|title)\s*[:\-]\s*/i, "")
    .trim();
  if (!first && lines[1]) {
    first = lines[1].trim();
  }
  if (!first) return fallback;
  return first.slice(0, 140);
}

function clampScore(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 100) / 100));
}

function toDateOrNull(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as Timestamp).toDate === "function"
  ) {
    return (value as Timestamp).toDate();
  }
  return null;
}

function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (input && typeof input === "object" && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefined(val);
      }
    }
    return out as T;
  }
  return input;
}

function isPermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";
  return (
    code === "permission-denied" ||
    msg.includes("Missing or insufficient permissions")
  );
}

function assertValidUid(uid: string): string {
  if (!uid || !VALID_ID_REGEX.test(uid)) {
    throw new Error("Invalid authenticated user identifier.");
  }
  return uid;
}

// ---------------------------------------------------------------------------
// Authenticated Server File Storage (/api/files/*)
// ---------------------------------------------------------------------------

export async function uploadProtectedPdf(
  file: File,
  token: string,
  scope: UserRole
): Promise<{ storageFileId: string; byteLength: number }> {
  const arrayBuffer = await file.arrayBuffer();
  const response = await fetch("/api/files/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/pdf",
      Authorization: `Bearer ${token}`,
      "X-Workspace-Scope": scope,
    },
    body: arrayBuffer,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    storageFileId?: string;
    byteLength?: number;
    error?: string;
  };

  if (!response.ok || !payload.storageFileId) {
    throw new Error(payload.error || "Unable to store the uploaded PDF file securely.");
  }

  return {
    storageFileId: payload.storageFileId,
    byteLength: payload.byteLength ?? file.size,
  };
}

export async function downloadProtectedPdf(
  storageFileId: string,
  fileName: string,
  token: string
): Promise<void> {
  if (!storageFileId || storageFileId.startsWith("textonly-")) {
    throw new Error(
      "This resume was saved with extracted text and analysis results (without storing the raw PDF binary). You can still reopen it or export the full PDF report."
    );
  }

  const encodedId = encodeURIComponent(storageFileId);
  const encodedName = encodeURIComponent(fileName || "resume.pdf");
  const response = await fetch(`/api/files/${encodedId}?filename=${encodedName}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.status === 404) {
      throw new Error(
        "The original PDF binary is no longer stored on this serverless instance, but your extracted resume text, skills, and downloadable PDF reports are safely saved in Firestore."
      );
    }
    throw new Error(errPayload.error || "Unable to download the saved PDF resume.");
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = fileName.toLowerCase().endsWith(".pdf")
    ? fileName
    : `${fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function deleteProtectedPdfFile(
  storageFileId: string,
  token: string
): Promise<void> {
  if (!storageFileId || storageFileId.startsWith("textonly-")) return;
  const response = await fetch(`/api/files/${encodeURIComponent(storageFileId)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || "Unable to remove the stored PDF file.");
  }
}

export async function batchDeleteProtectedPdfFiles(
  storageFileIds: string[],
  token: string
): Promise<void> {
  const validIds = storageFileIds.filter(
    (id) =>
      typeof id === "string" &&
      id.trim().length > 0 &&
      !id.trim().startsWith("textonly-")
  );
  if (validIds.length === 0) return;

  const response = await fetch("/api/files/batch-delete", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ fileIds: validIds }),
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || "Unable to clean up stored candidate PDF files.");
  }
}

// ---------------------------------------------------------------------------
// Student Mode Persistence (users/{uid}/studentResumes & studentAnalyses)
// ---------------------------------------------------------------------------

export async function listStudentResumes(uid: string): Promise<SavedStudentResume[]> {
  const safeUid = assertValidUid(uid);
  const colPath = `users/${safeUid}/studentResumes`;
  try {
    const q = query(
      collection(db, "users", safeUid, "studentResumes"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerUid: String(data.ownerUid ?? safeUid),
        fileName: String(data.fileName ?? "resume.pdf"),
        fileSize: Number(data.fileSize ?? 0),
        pageCount: Number(data.pageCount ?? 0),
        extractedText: String(data.extractedText ?? ""),
        storageFileId: String(data.storageFileId ?? ""),
        detectedSkills: Array.isArray(data.detectedSkills)
          ? (data.detectedSkills as ExtractedSkill[])
          : [],
        createdAt: toDateOrNull(data.createdAt),
        updatedAt: toDateOrNull(data.updatedAt),
      };
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    throw err;
  }
}

export async function saveStudentResume(
  uid: string,
  input: {
    fileName: string;
    fileSize: number;
    pageCount: number;
    extractedText: string;
    storageFileId: string;
    detectedSkills?: ExtractedSkill[];
  }
): Promise<SavedStudentResume> {
  const safeUid = assertValidUid(uid);
  const resumeId = createFirestoreId("resume");
  const docPath = `users/${safeUid}/studentResumes/${resumeId}`;

  const cleanText = input.extractedText.trim().slice(0, 150000);
  if (!cleanText) {
    throw new Error("Cannot save a resume without extracted text.");
  }

  const safeSkills = stripUndefined((input.detectedSkills ?? []).slice(0, 150));

  const payload = {
    id: resumeId,
    ownerUid: safeUid,
    fileName: (input.fileName.trim() || "resume.pdf").slice(0, 255),
    fileSize: Math.max(1, Math.min(15728640, Math.round(input.fileSize))),
    pageCount: Math.max(0, Math.min(500, Math.round(input.pageCount))),
    extractedText: cleanText,
    storageFileId: input.storageFileId,
    detectedSkills: safeSkills,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "users", safeUid, "studentResumes", resumeId), payload);
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
    throw err;
  }

  const now = new Date();
  return {
    id: resumeId,
    ownerUid: safeUid,
    fileName: payload.fileName,
    fileSize: payload.fileSize,
    pageCount: payload.pageCount,
    extractedText: payload.extractedText,
    storageFileId: payload.storageFileId,
    detectedSkills: safeSkills,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateStudentResumeSkills(
  uid: string,
  resumeId: string,
  detectedSkills: ExtractedSkill[]
): Promise<void> {
  const safeUid = assertValidUid(uid);
  const docPath = `users/${safeUid}/studentResumes/${resumeId}`;
  try {
    await updateDoc(doc(db, "users", safeUid, "studentResumes", resumeId), {
      detectedSkills: stripUndefined(detectedSkills.slice(0, 150)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
    throw err;
  }
}

export async function deleteStudentResumeRecord(
  uid: string,
  resumeId: string,
  storageFileId: string,
  token: string
): Promise<void> {
  const safeUid = assertValidUid(uid);
  const docPath = `users/${safeUid}/studentResumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, "users", safeUid, "studentResumes", resumeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
    throw err;
  }

  if (storageFileId) {
    await deleteProtectedPdfFile(storageFileId, token).catch(() => undefined);
  }
}

export async function listStudentAnalyses(uid: string): Promise<SavedStudentAnalysis[]> {
  const safeUid = assertValidUid(uid);
  const colPath = `users/${safeUid}/studentAnalyses`;
  try {
    const q = query(
      collection(db, "users", safeUid, "studentAnalyses"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerUid: String(data.ownerUid ?? safeUid),
        resumeId: String(data.resumeId ?? ""),
        resumeFileName: String(data.resumeFileName ?? "resume.pdf"),
        storageFileId:
          typeof data.storageFileId === "string" && data.storageFileId
            ? data.storageFileId
            : undefined,
        jobTitle: String(data.jobTitle ?? "Target Role Analysis"),
        jobDescription: String(data.jobDescription ?? ""),
        finalMatchScore: clampScore(data.finalMatchScore),
        skillMatchScore: clampScore(data.skillMatchScore),
        textSimilarityScore: clampScore(data.textSimilarityScore),
        experienceEducationScore: clampScore(data.experienceEducationScore),
        analysisResult: data.analysisResult as StudentSkillAnalysisResponse,
        roadmapChecklist:
          data.roadmapChecklist && typeof data.roadmapChecklist === "object"
            ? (data.roadmapChecklist as Record<string, boolean>)
            : {},
        createdAt: toDateOrNull(data.createdAt),
        updatedAt: toDateOrNull(data.updatedAt),
      };
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    throw err;
  }
}

export async function saveStudentAnalysisRecord(
  uid: string,
  input: {
    resumeId: string;
    resumeFileName: string;
    storageFileId?: string;
    jobDescription: string;
    analysisResult: StudentSkillAnalysisResponse;
  }
): Promise<SavedStudentAnalysis> {
  const safeUid = assertValidUid(uid);
  const analysisId = createFirestoreId("analysis");
  const docPath = `users/${safeUid}/studentAnalyses/${analysisId}`;

  const cleanJd = input.jobDescription.trim().slice(0, 40000);
  const jobTitle = deriveTitleFromJobDescription(cleanJd, "Target Role Analysis");
  const cleanResult = stripUndefined(input.analysisResult);
  const sb = cleanResult.scoreBreakdown;

  const payload: Record<string, unknown> = {
    id: analysisId,
    ownerUid: safeUid,
    resumeId: input.resumeId,
    resumeFileName: (input.resumeFileName.trim() || "resume.pdf").slice(0, 255),
    jobTitle,
    jobDescription: cleanJd,
    finalMatchScore: clampScore(sb.finalMatchScore),
    skillMatchScore: clampScore(sb.skillMatchScore),
    textSimilarityScore: clampScore(sb.textSimilarityScore),
    experienceEducationScore: clampScore(sb.experienceEducationScore),
    analysisResult: cleanResult,
    roadmapChecklist: {},
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.storageFileId && input.storageFileId.trim()) {
    payload.storageFileId = input.storageFileId.trim().slice(0, 128);
  }

  try {
    await setDoc(doc(db, "users", safeUid, "studentAnalyses", analysisId), payload);
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
    throw err;
  }

  const now = new Date();
  return {
    id: analysisId,
    ownerUid: safeUid,
    resumeId: input.resumeId,
    resumeFileName: String(payload.resumeFileName),
    ...(input.storageFileId ? { storageFileId: input.storageFileId } : {}),
    jobTitle,
    jobDescription: cleanJd,
    finalMatchScore: Number(payload.finalMatchScore),
    skillMatchScore: Number(payload.skillMatchScore),
    textSimilarityScore: Number(payload.textSimilarityScore),
    experienceEducationScore: Number(payload.experienceEducationScore),
    analysisResult: cleanResult,
    roadmapChecklist: {},
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateStudentRoadmapChecklistRecord(
  uid: string,
  analysisId: string,
  roadmapChecklist: Record<string, boolean>
): Promise<void> {
  const safeUid = assertValidUid(uid);
  const docPath = `users/${safeUid}/studentAnalyses/${analysisId}`;

  const cleanChecklist: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(roadmapChecklist)) {
    if (typeof k === "string" && k.length > 0 && k.length <= 160 && v === true) {
      cleanChecklist[k] = true;
    }
  }

  try {
    await updateDoc(doc(db, "users", safeUid, "studentAnalyses", analysisId), {
      roadmapChecklist: cleanChecklist,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
    throw err;
  }
}

export async function deleteStudentAnalysisRecord(
  uid: string,
  analysisId: string
): Promise<void> {
  const safeUid = assertValidUid(uid);
  const docPath = `users/${safeUid}/studentAnalyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, "users", safeUid, "studentAnalyses", analysisId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Recruiter Mode Persistence (users/{uid}/recruiterSessions & candidates)
// ---------------------------------------------------------------------------

export async function listRecruiterSessions(
  uid: string
): Promise<SavedRecruiterSession[]> {
  const safeUid = assertValidUid(uid);
  const colPath = `users/${safeUid}/recruiterSessions`;
  try {
    const q = query(
      collection(db, "users", safeUid, "recruiterSessions"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerUid: String(data.ownerUid ?? safeUid),
        sessionTitle: String(data.sessionTitle ?? "Screening Session"),
        jobDescription: String(data.jobDescription ?? ""),
        jobDescriptionSkills: Array.isArray(data.jobDescriptionSkills)
          ? (data.jobDescriptionSkills as ExtractedSkill[])
          : [],
        jdBackgroundRequirements: data.jdBackgroundRequirements as
          | JdBackgroundRequirements
          | undefined,
        redactedCount: Number(data.redactedCount ?? 0),
        candidateCount: Number(data.candidateCount ?? 0),
        topScore: clampScore(data.topScore),
        averageScore: clampScore(data.averageScore),
        createdAt: toDateOrNull(data.createdAt),
        updatedAt: toDateOrNull(data.updatedAt),
      };
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    throw err;
  }
}

export async function listSessionCandidates(
  uid: string,
  sessionId: string
): Promise<SavedRecruiterCandidate[]> {
  const safeUid = assertValidUid(uid);
  const colPath = `users/${safeUid}/recruiterSessions/${sessionId}/candidates`;
  try {
    const q = query(
      collection(db, "users", safeUid, "recruiterSessions", sessionId, "candidates"),
      orderBy("rank", "asc"),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerUid: String(data.ownerUid ?? safeUid),
        sessionId: String(data.sessionId ?? sessionId),
        fileName: String(data.fileName ?? "candidate.pdf"),
        fileSize: Number(data.fileSize ?? 0),
        pageCount: Number(data.pageCount ?? 0),
        detectedName: String(data.detectedName ?? ""),
        storageFileId: String(data.storageFileId ?? ""),
        rank: Number(data.rank ?? 1),
        finalMatchScore: clampScore(data.finalMatchScore),
        skillMatchScore: clampScore(data.skillMatchScore),
        textSimilarityScore: clampScore(data.textSimilarityScore),
        experienceEducationScore: clampScore(data.experienceEducationScore),
        analysis: data.analysis as CandidateSkillAnalysis,
        createdAt: toDateOrNull(data.createdAt),
      };
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
    throw err;
  }
}

export interface SaveRecruiterCandidateInput {
  fileName: string;
  fileSize: number;
  pageCount: number;
  detectedName: string | null;
  storageFileId: string;
  analysis: CandidateSkillAnalysis;
}

export async function saveRecruiterSessionWithCandidates(
  uid: string,
  input: {
    jobDescription: string;
    jobDescriptionSkills: ExtractedSkill[];
    jdBackgroundRequirements?: JdBackgroundRequirements;
    redactedCount: number;
    candidates: SaveRecruiterCandidateInput[];
  }
): Promise<{
  session: SavedRecruiterSession;
  candidates: SavedRecruiterCandidate[];
}> {
  const safeUid = assertValidUid(uid);
  const sessionId = createFirestoreId("session");
  const cleanJd = input.jobDescription.trim().slice(0, 40000);
  const sessionTitle = deriveTitleFromJobDescription(cleanJd, "Screening Session");
  const cleanJdSkills = stripUndefined(input.jobDescriptionSkills.slice(0, 150));

  // Rank candidates descending by overall match score
  const rankedInputs = [...input.candidates].sort((a, b) => {
    const scoreA = a.analysis.scoreBreakdown?.finalMatchScore ?? -1;
    const scoreB = b.analysis.scoreBreakdown?.finalMatchScore ?? -1;
    return scoreB - scoreA;
  });

  const validScores = rankedInputs
    .map((c) => c.analysis.scoreBreakdown?.finalMatchScore)
    .filter((score): score is number => typeof score === "number" && Number.isFinite(score));

  const topScore =
    validScores.length > 0 ? clampScore(Math.max(...validScores)) : 0;
  const averageScore =
    validScores.length > 0
      ? clampScore(validScores.reduce((sum, s) => sum + s, 0) / validScores.length)
      : 0;

  const sessionPayload: Record<string, unknown> = {
    id: sessionId,
    ownerUid: safeUid,
    sessionTitle,
    jobDescription: cleanJd,
    jobDescriptionSkills: cleanJdSkills,
    redactedCount: Math.max(0, Math.round(input.redactedCount)),
    candidateCount: rankedInputs.length,
    topScore,
    averageScore,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.jdBackgroundRequirements) {
    sessionPayload.jdBackgroundRequirements = stripUndefined(
      input.jdBackgroundRequirements
    );
  }

  const batch = writeBatch(db);
  const sessionRef = doc(db, "users", safeUid, "recruiterSessions", sessionId);
  batch.set(sessionRef, sessionPayload);

  const now = new Date();
  const savedCandidates: SavedRecruiterCandidate[] = [];

  rankedInputs.forEach((cand, idx) => {
    const candidateDocId = createFirestoreId(`cand${idx + 1}`);
    const rank = idx + 1;
    const cleanAnalysis = stripUndefined({
      ...cand.analysis,
      id: candidateDocId,
    });
    const sb = cleanAnalysis.scoreBreakdown;
    const finalMatchScore = clampScore(sb?.finalMatchScore ?? 0);
    const skillMatchScore = clampScore(sb?.skillMatchScore ?? 0);
    const textSimilarityScore = clampScore(sb?.textSimilarityScore ?? 0);
    const experienceEducationScore = clampScore(sb?.experienceEducationScore ?? 0);

    const candPayload = {
      id: candidateDocId,
      ownerUid: safeUid,
      sessionId,
      fileName: (cand.fileName.trim() || `candidate-${rank}.pdf`).slice(0, 255),
      fileSize: Math.max(0, Math.min(15728640, Math.round(cand.fileSize))),
      pageCount: Math.max(0, Math.min(500, Math.round(cand.pageCount))),
      detectedName: (cand.detectedName ?? "").trim().slice(0, 160),
      storageFileId: (cand.storageFileId ?? "").trim().slice(0, 128),
      rank,
      finalMatchScore,
      skillMatchScore,
      textSimilarityScore,
      experienceEducationScore,
      analysis: cleanAnalysis,
      createdAt: serverTimestamp(),
    };

    const candRef = doc(
      db,
      "users",
      safeUid,
      "recruiterSessions",
      sessionId,
      "candidates",
      candidateDocId
    );
    batch.set(candRef, candPayload);

    savedCandidates.push({
      id: candidateDocId,
      ownerUid: safeUid,
      sessionId,
      fileName: candPayload.fileName,
      fileSize: candPayload.fileSize,
      pageCount: candPayload.pageCount,
      detectedName: candPayload.detectedName,
      storageFileId: candPayload.storageFileId,
      rank,
      finalMatchScore,
      skillMatchScore,
      textSimilarityScore,
      experienceEducationScore,
      analysis: cleanAnalysis,
      createdAt: now,
    });
  });

  const batchPath = `users/${safeUid}/recruiterSessions/${sessionId}`;
  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, batchPath);
    }
    throw err;
  }

  return {
    session: {
      id: sessionId,
      ownerUid: safeUid,
      sessionTitle,
      jobDescription: cleanJd,
      jobDescriptionSkills: cleanJdSkills,
      ...(input.jdBackgroundRequirements
        ? {
            jdBackgroundRequirements: stripUndefined(
              input.jdBackgroundRequirements
            ),
          }
        : {}),
      redactedCount: Number(sessionPayload.redactedCount),
      candidateCount: rankedInputs.length,
      topScore,
      averageScore,
      createdAt: now,
      updatedAt: now,
    },
    candidates: savedCandidates,
  };
}

export async function deleteRecruiterSessionRecord(
  uid: string,
  sessionId: string,
  token: string
): Promise<void> {
  const safeUid = assertValidUid(uid);
  const candidates = await listSessionCandidates(safeUid, sessionId);
  const storageFileIds = candidates
    .map((c) => c.storageFileId)
    .filter((id) => typeof id === "string" && id.trim().length > 0);

  const batch = writeBatch(db);
  for (const cand of candidates) {
    batch.delete(
      doc(
        db,
        "users",
        safeUid,
        "recruiterSessions",
        sessionId,
        "candidates",
        cand.id
      )
    );
  }
  batch.delete(doc(db, "users", safeUid, "recruiterSessions", sessionId));

  const deletePath = `users/${safeUid}/recruiterSessions/${sessionId}`;
  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, deletePath);
    }
    throw err;
  }

  if (storageFileIds.length > 0) {
    await batchDeleteProtectedPdfFiles(storageFileIds, token).catch(() => undefined);
  }
}

export async function loadRecentRecruiterCandidateHistory(
  uid: string,
  sessions: SavedRecruiterSession[],
  maxSessions = 8
): Promise<
  Array<
    SavedRecruiterCandidate & {
      sessionTitle: string;
    }
  >
> {
  const targetSessions = sessions.slice(0, maxSessions);
  const groups = await Promise.all(
    targetSessions.map(async (sess) => {
      const candidates = await listSessionCandidates(uid, sess.id);
      return candidates.map((cand) => ({
        ...cand,
        sessionTitle: sess.sessionTitle,
      }));
    })
  );
  return groups.flat();
}
