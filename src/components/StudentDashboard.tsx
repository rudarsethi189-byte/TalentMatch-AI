import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  Compass,
  Download,
  FileText,
  FolderOpen,
  History,
  Info,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type {
  SavedStudentAnalysis,
  SavedStudentResume,
  StudentSkillAnalysisResponse,
  StudentSkillGuideTrack,
  UploadedResumeFile,
} from "../types";
import {
  extractTextFromPdfFile,
  formatFileSize,
  validatePdfFile,
} from "../utils/pdfExtractor";
import { redactPersonalInfo } from "../utils/piiSanitizer";
import {
  deleteStudentAnalysisRecord,
  deleteStudentResumeRecord,
  downloadProtectedPdf,
  listStudentAnalyses,
  listStudentResumes,
  saveStudentAnalysisRecord,
  saveStudentResume,
  updateStudentResumeSkills,
  updateStudentRoadmapChecklistRecord,
  uploadProtectedPdf,
} from "../utils/persistenceService";
import {
  FairnessDisclaimerBanner,
  ScoreBreakdownCard,
  StudentWeightedContributionChart,
} from "./MatchScoreCards";
import {
  CategorizedSkillsCard,
  ComparisonCardsGrid,
} from "./SkillResultsView";
import {
  CareerImprovementRoadmapSection,
  StudentSkillGapSection,
} from "./StudentRoadmapSection";
import { downloadStudentPdfReport } from "../utils/reportGenerators";

interface StudentDashboardProps {
  accessNotice?: string | null;
}

export function StudentDashboard({ accessNotice }: StudentDashboardProps) {
  const { userProfile, getIdToken, logout, authActionLoading } = useAuth();
  // Existing Skill-Gap Career Guide state
  const [tracks, setTracks] = useState<StudentSkillGuideTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTrackId, setActiveTrackId] = useState<string>("swe");
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // Active Student Resume Analysis Input & Single-PDF Extraction state
  const [targetJobDescription, setTargetJobDescription] = useState("");
  const [uploadedResume, setUploadedResume] = useState<UploadedResumeFile | null>(null);
  const [activeSavedResume, setActiveSavedResume] = useState<SavedStudentResume | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Persistent Student History state
  const [savedResumes, setSavedResumes] = useState<SavedStudentResume[]>([]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedStudentAnalysis[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [persistenceNotice, setPersistenceNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [confirmDeleteResumeId, setConfirmDeleteResumeId] = useState<string | null>(null);
  const [confirmDeleteAnalysisId, setConfirmDeleteAnalysisId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);

  // Gemini AI Skill Analysis state
  const [isAnalyzingSkills, setIsAnalyzingSkills] = useState(false);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [skillAnalysis, setSkillAnalysis] = useState<StudentSkillAnalysisResponse | null>(
    null
  );
  const [activeSavedAnalysisId, setActiveSavedAnalysisId] = useState<string | null>(null);
  const [analysisKey, setAnalysisKey] = useState<string>("initial");
  const [analyzedAt, setAnalyzedAt] = useState<Date | null>(null);
  const [roadmapChecklist, setRoadmapChecklist] = useState<Record<string, boolean>>({});
  const [exportStatus, setExportStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jdTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const workspaceSectionRef = useRef<HTMLElement | null>(null);
  const resultsSectionRef = useRef<HTMLElement | null>(null);
  const roadmapSectionRef = useRef<HTMLDivElement | null>(null);

  const loadStudentPersistence = useCallback(async () => {
    if (!userProfile?.uid) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const [resumes, analyses] = await Promise.all([
        listStudentResumes(userProfile.uid),
        listStudentAnalyses(userProfile.uid),
      ]);
      setSavedResumes(resumes);
      setSavedAnalyses(analyses);
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes("Quota exceeded")
          ? "Daily free-tier database quota has been reached. Saved history will resume after quota resets."
          : "Unable to load your saved resumes and analysis history right now.";
      setHistoryError(message);
    } finally {
      setHistoryLoading(false);
    }
  }, [userProfile?.uid]);

  useEffect(() => {
    void loadStudentPersistence();
  }, [loadStudentPersistence]);

  useEffect(() => {
    let active = true;
    const loadGuides = async () => {
      setLoading(true);
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetch("/api/demo/student-guides", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.ok) {
          const data = (await res.json()) as { tracks?: StudentSkillGuideTrack[] };
          if (active && Array.isArray(data.tracks) && data.tracks.length > 0) {
            setTracks(data.tracks);
            setActiveTrackId(data.tracks[0].trackId);
          }
        }
      } catch {
        // Leave empty state handled gracefully
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadGuides();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  const activeTrack =
    tracks.find((track) => track.trackId === activeTrackId) ?? tracks[0] ?? null;

  const toggleChecklistItem = (key: string) => {
    setCheckedItems((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const scrollToAnalysisWorkspace = () => {
    workspaceSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      jdTextareaRef.current?.focus();
    }, 300);
  };

  const handleSingleFileSelection = (files: FileList | File[]) => {
    setUploadError(null);
    setSkillError(null);
    const list = Array.from(files);
    if (list.length === 0) return;

    if (list.length > 1) {
      setUploadError(
        "Student Mode accepts one PDF resume at a time. Please select a single PDF file."
      );
      return;
    }

    const file = list[0];
    const validationError = validatePdfFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setSkillAnalysis(null);
    setActiveSavedAnalysisId(null);
    setActiveSavedResume(null);
    setPersistenceNotice(null);
    setAnalyzedAt(null);
    setRoadmapChecklist({});
    setExportStatus(null);
    setUploadedResume({
      id: `stu-pdf-${Date.now()}`,
      file,
      fileName: file.name,
      fileSize: file.size,
      status: "pending",
      extractedText: "",
      pageCount: 0,
      errorMessage: null,
    });
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      handleSingleFileSelection(event.target.files);
    }
    event.target.value = "";
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      handleSingleFileSelection(event.dataTransfer.files);
    }
  };

  const handleRemoveResume = () => {
    setUploadedResume(null);
    setActiveSavedResume(null);
    setActiveSavedAnalysisId(null);
    setUploadError(null);
    setSkillAnalysis(null);
    setAnalyzedAt(null);
    setRoadmapChecklist({});
    setExportStatus(null);
    setSkillError(null);
    setPersistenceNotice(null);
  };

  const handleReplaceResume = () => {
    fileInputRef.current?.click();
  };

  const ensureCurrentResumeSaved = async (
    extractedFile: UploadedResumeFile
  ): Promise<SavedStudentResume | null> => {
    if (activeSavedResume) {
      return activeSavedResume;
    }
    if (!userProfile?.uid) return null;

    const token = await getIdToken();
    if (!token) return null;

    let storageFileId = "";
    try {
      const uploadedStorage = await uploadProtectedPdf(
        extractedFile.file,
        token,
        "student"
      );
      storageFileId = uploadedStorage.storageFileId;
    } catch {
      const fallbackSuffix =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      storageFileId = `textonly-${fallbackSuffix}`;
    }

    const savedRecord = await saveStudentResume(userProfile.uid, {
      fileName: extractedFile.fileName,
      fileSize: extractedFile.fileSize,
      pageCount: extractedFile.pageCount,
      extractedText: extractedFile.extractedText,
      storageFileId,
      detectedSkills: [],
    });

    setActiveSavedResume(savedRecord);
    setSavedResumes((prev) => [savedRecord, ...prev]);
    return savedRecord;
  };

  const extractSingleResumeText = async (
    target: UploadedResumeFile
  ): Promise<UploadedResumeFile | null> => {
    setUploadedResume((prev) =>
      prev
        ? {
            ...prev,
            status: "extracting",
            errorMessage: null,
          }
        : null
    );

    try {
      const output = await extractTextFromPdfFile(target.file);
      const updated: UploadedResumeFile = {
        ...target,
        status: "success",
        extractedText: output.text,
        pageCount: output.pageCount,
        errorMessage: null,
      };
      setUploadedResume(updated);
      return updated;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to extract readable text from the uploaded PDF.";
      const failed: UploadedResumeFile = {
        ...target,
        status: "error",
        extractedText: "",
        pageCount: 0,
        errorMessage: message,
      };
      setUploadedResume(failed);
      return failed;
    }
  };

  const handleExtractResumeText = async () => {
    if (!uploadedResume) {
      setUploadError("Please upload your PDF resume first before extracting text.");
      return;
    }

    setUploadError(null);
    setPersistenceNotice(null);
    const extracted = await extractSingleResumeText(uploadedResume);
    if (extracted && extracted.status === "success" && extracted.extractedText.trim()) {
      try {
        const saved = await ensureCurrentResumeSaved(extracted);
        if (saved) {
          setPersistenceNotice({
            type: "success",
            message: `Saved "${saved.fileName}" to My Resumes so you can reuse it across sessions.`,
          });
        }
      } catch (err) {
        setPersistenceNotice({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Resume text was extracted, but saving to your account failed.",
        });
      }
    }
  };

  const handleAnalyzeMySkills = async () => {
    setSkillError(null);
    setUploadError(null);
    setPersistenceNotice(null);

    if (!targetJobDescription.trim()) {
      setSkillError("Please paste a target Job Description before analyzing your skills.");
      jdTextareaRef.current?.focus();
      return;
    }

    if (!uploadedResume && !activeSavedResume) {
      setSkillError(
        "Please upload a PDF resume or select a saved resume from My Resumes before analyzing."
      );
      return;
    }

    setIsAnalyzingSkills(true);

    try {
      let resumeTextToAnalyze = activeSavedResume?.extractedText ?? "";
      let activeResumeRecord = activeSavedResume;

      if (uploadedResume) {
        let current = uploadedResume;
        if (current.status !== "success" || !current.extractedText.trim()) {
          const extracted = await extractSingleResumeText(current);
          if (!extracted || extracted.status !== "success" || !extracted.extractedText.trim()) {
            setSkillError(
              extracted?.errorMessage ??
                "Could not extract readable text from your PDF resume."
            );
            return;
          }
          current = extracted;
        }
        resumeTextToAnalyze = current.extractedText;

        if (!activeResumeRecord) {
          try {
            activeResumeRecord = await ensureCurrentResumeSaved(current);
          } catch (saveErr) {
            setPersistenceNotice({
              type: "error",
              message:
                saveErr instanceof Error
                  ? saveErr.message
                  : "Could not save your resume to My Resumes, continuing with skill analysis.",
            });
          }
        }
      }

      if (!resumeTextToAnalyze.trim()) {
        setSkillError("Selected resume has no readable text to analyze.");
        return;
      }

      const sanitizedJd = redactPersonalInfo(targetJobDescription.trim(), false);
      const sanitizedResume = redactPersonalInfo(resumeTextToAnalyze, true);

      const token = await getIdToken();
      if (!token) {
        setSkillError("Your session expired. Please sign in again to analyze your skills.");
        return;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 75000);
      let response: Response;
      try {
        response = await fetch("/api/skills/student", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            jobDescription: sanitizedJd.sanitizedText,
            resumeText: sanitizedResume.sanitizedText,
          }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const rawBody = await response.text();
      let data: Partial<StudentSkillAnalysisResponse> & { error?: string } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as Partial<StudentSkillAnalysisResponse> & {
            error?: string;
          };
        } catch {
          data = {};
        }
      }

      if (
        !response.ok ||
        !data.jobDescriptionSkills ||
        !data.resumeSkills ||
        !data.matchingSkills ||
        !data.notDetectedSkills ||
        !data.scoreBreakdown
      ) {
        const fallbackHttpMessage =
          response.status === 504
            ? "The skill analysis service timed out. Please try again."
            : response.status === 503
            ? "The AI skill analysis service is temporarily experiencing high demand. Please wait a moment and try again."
            : !response.ok
            ? `Skill analysis service returned HTTP ${response.status}. Please try again.`
            : "Unable to analyze skills right now. Please try again.";
        setSkillError(data.error ?? fallbackHttpMessage);
        return;
      }

      const completeResult: StudentSkillAnalysisResponse = {
        jobDescriptionSkills: data.jobDescriptionSkills,
        jdBackgroundRequirements: data.jdBackgroundRequirements,
        resumeSkills: data.resumeSkills,
        matchingSkills: data.matchingSkills,
        notDetectedSkills: data.notDetectedSkills,
        backgroundFacts: data.backgroundFacts,
        scoreBreakdown: data.scoreBreakdown,
        skillGapAnalysis: data.skillGapAnalysis,
        redactedSummary: data.redactedSummary ?? {
          redactedCount: sanitizedJd.redactedCount + sanitizedResume.redactedCount,
        },
      };

      setSkillAnalysis(completeResult);
      setAnalysisKey(`stu-analysis-${Date.now()}`);
      setAnalyzedAt(new Date());
      setRoadmapChecklist({});
      setExportStatus(null);

      // Persist analysis + detected skills to Firestore
      if (userProfile?.uid && activeResumeRecord) {
        try {
          if (data.resumeSkills.length > 0) {
            await updateStudentResumeSkills(
              userProfile.uid,
              activeResumeRecord.id,
              data.resumeSkills
            );
            const updatedResume = {
              ...activeResumeRecord,
              detectedSkills: data.resumeSkills,
              updatedAt: new Date(),
            };
            activeResumeRecord = updatedResume;
            setActiveSavedResume(updatedResume);
            setSavedResumes((prev) =>
              prev.map((item) =>
                item.id === updatedResume.id ? updatedResume : item
              )
            );
          }

          const savedAnalysis = await saveStudentAnalysisRecord(userProfile.uid, {
            resumeId: activeResumeRecord.id,
            resumeFileName: activeResumeRecord.fileName,
            storageFileId: activeResumeRecord.storageFileId,
            jobDescription: targetJobDescription.trim(),
            analysisResult: completeResult,
          });
          setActiveSavedAnalysisId(savedAnalysis.id);
          setSavedAnalyses((prev) => [savedAnalysis, ...prev]);
          setPersistenceNotice({
            type: "success",
            message: `Saved analysis report and personalised roadmap for "${savedAnalysis.jobTitle}".`,
          });
        } catch (err) {
          setPersistenceNotice({
            type: "error",
            message:
              err instanceof Error
                ? err.message
                : "Analysis succeeded, but saving to Analysis History encountered an issue.",
          });
        }
      }

      window.setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      console.error("Student skill analysis request error:", err);
      if (err instanceof DOMException && err.name === "AbortError") {
        setSkillError("The skill analysis request timed out. Please try again.");
      } else {
        setSkillError("Network error while communicating with the skill analysis service.");
      }
    } finally {
      setIsAnalyzingSkills(false);
    }
  };

  const handleUseSavedResume = (resume: SavedStudentResume) => {
    setUploadError(null);
    setSkillError(null);
    setPersistenceNotice({
      type: "success",
      message: `Loaded saved resume "${resume.fileName}". Paste a Job Description and click Analyze My Skills.`,
    });
    setActiveSavedResume(resume);
    setUploadedResume(null);
    setSkillAnalysis(null);
    setActiveSavedAnalysisId(null);
    setAnalyzedAt(null);
    setRoadmapChecklist({});
    scrollToAnalysisWorkspace();
  };

  const handleOpenSavedAnalysis = (
    record: SavedStudentAnalysis,
    scrollToRoadmap = false
  ) => {
    setSkillError(null);
    setUploadError(null);
    setExportStatus(null);
    setTargetJobDescription(record.jobDescription);
    const matchingResume = savedResumes.find((r) => r.id === record.resumeId) ?? null;
    if (matchingResume) {
      setActiveSavedResume(matchingResume);
    } else {
      setActiveSavedResume(null);
    }
    setUploadedResume(null);
    setSkillAnalysis(record.analysisResult);
    setActiveSavedAnalysisId(record.id);
    setAnalysisKey(record.id);
    setAnalyzedAt(record.createdAt ?? new Date());
    setRoadmapChecklist(record.roadmapChecklist ?? {});
    setPersistenceNotice({
      type: "success",
      message: `Reopened saved report for "${record.jobTitle}" (${record.resumeFileName}).`,
    });

    window.setTimeout(() => {
      if (scrollToRoadmap && roadmapSectionRef.current) {
        roadmapSectionRef.current.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      } else {
        resultsSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 100);
  };

  const handleDownloadSavedResume = async (resume: SavedStudentResume) => {
    setPersistenceNotice(null);
    setDownloadingFileId(resume.storageFileId);
    try {
      const token = await getIdToken();
      if (!token) {
        setPersistenceNotice({
          type: "error",
          message: "Your session expired. Please sign in again to download your PDF.",
        });
        return;
      }
      await downloadProtectedPdf(resume.storageFileId, resume.fileName, token);
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Unable to download the saved PDF resume.",
      });
    } finally {
      setDownloadingFileId(null);
    }
  };

  const handleDeleteSavedResume = async (resume: SavedStudentResume) => {
    if (!userProfile?.uid) return;
    setDeletingId(resume.id);
    setPersistenceNotice(null);
    try {
      const token = (await getIdToken()) ?? "";
      await deleteStudentResumeRecord(
        userProfile.uid,
        resume.id,
        resume.storageFileId,
        token
      );
      setSavedResumes((prev) => prev.filter((item) => item.id !== resume.id));
      if (activeSavedResume?.id === resume.id) {
        setActiveSavedResume(null);
      }
      setConfirmDeleteResumeId(null);
      setPersistenceNotice({
        type: "success",
        message: `Removed "${resume.fileName}" and its stored PDF file.`,
      });
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to delete this saved resume.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteSavedAnalysis = async (record: SavedStudentAnalysis) => {
    if (!userProfile?.uid) return;
    setDeletingId(record.id);
    setPersistenceNotice(null);
    try {
      await deleteStudentAnalysisRecord(userProfile.uid, record.id);
      setSavedAnalyses((prev) => prev.filter((item) => item.id !== record.id));
      if (activeSavedAnalysisId === record.id) {
        setActiveSavedAnalysisId(null);
      }
      setConfirmDeleteAnalysisId(null);
      setPersistenceNotice({
        type: "success",
        message: `Deleted saved analysis record "${record.jobTitle}".`,
      });
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to delete this analysis record.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const syncRoadmapChecklist = (nextChecklist: Record<string, boolean>) => {
    setRoadmapChecklist(nextChecklist);
    if (!userProfile?.uid || !activeSavedAnalysisId) return;

    setSavedAnalyses((prev) =>
      prev.map((item) =>
        item.id === activeSavedAnalysisId
          ? { ...item, roadmapChecklist: nextChecklist, updatedAt: new Date() }
          : item
      )
    );
    void updateStudentRoadmapChecklistRecord(
      userProfile.uid,
      activeSavedAnalysisId,
      nextChecklist
    ).catch(() => undefined);
  };

  const activePreviewResume = uploadedResume
    ? {
        fileName: uploadedResume.fileName,
        fileSize: uploadedResume.fileSize,
        status: uploadedResume.status,
        pageCount: uploadedResume.pageCount,
        extractedText: uploadedResume.extractedText,
        errorMessage: uploadedResume.errorMessage,
        isSavedCopy: Boolean(activeSavedResume),
      }
    : activeSavedResume
    ? {
        fileName: activeSavedResume.fileName,
        fileSize: activeSavedResume.fileSize,
        status: "success" as const,
        pageCount: activeSavedResume.pageCount,
        extractedText: activeSavedResume.extractedText,
        errorMessage: null,
        isSavedCopy: true,
      }
    : null;

  const extractedWordCount = activePreviewResume?.extractedText
    ? activePreviewResume.extractedText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const savedRoadmaps = useMemo(() => {
    return savedAnalyses
      .filter((item) => Boolean(item.analysisResult?.skillGapAnalysis?.roadmap))
      .map((item) => {
        const stages = item.analysisResult.skillGapAnalysis?.roadmap.stages ?? [];
        const allTaskIds = stages.flatMap((stage) =>
          stage.skills.flatMap((skill) => skill.checklist.map((task) => task.id))
        );
        const completedCount = allTaskIds.filter((id) =>
          Boolean(item.roadmapChecklist?.[id])
        ).length;
        return {
          analysis: item,
          stagesCount: stages.length,
          skillsCount: stages.reduce((sum, st) => sum + st.skills.length, 0),
          totalTasks: allTaskIds.length,
          completedTasks: completedCount,
        };
      });
  }, [savedAnalyses]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#EDE9FE] text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#FFFFFF]">
      {/* Workspace Contextual Bar */}
      <div className="border-b border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="text-sm text-[#64748B] dark:text-[#CBD5E1]">
            <span>TalentMatch AI</span>
            <span className="mx-2 text-[#E2E8F0] dark:text-[#334155]" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
              Student Dashboard
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {userProfile && (
              <div className="text-right text-xs">
                <p className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  {userProfile.displayName} ·{" "}
                  <span className="text-[#7C3AED] dark:text-[#22D3EE]">Student</span>
                </p>
                <p className="text-[#64748B] dark:text-[#CBD5E1]">{userProfile.email}</p>
              </div>
            )}
            <button
              type="button"
              disabled={authActionLoading}
              onClick={() => logout()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] disabled:opacity-60 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#64748B] dark:text-[#CBD5E1]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {accessNotice && (
          <div
            role="status"
            className="animate-enter mb-6 flex items-start gap-3 rounded-xl border border-[#7C3AED]/25 bg-[#FFFFFF] px-4 py-3 text-sm text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
            <span>{accessNotice}</span>
          </div>
        )}

        {/* Welcome Heading */}
        <div className="animate-enter max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
            Student Mode · Career Studio
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]">
            Welcome to the Student Dashboard
          </h1>
          <p className="mt-2.5 text-base text-[#475569] dark:text-[#CBD5E1]">
            Paste your target job description, upload your PDF resume, extract its readable text, and see which required skills are detected or missing.
          </p>
        </div>

        {/* Personal Resume Analysis Card */}
        <section
          aria-labelledby="student-analysis-heading"
          className="animate-enter stagger-1 mt-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/55 text-[#7C3AED] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#22D3EE]">
                  <Compass className="h-5 w-5" />
                </div>
                <h2
                  id="student-analysis-heading"
                  className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Personal Resume &amp; Skill-Gap Check
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base dark:text-[#CBD5E1]">
                Align your academic projects, internships, and technical skills with the qualifications employers list. Upload your PDF resume below to inspect its extracted text, view weighted scoring, and build your 3-stage improvement roadmap.
              </p>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={scrollToAnalysisWorkspace}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] sm:w-auto"
              >
                <Sparkles className="h-4 w-4 text-[#22D3EE]" />
                <span>Analyze My Resume</span>
              </button>
            </div>
          </div>
        </section>

        {/* Functional Resume Analysis Input & Single-PDF Extraction Section */}
        <section
          id="student-resume-workspace"
          ref={workspaceSectionRef}
          aria-labelledby="student-upload-heading"
          className="animate-enter stagger-2 mt-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 md:flex-row md:items-center md:justify-between dark:border-[#334155]">
            <div>
              <h2
                id="student-upload-heading"
                className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
              >
                Target Job Description &amp; Resume Upload
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                Paste a target job description and upload your PDF resume to extract text and compare skills.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-[#CBD5E1]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
              <span>Saved to your account · Personal identifiers masked before AI analysis</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Target Job Description Textarea */}
            <div className="flex flex-col lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="student-jd-input"
                  className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Target Job Description
                </label>
                {targetJobDescription.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetJobDescription("")}
                    className="text-xs font-medium text-[#64748B] cursor-pointer hover:text-[#7C3AED] dark:text-[#CBD5E1] dark:hover:text-[#22D3EE]"
                  >
                    Clear JD
                  </button>
                )}
              </div>
              <textarea
                id="student-jd-input"
                ref={jdTextareaRef}
                rows={9}
                value={targetJobDescription}
                onChange={(e) => setTargetJobDescription(e.target.value)}
                placeholder="Paste the job description for the role or internship you are targeting..."
                className="mt-2 w-full flex-1 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 p-4 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#64748B]/70 transition-colors duration-200 focus:border-[#7C3AED] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/35 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:placeholder:text-[#CBD5E1]/50 dark:focus:border-[#22D3EE] dark:focus:bg-[#0F172A] dark:focus:ring-[#22D3EE]/30"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#64748B] dark:text-[#CBD5E1]">
                <span>Automatically saved with your analysis report</span>
                <span className="tabular-nums">
                  {targetJobDescription.length} characters
                </span>
              </div>
            </div>

            {/* Single-PDF Upload Area */}
            <div className="flex flex-col lg:col-span-6">
              <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                Your Resume (Single PDF or Saved Resume)
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileInputChange}
                className="sr-only"
                aria-label="Upload your PDF resume"
              />

              {!activePreviewResume ? (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`mt-2 flex flex-1 flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors duration-200 ${
                    isDragging
                      ? "border-[#7C3AED] bg-[#EDE9FE]/70 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10"
                      : "border-[#E2E8F0] bg-[#EDE9FE]/35 hover:border-[#7C3AED]/60 dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#22D3EE]/60"
                  }`}
                >
                  <UploadCloud className="h-8 w-8 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <p className="mt-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    Drag and drop your PDF resume here
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    Accepts one .pdf file up to 15 MB, or pick from My Resumes below
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                  >
                    Upload Resume PDF
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex flex-1 flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 p-5 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#7C3AED] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#22D3EE]">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                            {activePreviewResume.fileName}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                            {formatFileSize(activePreviewResume.fileSize)}
                            {activePreviewResume.status === "success" &&
                              ` · ${activePreviewResume.pageCount} ${
                                activePreviewResume.pageCount === 1 ? "page" : "pages"
                              }`}
                            {activePreviewResume.isSavedCopy && " · Saved in My Resumes"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 text-xs">
                      {activePreviewResume.status === "pending" && (
                        <span className="text-[#64748B] dark:text-[#CBD5E1]">
                          Ready to extract readable text or analyze skills.
                        </span>
                      )}
                      {activePreviewResume.status === "extracting" && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#7C3AED] dark:text-[#22D3EE]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Extracting text from your PDF...
                        </span>
                      )}
                      {activePreviewResume.status === "success" && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A] dark:text-[#4ADE80]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {activeSavedResume && !uploadedResume
                            ? "Loaded from My Resumes and ready for skill analysis"
                            : "Text extracted successfully"}
                        </span>
                      )}
                      {activePreviewResume.status === "error" && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626] dark:text-[#F87171]">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Extraction failed
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
                    <button
                      type="button"
                      onClick={handleReplaceResume}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
                      <span>Upload New PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRemoveResume}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Selection</span>
                    </button>
                  </div>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  {activePreviewResume
                    ? "Redacted text is sent to AI only when you run skill analysis."
                    : "Upload your PDF resume or select a saved resume to begin."}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExtractResumeText}
                    disabled={
                      !uploadedResume ||
                      uploadedResume.status === "extracting" ||
                      isAnalyzingSkills
                    }
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                  >
                    {uploadedResume?.status === "extracting" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Extracting...</span>
                      </>
                    ) : (
                      <span>Extract &amp; Save PDF</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleAnalyzeMySkills}
                    disabled={
                      (!uploadedResume && !activeSavedResume) ||
                      uploadedResume?.status === "extracting" ||
                      isAnalyzingSkills ||
                      targetJobDescription.trim().length === 0
                    }
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                  >
                    {isAnalyzingSkills ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing Skills...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-[#22D3EE]" />
                        <span>Analyze My Skills</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {skillError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-4 py-3 text-xs font-medium text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                  <span>{skillError}</span>
                </div>
              )}

              {persistenceNotice && (
                <div
                  role={persistenceNotice.type === "error" ? "alert" : "status"}
                  className={`mt-4 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium ${
                    persistenceNotice.type === "error"
                      ? "border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                      : "border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D] dark:border-[#16A34A]/40 dark:bg-[#052E16]/50 dark:text-[#86EFAC]"
                  }`}
                >
                  {persistenceNotice.type === "error" ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                  )}
                  <span>{persistenceNotice.message}</span>
                </div>
              )}
            </div>
          </div>

          {/* Extracted Resume Text Preview */}
          {activePreviewResume &&
            (activePreviewResume.status === "success" ||
              activePreviewResume.status === "error") && (
              <div className="mt-8 border-t border-[#E2E8F0] pt-8 dark:border-[#334155]">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Extracted Resume Text Preview
                    </h3>
                    {activePreviewResume.status === "success" && (
                      <p className="mt-0.5 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                        {activePreviewResume.fileName} · {activePreviewResume.pageCount}{" "}
                        {activePreviewResume.pageCount === 1 ? "page" : "pages"} ·{" "}
                        {extractedWordCount} words · {activePreviewResume.extractedText.length}{" "}
                        characters
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    Raw text extracted from your PDF
                  </p>
                </div>

                {activePreviewResume.status === "error" ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 p-4 text-sm text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                    <span>{activePreviewResume.errorMessage}</span>
                  </div>
                ) : (
                  <pre className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 p-5 font-sans text-sm leading-relaxed text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF]">
                    {activePreviewResume.extractedText}
                  </pre>
                )}
              </div>
            )}
        </section>

        {/* Persistent Student History: My Resumes, Analysis History, and Saved Learning Roadmaps */}
        <section
          aria-labelledby="student-saved-history-heading"
          className="mt-10 space-y-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                Saved Personal Workspace
              </p>
              <h2
                id="student-saved-history-heading"
                className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
              >
                Your Saved Resumes, Reports &amp; Learning Roadmaps
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void loadStudentPersistence()}
              disabled={historyLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${historyLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh History</span>
            </button>
          </div>

          {historyError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-4 py-3 text-xs font-medium text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
              <span>{historyError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* My Resumes */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      My Resumes
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                      Reuse saved PDFs without re-uploading
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                  {savedResumes.length} saved
                </span>
              </div>

              {historyLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-20 animate-pulse rounded-lg bg-[#EDE9FE]/55 dark:bg-[#0F172A]"
                    />
                  ))}
                </div>
              ) : savedResumes.length === 0 ? (
                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  No resumes saved yet. Upload a PDF above and extract text or analyze skills to save it automatically.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {savedResumes.map((resume) => {
                    const isSelected = activeSavedResume?.id === resume.id;
                    const isConfirming = confirmDeleteResumeId === resume.id;
                    return (
                      <li
                        key={resume.id}
                        className={`rounded-lg border p-4 transition-colors duration-200 ${
                          isSelected
                            ? "border-[#7C3AED] bg-[#EDE9FE]/50 dark:border-[#22D3EE] dark:bg-[#0F172A]"
                            : "border-[#E2E8F0] bg-[#EDE9FE]/25 dark:border-[#334155] dark:bg-[#0F172A]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                              {resume.fileName}
                            </p>
                            <p className="mt-0.5 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                              {formatFileSize(resume.fileSize)} · {resume.pageCount}{" "}
                              {resume.pageCount === 1 ? "page" : "pages"}
                              {resume.detectedSkills.length > 0 &&
                                ` · ${resume.detectedSkills.length} skills extracted`}
                            </p>
                            {resume.createdAt && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#CBD5E1]">
                                <Clock className="h-3 w-3" />
                                <span>{resume.createdAt.toLocaleDateString()}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUseSavedResume(resume)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9]"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>Use for Analysis</span>
                          </button>

                          <button
                            type="button"
                            disabled={downloadingFileId === resume.storageFileId}
                            onClick={() => void handleDownloadSavedResume(resume)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                          >
                            {downloadingFileId === resume.storageFileId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>Download PDF</span>
                          </button>

                          {!isConfirming ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteResumeId(resume.id)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === resume.id}
                                onClick={() => void handleDeleteSavedResume(resume)}
                                className="inline-flex min-h-[32px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer hover:bg-[#B91C1C] disabled:opacity-60"
                              >
                                {deletingId === resume.id ? "Deleting..." : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteResumeId(null)}
                                className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Analysis History */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-7 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                <div className="flex items-center gap-2.5">
                  <History className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Analysis History
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                      Reopen previous skill-gap reports without re-uploading
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                  {savedAnalyses.length} reports
                </span>
              </div>

              {historyLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-20 animate-pulse rounded-lg bg-[#EDE9FE]/55 dark:bg-[#0F172A]"
                    />
                  ))}
                </div>
              ) : savedAnalyses.length === 0 ? (
                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  No skill-gap analyses saved yet. Run an analysis above to view your past scores and missing skills anytime.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {savedAnalyses.map((record) => {
                    const isActive = activeSavedAnalysisId === record.id;
                    const isConfirming = confirmDeleteAnalysisId === record.id;
                    return (
                      <li
                        key={record.id}
                        className={`rounded-lg border p-4 transition-colors duration-200 ${
                          isActive
                            ? "border-[#7C3AED] bg-[#EDE9FE]/50 dark:border-[#22D3EE] dark:bg-[#0F172A]"
                            : "border-[#E2E8F0] bg-[#EDE9FE]/25 dark:border-[#334155] dark:bg-[#0F172A]"
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                              {record.jobTitle}
                            </p>
                            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                              Resume: {record.resumeFileName}
                              {record.createdAt
                                ? ` · ${record.createdAt.toLocaleDateString()}`
                                : ""}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs tabular-nums">
                              <span className="font-bold text-[#7C3AED] dark:text-[#22D3EE]">
                                Match Score: {record.finalMatchScore} / 100
                              </span>
                              <span className="font-medium text-[#16A34A] dark:text-[#4ADE80]">
                                {record.analysisResult.matchingSkills.length} matched
                              </span>
                              <span className="font-medium text-[#B45309] dark:text-[#FCD34D]">
                                {record.analysisResult.notDetectedSkills.length} missing
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenSavedAnalysis(record, false)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9]"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>Open Report</span>
                            </button>

                            {!isConfirming ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAnalysisId(record.id)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === record.id}
                                  onClick={() => void handleDeleteSavedAnalysis(record)}
                                  className="inline-flex min-h-[32px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer hover:bg-[#B91C1C] disabled:opacity-60"
                                >
                                  {deletingId === record.id ? "Deleting..." : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAnalysisId(null)}
                                  className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Saved Learning Roadmaps */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Saved Learning Roadmaps
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    Personalised 3-stage roadmaps, verified learning resources, and saved task progress
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                {savedRoadmaps.length} roadmaps
              </span>
            </div>

            {historyLoading ? (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-28 animate-pulse rounded-lg bg-[#EDE9FE]/55 dark:bg-[#0F172A]"
                  />
                ))}
              </div>
            ) : savedRoadmaps.length === 0 ? (
              <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                Complete a resume skill analysis to save your personalised 3-stage learning roadmap and track checklist completion across sessions.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {savedRoadmaps.map((item) => {
                  const pct =
                    item.totalTasks > 0
                      ? Math.round((item.completedTasks / item.totalTasks) * 100)
                      : 0;
                  return (
                    <div
                      key={`roadmap-${item.analysis.id}`}
                      className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/30 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]"
                    >
                      <div>
                        <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {item.analysis.jobTitle}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#64748B] dark:text-[#CBD5E1]">
                          {item.analysis.resumeFileName} · {item.stagesCount} stages ·{" "}
                          {item.skillsCount} focus skills
                        </p>
                        {item.totalTasks > 0 && (
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="text-[#64748B] dark:text-[#CBD5E1]">
                                Checklist progress
                              </span>
                              <span className="font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                                {item.completedTasks} / {item.totalTasks} ({pct}%)
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]">
                              <div
                                className="h-full rounded-full bg-[#7C3AED] transition-all duration-300 dark:bg-[#22D3EE]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => handleOpenSavedAnalysis(item.analysis, true)}
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                        >
                          <Compass className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
                          <span>Open Roadmap</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* AI Skill Extraction & Match Scoring Results (Student Mode) */}
        {skillAnalysis && (
          <section
            ref={resultsSectionRef}
            aria-labelledby="student-skill-results-heading"
            className="mt-10 space-y-6"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                  Resume-to-Job Match &amp; Skill Analysis
                </p>
                <h2
                  id="student-skill-results-heading"
                  className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Your Resume Match Score &amp; Skill Comparison
                </h2>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#475569] tabular-nums dark:text-[#CBD5E1]">
                  <span className="font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Score: {skillAnalysis.scoreBreakdown.finalMatchScore} / 100
                  </span>
                  <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                    {skillAnalysis.matchingSkills.length} matched
                  </span>
                  <span className="font-semibold text-[#B45309] dark:text-[#FCD34D]">
                    {skillAnalysis.notDetectedSkills.length} not detected
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!skillAnalysis || !skillAnalysis.scoreBreakdown) {
                      setExportStatus({
                        type: "error",
                        message: "Complete your resume skill analysis before downloading a report.",
                      });
                      return;
                    }
                    try {
                      const fileName = downloadStudentPdfReport({
                        jobDescription: targetJobDescription,
                        resumeFileName:
                          activePreviewResume?.fileName ?? "Uploaded Resume.pdf",
                        skillAnalysis,
                        checkedTasks: roadmapChecklist,
                        analyzedAt: analyzedAt ?? new Date(),
                      });
                      setExportStatus({
                        type: "success",
                        message: `Downloaded ${fileName} with your scores, skill gap analysis, and verified learning roadmap links.`,
                      });
                    } catch {
                      setExportStatus({
                        type: "error",
                        message: "Unable to generate your PDF report right now. Please try again.",
                      });
                    }
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                >
                  <Download className="h-4 w-4 text-[#22D3EE]" />
                  <span>Download My Report (PDF)</span>
                </button>
              </div>
            </div>

            {exportStatus && (
              <div
                role={exportStatus.type === "error" ? "alert" : "status"}
                className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium ${
                  exportStatus.type === "error"
                    ? "border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                    : "border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D] dark:border-[#16A34A]/40 dark:bg-[#052E16]/50 dark:text-[#86EFAC]"
                }`}
              >
                {exportStatus.type === "error" ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                )}
                <span>{exportStatus.message}</span>
              </div>
            )}

            <FairnessDisclaimerBanner
              redactedCount={skillAnalysis.redactedSummary.redactedCount}
            />

            {/* Overall Score Card + 3 Component Progress Bars */}
            <ScoreBreakdownCard
              title="Overall Resume-to-Job Match Score"
              subtitle="Calculated from detected JD skills (50%), TF-IDF text similarity (30%), and experience/education fit (20%)"
              scoreBreakdown={skillAnalysis.scoreBreakdown}
            />

            {/* Contribution Chart & Resume Improvement Suggestions */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <StudentWeightedContributionChart
                  scoreBreakdown={skillAnalysis.scoreBreakdown}
                />
              </div>

              <div className="animate-enter stagger-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-6 dark:border-[#334155] dark:bg-[#1E293B]">
                <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                  <Compass className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Suggestions to Improve Your Resume
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                      Tailored recommendations based on the target Job Description
                    </p>
                  </div>
                </div>

                {skillAnalysis.backgroundFacts &&
                skillAnalysis.backgroundFacts.improvementSuggestions.length > 0 ? (
                  <ul className="mt-5 space-y-3 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                    {skillAnalysis.backgroundFacts.improvementSuggestions.map(
                      (suggestion, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                            0{idx + 1}.
                          </span>
                          <span>{suggestion}</span>
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <p className="mt-5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                    Review the “Not Detected in Resume” list below and ensure any relevant experience or projects you have are explicitly named.
                  </p>
                )}
              </div>
            </div>

            {/* Skill Gap Analysis Section */}
            <StudentSkillGapSection
              resumeSkills={skillAnalysis.resumeSkills}
              jobDescriptionSkills={skillAnalysis.jobDescriptionSkills}
              matchingSkills={skillAnalysis.matchingSkills}
              notDetectedSkills={skillAnalysis.notDetectedSkills}
              skillGapAnalysis={skillAnalysis.skillGapAnalysis}
            />

            {/* Personalised 3-Stage Career Improvement Roadmap */}
            {skillAnalysis.skillGapAnalysis && (
              <div id="student-career-roadmap" ref={roadmapSectionRef}>
                <CareerImprovementRoadmapSection
                  skillGapAnalysis={skillAnalysis.skillGapAnalysis}
                  analysisKey={analysisKey}
                  checkedMap={roadmapChecklist}
                  onToggleTask={(taskId) => {
                    const next = {
                      ...roadmapChecklist,
                      [taskId]: !roadmapChecklist[taskId],
                    };
                    syncRoadmapChecklist(next);
                  }}
                  onResetChecklist={() => syncRoadmapChecklist({})}
                />
              </div>
            )}

            {/* Matching vs Not Detected in Resume */}
            <ComparisonCardsGrid
              matchingSkills={skillAnalysis.matchingSkills}
              notDetectedSkills={skillAnalysis.notDetectedSkills}
            />

            {/* Categorized Breakdown of Resume Skills vs JD Skills */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <CategorizedSkillsCard
                title="Skills Detected in Your Resume"
                subtitle="Organized into the 6 core categories with supporting text from your PDF"
                skills={skillAnalysis.resumeSkills}
                emptyText="No skills were detected in your uploaded resume."
              />

              <CategorizedSkillsCard
                title="Skills Mentioned in Target Job Description"
                subtitle="Requirements extracted from the target Job Description you provided"
                skills={skillAnalysis.jobDescriptionSkills}
                accentTone="sky"
                emptyText="No explicit skills were detected in the target Job Description."
              />
            </div>
          </section>
        )}

        {/* How Students Identify Missing Skills & Improve Resumes */}
        <section aria-labelledby="skill-gap-guide-heading" className="mt-10">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2
                id="skill-gap-guide-heading"
                className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
              >
                How to Identify Missing Skills &amp; Improve Your Resume
              </h2>
              <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                Career Guide &amp; Sample Preview
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#475569] dark:text-[#CBD5E1]">
              Follow this three-step structure to evaluate your readiness for any target role, then explore an illustrative sample track below.
            </p>
          </div>

          {/* 3-Step Self-Review Method */}
          <div className="mt-6 grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="p-6">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                <span className="mr-1.5 text-[#7C3AED] dark:text-[#22D3EE]">01.</span>
                Map Role Requirements
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                Separate a job description into must-have technical skills, tools, and collaboration expectations so you know what recruiters screen for first.
              </p>
            </div>
            <div className="p-6">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                <span className="mr-1.5 text-[#7C3AED] dark:text-[#22D3EE]">02.</span>
                Spot Missing Evidence
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                Identify skills you have not learned yet—as well as skills you already know from coursework that are missing from your resume text.
              </p>
            </div>
            <div className="p-6">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                <span className="mr-1.5 text-[#7C3AED] dark:text-[#22D3EE]">03.</span>
                Refine Bullet Impact
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                Rewrite vague descriptions into clear action-and-outcome bullets using exact technical terms, testing tools, and measurable results.
              </p>
            </div>
          </div>

          {/* Interactive Sample Skill-Gap Preview */}
          <div className="mt-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-5 md:flex-row md:items-center md:justify-between dark:border-[#334155]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                  Illustrative Sample Data · Career Readiness Guide
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Interactive Role Readiness Checklist
                </h3>
              </div>

              {tracks.length > 0 && (
                <div
                  role="tablist"
                  aria-label="Select sample career track"
                  className="inline-flex flex-wrap rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 p-1 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]"
                >
                  {tracks.map((track) => (
                    <button
                      key={track.trackId}
                      type="button"
                      role="tab"
                      aria-selected={activeTrack?.trackId === track.trackId}
                      onClick={() => setActiveTrackId(track.trackId)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 ${
                        activeTrack?.trackId === track.trackId
                          ? "bg-[#7C3AED] text-[#FFFFFF]"
                          : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                      }`}
                    >
                      {track.trackName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
                {[1, 2, 3].map((col) => (
                  <div key={col} className="space-y-3">
                    <div className="h-4 w-36 animate-pulse rounded bg-[#E2E8F0] dark:bg-[#334155]" />
                    <div className="h-24 animate-pulse rounded-lg bg-[#EDE9FE]/45 dark:bg-[#0F172A]" />
                  </div>
                ))}
              </div>
            ) : activeTrack ? (
              <div className="mt-6">
                <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    Sample Target Role: {activeTrack.targetRole}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    Click checklist items below to self-audit your current resume
                  </p>
                </div>
                <p className="mb-6 max-w-3xl text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  {activeTrack.description}
                </p>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                  {/* Column 1: Core Role Expectations */}
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 p-5 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                    <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      Core Role Expectations
                    </h4>
                    <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                      {activeTrack.coreExpectations.map((item, idx) => {
                        const key = `${activeTrack.trackId}-exp-${idx}`;
                        const checked = Boolean(checkedItems[key]);
                        return (
                          <li key={key}>
                            <button
                              type="button"
                              onClick={() => toggleChecklistItem(key)}
                              className="flex w-full items-start gap-2.5 text-left cursor-pointer"
                            >
                              {checked ? (
                                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                              ) : (
                                <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]/60 dark:text-[#CBD5E1]/60" />
                              )}
                              <span
                                className={
                                  checked
                                    ? "line-through text-[#64748B]/55 dark:text-[#CBD5E1]/50"
                                    : "text-[#0F172A] dark:text-[#FFFFFF]"
                                }
                              >
                                {item}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Column 2: Example Missing Skills to Check */}
                  <div className="rounded-lg border border-[#7C3AED]/25 bg-[#EDE9FE]/60 p-5 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                    <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      Common Skill Gaps to Verify
                    </h4>
                    <ul className="mt-3 space-y-2.5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                      {activeTrack.sampleMissingSkills.map((item, idx) => {
                        const key = `${activeTrack.trackId}-gap-${idx}`;
                        const checked = Boolean(checkedItems[key]);
                        return (
                          <li key={key}>
                            <button
                              type="button"
                              onClick={() => toggleChecklistItem(key)}
                              className="flex w-full items-start gap-2.5 text-left cursor-pointer"
                            >
                              {checked ? (
                                <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                              ) : (
                                <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                              )}
                              <span
                                className={
                                  checked
                                    ? "line-through text-[#64748B]/55 dark:text-[#CBD5E1]/50"
                                    : "text-[#0F172A] dark:text-[#FFFFFF]"
                                }
                              >
                                {item}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Column 3: Actionable Resume Updates */}
                  <div className="rounded-lg border border-[#0F172A] bg-[#0F172A] p-5 text-[#FFFFFF] transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                    <h4 className="text-xs font-semibold text-[#22D3EE]">
                      Recommended Resume Improvements
                    </h4>
                    <ul className="mt-3 space-y-2.5 text-sm text-[#CBD5E1]">
                      {activeTrack.improvementActions.map((action, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="text-xs font-semibold text-[#A78BFA] tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span>{action}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-6 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                Sample career guide tracks are currently unavailable.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
