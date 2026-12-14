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
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  History,
  Info,
  Loader2,
  Lock,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type {
  RecruiterActivity,
  RecruiterSkillAnalysisResponse,
  SavedRecruiterCandidate,
  SavedRecruiterSession,
  UploadedResumeFile,
} from "../types";
import {
  extractTextFromPdfFile,
  formatFileSize,
  validatePdfFile,
} from "../utils/pdfExtractor";
import { detectCandidateNameFromText, redactPersonalInfo } from "../utils/piiSanitizer";
import {
  deleteRecruiterSessionRecord,
  downloadProtectedPdf,
  listRecruiterSessions,
  listSessionCandidates,
  loadRecentRecruiterCandidateHistory,
  saveRecruiterSessionWithCandidates,
  uploadProtectedPdf,
} from "../utils/persistenceService";
import {
  CandidateComparisonSection,
  FairnessDisclaimerBanner,
  ScoreBreakdownCard,
} from "./MatchScoreCards";
import {
  CategorizedSkillsCard,
  ComparisonCardsGrid,
} from "./SkillResultsView";
import { RecruiterSkillGapOverview } from "./RecruiterSkillGapOverview";
import {
  downloadRecruiterCsvReport,
  downloadRecruiterPdfReport,
} from "../utils/reportGenerators";

interface RecruiterDashboardProps {
  accessNotice?: string | null;
}

export function RecruiterDashboard({ accessNotice }: RecruiterDashboardProps) {
  const { userProfile, getIdToken, logout, authActionLoading } = useAuth();
  // Existing Sample Screening Activity state
  const [activities, setActivities] = useState<RecruiterActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Sample Preview" | "Sample Draft">(
    "all"
  );
  const [selectedActivity, setSelectedActivity] = useState<RecruiterActivity | null>(null);

  // Active Screening Input & Multi-PDF Extraction state
  const [jobDescription, setJobDescription] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedResumeFile[]>([]);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [expandedPreviews, setExpandedPreviews] = useState<Record<string, boolean>>({});

  // Persistent Recruiter History state
  const [savedSessions, setSavedSessions] = useState<SavedRecruiterSession[]>([]);
  const [candidateHistory, setCandidateHistory] = useState<
    Array<SavedRecruiterCandidate & { sessionTitle: string }>
  >([]);
  const [candidateHistorySearch, setCandidateHistorySearch] = useState("");
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [persistenceNotice, setPersistenceNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [reopeningSessionId, setReopeningSessionId] = useState<string | null>(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [savedCandidateMetaById, setSavedCandidateMetaById] = useState<
    Map<string, { fileName: string; detectedName: string | null; storageFileId: string }>
  >(new Map());

  // Gemini Skill Extraction & Scoring state
  const [isAnalyzingSkills, setIsAnalyzingSkills] = useState(false);
  const [skillError, setSkillError] = useState<string | null>(null);
  const [skillResults, setSkillResults] = useState<RecruiterSkillAnalysisResponse | null>(
    null
  );
  const [activeCandidateTab, setActiveCandidateTab] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [analyzedAt, setAnalyzedAt] = useState<Date | null>(null);
  const [exportStatus, setExportStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jdTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const workspaceSectionRef = useRef<HTMLElement | null>(null);
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  const loadRecruiterPersistence = useCallback(async () => {
    if (!userProfile?.uid) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const sessions = await listRecruiterSessions(userProfile.uid);
      setSavedSessions(sessions);
      const history = await loadRecentRecruiterCandidateHistory(
        userProfile.uid,
        sessions,
        8
      );
      setCandidateHistory(history);
    } catch (err) {
      const message =
        err instanceof Error && err.message.includes("Quota exceeded")
          ? "Daily free-tier database quota has been reached. Screening history will resume after quota resets."
          : "Unable to load your saved screening sessions and candidate history right now.";
      setHistoryError(message);
    } finally {
      setHistoryLoading(false);
    }
  }, [userProfile?.uid]);

  useEffect(() => {
    void loadRecruiterPersistence();
  }, [loadRecruiterPersistence]);

  useEffect(() => {
    let active = true;
    const loadDemoActivities = async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const token = await getIdToken();
        if (!token) {
          throw new Error("Please sign in to access recruiter workspace data.");
        }
        const res = await fetch("/api/demo/recruiter-activities", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || "Failed to load sample activity records.");
        }
        const data = (await res.json()) as { items?: RecruiterActivity[] };
        if (active && Array.isArray(data.items)) {
          setActivities(data.items);
          setSelectedActivity(data.items[0] ?? null);
        }
      } catch (err) {
        if (active) {
          setFetchError(
            err instanceof Error
              ? err.message
              : "Unable to load sample activity records from the server."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDemoActivities();
    return () => {
      active = false;
    };
  }, [getIdToken]);

  const filteredActivities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return activities.filter((item) => {
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const matchesQuery =
        !query ||
        item.roleTitle.toLowerCase().includes(query) ||
        item.department.toLowerCase().includes(query) ||
        item.targetLocation.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [activities, searchQuery, statusFilter]);

  const scrollToWorkspace = () => {
    workspaceSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      jdTextareaRef.current?.focus();
    }, 300);
  };

  const addCandidateFiles = (incomingFiles: FileList | File[]) => {
    setUploadNotice(null);
    setSkillError(null);
    const list = Array.from(incomingFiles);
    if (list.length === 0) return;

    const validEntries: UploadedResumeFile[] = [];
    const rejectedMessages: string[] = [];
    const maxAllowed = 25;

    for (const file of list) {
      if (uploadedFiles.length + validEntries.length >= maxAllowed) {
        rejectedMessages.push(
          `Up to ${maxAllowed} candidate PDFs can be screened per session.`
        );
        break;
      }

      const error = validatePdfFile(file);
      if (error) {
        rejectedMessages.push(error);
        continue;
      }

      const duplicate = uploadedFiles.some(
        (existing) =>
          existing.fileName === file.name && existing.fileSize === file.size
      );
      if (duplicate) {
        rejectedMessages.push(`"${file.name}" is already in your upload queue.`);
        continue;
      }

      validEntries.push({
        id: `rec-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        fileName: file.name,
        fileSize: file.size,
        status: "pending",
        extractedText: "",
        pageCount: 0,
        errorMessage: null,
      });
    }

    if (validEntries.length > 0) {
      setUploadedFiles((prev) => [...prev, ...validEntries]);
      setExpandedPreviews((prev) => {
        const next = { ...prev };
        for (const entry of validEntries) {
          next[entry.id] = true;
        }
        return next;
      });
    }

    if (rejectedMessages.length > 0) {
      setUploadNotice(rejectedMessages.join(" "));
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addCandidateFiles(event.target.files);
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
      addCandidateFiles(event.dataTransfer.files);
    }
  };

  const handleRemoveFile = (id: string) => {
    setUploadedFiles((prev) => prev.filter((item) => item.id !== id));
    setExpandedPreviews((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSkillResults((prev) => {
      if (!prev) return null;
      const remaining = prev.candidates.filter((c) => c.id !== id);
      return remaining.length === 0 ? null : { ...prev, candidates: remaining };
    });
    if (activeCandidateTab === id) {
      setActiveCandidateTab("all");
    }
    setUploadNotice(null);
    setSkillError(null);
    setExportStatus(null);
  };

  const handleClearAllFiles = () => {
    setUploadedFiles([]);
    setExpandedPreviews({});
    setSkillResults(null);
    setActiveSessionId(null);
    setSavedCandidateMetaById(new Map());
    setAnalyzedAt(null);
    setActiveCandidateTab("all");
    setUploadNotice(null);
    setSkillError(null);
    setExportStatus(null);
    setPersistenceNotice(null);
  };

  const handleStartNewScreeningSession = (prefillJd?: string) => {
    setJobDescription(typeof prefillJd === "string" ? prefillJd : "");
    setUploadedFiles([]);
    setExpandedPreviews({});
    setSkillResults(null);
    setActiveSessionId(null);
    setSavedCandidateMetaById(new Map());
    setAnalyzedAt(null);
    setActiveCandidateTab("all");
    setUploadNotice(null);
    setSkillError(null);
    setExportStatus(null);
    setPersistenceNotice(
      typeof prefillJd === "string"
        ? {
            type: "success",
            message:
              "Loaded saved Job Description into a new screening session. Upload candidate PDFs to begin.",
          }
        : null
    );
    scrollToWorkspace();
  };

  const runPdfExtractionForFiles = async (
    filesToProcess: UploadedResumeFile[]
  ): Promise<UploadedResumeFile[]> => {
    setIsExtracting(true);

    setUploadedFiles((prev) =>
      prev.map((item) =>
        filesToProcess.some((target) => target.id === item.id)
          ? { ...item, status: "extracting", errorMessage: null }
          : item
      )
    );

    const results = await Promise.all(
      filesToProcess.map(async (item): Promise<UploadedResumeFile> => {
        if (item.status === "success" && item.extractedText.trim().length > 0) {
          return item;
        }
        try {
          const output = await extractTextFromPdfFile(item.file);
          return {
            ...item,
            status: "success",
            extractedText: output.text,
            pageCount: output.pageCount,
            errorMessage: null,
          };
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : `Unable to read "${item.fileName}".`;
          return {
            ...item,
            status: "error",
            extractedText: "",
            pageCount: 0,
            errorMessage: message,
          };
        }
      })
    );

    const resultMap = new Map(results.map((r) => [r.id, r]));

    setUploadedFiles((prev) => prev.map((item) => resultMap.get(item.id) ?? item));
    setIsExtracting(false);
    return results;
  };

  const handleExtractResumeText = async () => {
    if (uploadedFiles.length === 0) {
      setUploadNotice("Please upload at least one PDF resume before extracting text.");
      return;
    }
    setUploadNotice(null);
    await runPdfExtractionForFiles(uploadedFiles);
  };

  const handleExtractSkills = async () => {
    setSkillError(null);
    setUploadNotice(null);
    setPersistenceNotice(null);

    if (!jobDescription.trim()) {
      setSkillError("Please paste a Job Description before extracting skills.");
      jdTextareaRef.current?.focus();
      return;
    }

    if (uploadedFiles.length === 0) {
      setSkillError("Please upload at least one PDF resume before extracting skills.");
      return;
    }

    if (uploadedFiles.length > 25) {
      setSkillError("Please screen up to 25 candidate PDFs in a single session.");
      return;
    }

    setIsAnalyzingSkills(true);

    try {
      // Ensure every uploaded PDF has extracted text first
      const needsExtraction = uploadedFiles.some((item) => item.status === "pending");
      const currentFiles = needsExtraction
        ? await runPdfExtractionForFiles(uploadedFiles)
        : uploadedFiles;

      const validResumes = currentFiles.filter(
        (item) => item.status === "success" && item.extractedText.trim().length > 0
      );

      if (validResumes.length === 0) {
        setSkillError(
          "None of the uploaded PDFs contain readable text. Please upload a valid text-based PDF resume."
        );
        return;
      }

      // Redact personal identifiers client-side prior to server transmission
      const sanitizedJd = redactPersonalInfo(jobDescription.trim(), false);
      const candidatePayloads = validResumes.map((item) => ({
        id: item.id,
        text: redactPersonalInfo(item.extractedText, true).sanitizedText,
      }));

      const token = await getIdToken();
      if (!token) {
        setSkillError("Your session expired. Please sign in again to extract skills.");
        return;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 90000);
      let response: Response;
      try {
        response = await fetch("/api/skills/recruiter", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            jobDescription: sanitizedJd.sanitizedText,
            candidates: candidatePayloads,
          }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const rawBody = await response.text();
      let data: Partial<RecruiterSkillAnalysisResponse> & { error?: string } = {};
      if (rawBody) {
        try {
          data = JSON.parse(rawBody) as Partial<RecruiterSkillAnalysisResponse> & {
            error?: string;
          };
        } catch {
          data = {};
        }
      }

      if (!response.ok || !data.jobDescriptionSkills || !data.candidates) {
        const fallbackHttpMessage =
          response.status === 504
            ? "The skill extraction request timed out. Please try again."
            : response.status === 503
            ? "The AI skill extraction service is temporarily experiencing high demand. Please wait a moment and try again."
            : !response.ok
            ? `Skill extraction service returned HTTP ${response.status}. Please try again.`
            : "Unable to extract skills right now. Please try again.";
        setSkillError(data.error ?? fallbackHttpMessage);
        return;
      }

      const redactedCount =
        data.redactedSummary?.redactedCount ?? sanitizedJd.redactedCount;

      // Upload valid candidate PDF files to secure storage (bounded concurrency of 4)
      const fileByLocalId = new Map(validResumes.map((f) => [f.id, f]));
      const storageIdsByLocalId = new Map<string, string>();

      for (let i = 0; i < validResumes.length; i += 4) {
        const chunk = validResumes.slice(i, i + 4);
        await Promise.all(
          chunk.map(async (item) => {
            try {
              const stored = await uploadProtectedPdf(
                item.file,
                token,
                "recruiter"
              );
              storageIdsByLocalId.set(item.id, stored.storageFileId);
            } catch {
              // Non-fatal fallback; candidate analysis metadata still saves cleanly
            }
          })
        );
      }

      let finalResponse: RecruiterSkillAnalysisResponse = {
        jobDescriptionSkills: data.jobDescriptionSkills,
        jdBackgroundRequirements: data.jdBackgroundRequirements,
        candidates: data.candidates,
        redactedSummary: {
          redactedCount,
        },
      };

      // Persist screening session & candidates atomically in Firestore
      if (userProfile?.uid) {
        try {
          const candidateInputs = data.candidates.map((cand, idx) => {
            const localFile = fileByLocalId.get(cand.id);
            const detectedName = localFile?.extractedText
              ? detectCandidateNameFromText(localFile.extractedText)
              : null;
            return {
              fileName: localFile?.fileName ?? `Candidate ${idx + 1}.pdf`,
              fileSize: localFile?.fileSize ?? 0,
              pageCount: localFile?.pageCount ?? 0,
              detectedName,
              storageFileId: storageIdsByLocalId.get(cand.id) ?? "",
              analysis: cand,
            };
          });

          const saved = await saveRecruiterSessionWithCandidates(userProfile.uid, {
            jobDescription: jobDescription.trim(),
            jobDescriptionSkills: data.jobDescriptionSkills,
            jdBackgroundRequirements: data.jdBackgroundRequirements,
            redactedCount,
            candidates: candidateInputs,
          });

          const metaMap = new Map<
            string,
            { fileName: string; detectedName: string | null; storageFileId: string }
          >();
          for (const savedCand of saved.candidates) {
            metaMap.set(savedCand.id, {
              fileName: savedCand.fileName,
              detectedName: savedCand.detectedName || null,
              storageFileId: savedCand.storageFileId,
            });
          }

          setSavedCandidateMetaById(metaMap);
          setActiveSessionId(saved.session.id);
          setSavedSessions((prev) => [saved.session, ...prev]);
          setCandidateHistory((prev) => [
            ...saved.candidates.map((cand) => ({
              ...cand,
              sessionTitle: saved.session.sessionTitle,
            })),
            ...prev,
          ]);

          finalResponse = {
            ...finalResponse,
            candidates: saved.candidates.map((c) => c.analysis),
          };

          setPersistenceNotice({
            type: "success",
            message: `Saved screening session "${saved.session.sessionTitle}" with ${saved.candidates.length} ranked ${
              saved.candidates.length === 1 ? "candidate" : "candidates"
            } and PDF resumes.`,
          });
        } catch (err) {
          setPersistenceNotice({
            type: "error",
            message:
              err instanceof Error
                ? err.message
                : "Screening completed, but saving to Screening History encountered an issue.",
          });
        }
      }

      setSkillResults(finalResponse);
      setAnalyzedAt(new Date());
      setExportStatus(null);
      setActiveCandidateTab("all");

      window.setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      console.error("Recruiter skill extraction request error:", err);
      if (err instanceof DOMException && err.name === "AbortError") {
        setSkillError("The skill extraction request timed out. Please try again.");
      } else {
        setSkillError("Network error while communicating with the skill extraction service.");
      }
    } finally {
      setIsAnalyzingSkills(false);
    }
  };

  const handleReopenSession = async (session: SavedRecruiterSession) => {
    if (!userProfile?.uid) return;
    setReopeningSessionId(session.id);
    setSkillError(null);
    setUploadNotice(null);
    setExportStatus(null);
    setPersistenceNotice(null);

    try {
      const candidates = await listSessionCandidates(userProfile.uid, session.id);
      const metaMap = new Map<
        string,
        { fileName: string; detectedName: string | null; storageFileId: string }
      >();
      for (const cand of candidates) {
        metaMap.set(cand.id, {
          fileName: cand.fileName,
          detectedName: cand.detectedName || null,
          storageFileId: cand.storageFileId,
        });
      }

      setJobDescription(session.jobDescription);
      setUploadedFiles([]);
      setExpandedPreviews({});
      setSavedCandidateMetaById(metaMap);
      setActiveSessionId(session.id);
      setSkillResults({
        jobDescriptionSkills: session.jobDescriptionSkills,
        jdBackgroundRequirements: session.jdBackgroundRequirements,
        candidates: candidates.map((c) => c.analysis),
        redactedSummary: {
          redactedCount: session.redactedCount,
        },
      });
      setAnalyzedAt(session.createdAt ?? new Date());
      setActiveCandidateTab("all");
      setPersistenceNotice({
        type: "success",
        message: `Reopened screening session "${session.sessionTitle}" (${candidates.length} saved candidates).`,
      });

      window.setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Unable to reopen this screening session right now.",
      });
    } finally {
      setReopeningSessionId(null);
    }
  };

  const handleDeleteSavedSession = async (session: SavedRecruiterSession) => {
    if (!userProfile?.uid) return;
    setDeletingSessionId(session.id);
    setPersistenceNotice(null);
    try {
      const token = (await getIdToken()) ?? "";
      await deleteRecruiterSessionRecord(userProfile.uid, session.id, token);
      setSavedSessions((prev) => prev.filter((s) => s.id !== session.id));
      setCandidateHistory((prev) => prev.filter((c) => c.sessionId !== session.id));
      if (activeSessionId === session.id) {
        setActiveSessionId(null);
        setSkillResults(null);
        setSavedCandidateMetaById(new Map());
        setAnalyzedAt(null);
      }
      setConfirmDeleteSessionId(null);
      setPersistenceNotice({
        type: "success",
        message: `Deleted screening session "${session.sessionTitle}" and its candidate PDFs.`,
      });
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Unable to delete this screening session right now.",
      });
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleDownloadCandidatePdf = async (
    storageFileId: string,
    fileName: string
  ) => {
    if (!storageFileId) return;
    setPersistenceNotice(null);
    setDownloadingFileId(storageFileId);
    try {
      const token = await getIdToken();
      if (!token) {
        setPersistenceNotice({
          type: "error",
          message: "Your session expired. Please sign in again to download PDFs.",
        });
        return;
      }
      await downloadProtectedPdf(storageFileId, fileName, token);
    } catch (err) {
      setPersistenceNotice({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Unable to download the candidate PDF file.",
      });
    } finally {
      setDownloadingFileId(null);
    }
  };

  const togglePreviewExpand = (id: string) => {
    setExpandedPreviews((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const processedFiles = uploadedFiles.filter(
    (item) => item.status === "success" || item.status === "error"
  );

  const candidateMetaById = useMemo(() => {
    const map = new Map<
      string,
      { fileName: string; detectedName: string | null; storageFileId?: string }
    >();
    for (const file of uploadedFiles) {
      map.set(file.id, {
        fileName: file.fileName,
        detectedName: file.extractedText
          ? detectCandidateNameFromText(file.extractedText)
          : null,
      });
    }
    for (const [id, meta] of savedCandidateMetaById.entries()) {
      map.set(id, meta);
    }
    return map;
  }, [uploadedFiles, savedCandidateMetaById]);

  const sortedCandidateRows = useMemo(() => {
    if (!skillResults) return [];
    const rows = skillResults.candidates.map((analysis, idx) => {
      const meta = candidateMetaById.get(analysis.id);
      return {
        analysis,
        fileName: meta?.fileName ?? `Candidate ${idx + 1}`,
        detectedName: meta?.detectedName ?? null,
        storageFileId: meta?.storageFileId ?? "",
      };
    });
    return rows.sort((a, b) => {
      const scoreA = a.analysis.scoreBreakdown?.finalMatchScore ?? -1;
      const scoreB = b.analysis.scoreBreakdown?.finalMatchScore ?? -1;
      return sortOrder === "desc" ? scoreB - scoreA : scoreA - scoreB;
    });
  }, [skillResults, candidateMetaById, sortOrder]);

  const displayedCandidates = useMemo(() => {
    if (activeCandidateTab === "all") return sortedCandidateRows;
    return sortedCandidateRows.filter((row) => row.analysis.id === activeCandidateTab);
  }, [sortedCandidateRows, activeCandidateTab]);

  const savedJobDescriptions = useMemo(() => {
    const seen = new Set<string>();
    const items: SavedRecruiterSession[] = [];
    for (const session of savedSessions) {
      const key = session.jobDescription.trim().toLowerCase().slice(0, 240);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      items.push(session);
    }
    return items;
  }, [savedSessions]);

  const filteredCandidateHistory = useMemo(() => {
    const q = candidateHistorySearch.trim().toLowerCase();
    if (!q) return candidateHistory;
    return candidateHistory.filter(
      (item) =>
        item.fileName.toLowerCase().includes(q) ||
        item.detectedName.toLowerCase().includes(q) ||
        item.sessionTitle.toLowerCase().includes(q)
    );
  }, [candidateHistory, candidateHistorySearch]);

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
              Recruiter Dashboard
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {userProfile && (
              <div className="text-right text-xs">
                <p className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  {userProfile.displayName} ·{" "}
                  <span className="text-[#7C3AED] dark:text-[#22D3EE]">Recruiter</span>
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
            Recruiter Mode · Screening Workspace
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0F172A] text-balance sm:text-3xl dark:text-[#FFFFFF]">
            Welcome to the Recruiter Dashboard
          </h1>
          <p className="mt-2.5 text-base text-[#475569] dark:text-[#CBD5E1]">
            Paste a job description, upload multiple candidate PDF resumes, extract readable text, and compare categorized skills with AI assistance.
          </p>
        </div>

        {/* Resume Screening Overview Card */}
        <section
          aria-labelledby="screening-card-heading"
          className="animate-enter stagger-1 mt-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/55 text-[#7C3AED] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#22D3EE]">
                  <FileText className="h-5 w-5" />
                </div>
                <h2
                  id="screening-card-heading"
                  className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Structured Resume Screening
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base dark:text-[#CBD5E1]">
                Compare multiple candidate resumes against a single job description. Extract text from uploaded PDFs locally, then use Gemini AI to classify required, matching, and not-detected skills per candidate with transparent weighted alignment metrics.
              </p>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={scrollToWorkspace}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] sm:w-auto"
              >
                <FolderPlus className="h-4 w-4" />
                <span>Start Resume Screening</span>
              </button>
            </div>
          </div>
        </section>

        {/* Functional Resume Screening Input, PDF Extraction & AI Skill Extraction */}
        <section
          id="recruiter-screening-workspace"
          ref={workspaceSectionRef}
          aria-labelledby="recruiter-upload-heading"
          className="animate-enter stagger-2 mt-8 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 md:flex-row md:items-center md:justify-between dark:border-[#334155]">
            <div>
              <h2
                id="recruiter-upload-heading"
                className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
              >
                Job Description &amp; Multi-Resume Upload
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                Enter your job description and upload multiple PDF resumes to extract text and compare skills per candidate.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-[#CBD5E1]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                <span>Saved to your account · Personal identifiers masked before AI analysis</span>
              </div>
              <button
                type="button"
                onClick={() => handleStartNewScreeningSession()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
              >
                <PlusCircle className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
                <span>Start New Screening Session</span>
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Job Description Input */}
            <div className="flex flex-col lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="recruiter-jd-input"
                  className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Job Description (JD)
                </label>
                {jobDescription.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setJobDescription("")}
                    className="text-xs font-medium text-[#64748B] cursor-pointer hover:text-[#7C3AED] dark:text-[#CBD5E1] dark:hover:text-[#22D3EE]"
                  >
                    Clear JD
                  </button>
                )}
              </div>
              <textarea
                id="recruiter-jd-input"
                ref={jdTextareaRef}
                rows={10}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job title, required technical skills, experience level, and responsibilities here..."
                className="mt-2 w-full flex-1 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 p-4 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#64748B]/70 transition-colors duration-200 focus:border-[#7C3AED] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/35 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:placeholder:text-[#CBD5E1]/50 dark:focus:border-[#22D3EE] dark:focus:bg-[#0F172A] dark:focus:ring-[#22D3EE]/30"
              />
              <div className="mt-2 flex items-center justify-between text-xs text-[#64748B] dark:text-[#CBD5E1]">
                <span>Automatically saved with your screening session</span>
                <span className="tabular-nums">
                  {jobDescription.length} characters
                </span>
              </div>
            </div>

            {/* Multi-PDF Upload & File Queue */}
            <div className="flex flex-col lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Candidate Resumes (PDF only)
                </span>
                {uploadedFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllFiles}
                    className="text-xs font-medium text-[#DC2626] cursor-pointer hover:underline dark:text-[#F87171]"
                  >
                    Remove All ({uploadedFiles.length})
                  </button>
                )}
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`mt-2 rounded-lg border-2 border-dashed p-6 text-center transition-colors duration-200 ${
                  isDragging
                    ? "border-[#7C3AED] bg-[#EDE9FE]/70 dark:border-[#22D3EE] dark:bg-[#22D3EE]/10"
                    : "border-[#E2E8F0] bg-[#EDE9FE]/35 hover:border-[#7C3AED]/60 dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#22D3EE]/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  onChange={handleFileInputChange}
                  className="sr-only"
                  aria-label="Upload multiple PDF resumes"
                />
                <UploadCloud className="mx-auto h-8 w-8 text-[#7C3AED] dark:text-[#22D3EE]" />
                <p className="mt-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                  Drag and drop up to 25 PDF resumes here
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  Only .pdf files up to 15 MB each are accepted
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                >
                  Browse PDF Files
                </button>
              </div>

              {uploadNotice && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs font-medium text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                  <span>{uploadNotice}</span>
                </div>
              )}

              {/* Uploaded Files List */}
              {uploadedFiles.length > 0 && (
                <ul
                  aria-label="Uploaded candidate PDF files"
                  className="mt-4 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]"
                >
                  {uploadedFiles.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                          <span className="truncate font-medium text-[#0F172A] dark:text-[#FFFFFF]">
                            {item.fileName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 pl-6 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                          <span className="tabular-nums">
                            {formatFileSize(item.fileSize)}
                          </span>
                          <span aria-hidden="true">·</span>
                          {item.status === "pending" && <span>Ready to extract</span>}
                          {item.status === "extracting" && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#7C3AED] dark:text-[#22D3EE]">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Extracting text...
                            </span>
                          )}
                          {item.status === "success" && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#16A34A] dark:text-[#4ADE80]">
                              <CheckCircle2 className="h-3 w-3" />
                              Extracted ({item.pageCount}{" "}
                              {item.pageCount === 1 ? "page" : "pages"})
                            </span>
                          )}
                          {item.status === "error" && (
                            <span className="font-medium text-[#DC2626] dark:text-[#F87171]">
                              Could not extract text
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveFile(item.id)}
                        aria-label={`Remove ${item.fileName}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#64748B] shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Action Buttons Bar */}
              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  {uploadedFiles.length === 0
                    ? "Upload one or more PDF resumes to begin."
                    : `${uploadedFiles.length} PDF ${
                        uploadedFiles.length === 1 ? "file" : "files"
                      } in queue · Redacted text sent to AI only when extracting skills`}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExtractResumeText}
                    disabled={isExtracting || isAnalyzingSkills || uploadedFiles.length === 0}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                  >
                    {isExtracting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Extracting...</span>
                      </>
                    ) : (
                      <span>Extract Resume Text</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleExtractSkills}
                    disabled={
                      isExtracting ||
                      isAnalyzingSkills ||
                      uploadedFiles.length === 0 ||
                      jobDescription.trim().length === 0
                    }
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                  >
                    {isAnalyzingSkills ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Extracting Skills...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-[#22D3EE]" />
                        <span>Extract Skills</span>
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

          {/* Extracted Text Previews (Each PDF Handled Separately) */}
          {processedFiles.length > 0 && (
            <div className="mt-8 border-t border-[#E2E8F0] pt-8 dark:border-[#334155]">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                  Extracted Resume Text Preview
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                  Each resume’s extracted PDF text is shown separately below
                </p>
              </div>

              <div className="mt-4 space-y-4">
                {processedFiles.map((item) => {
                  const isExpanded = expandedPreviews[item.id] ?? true;
                  return (
                    <article
                      key={item.id}
                      className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
                        <div className="min-w-0">
                          <h4 className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                            {item.fileName}
                          </h4>
                          <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                            {item.status === "success" ? (
                              <span className="tabular-nums">
                                {item.pageCount}{" "}
                                {item.pageCount === 1 ? "page" : "pages"} ·{" "}
                                {item.extractedText.length} characters extracted
                              </span>
                            ) : (
                              <span className="text-[#DC2626] dark:text-[#F87171]">
                                Extraction failed
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => togglePreviewExpand(item.id)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 px-3 py-1 text-xs font-medium text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE]"
                          >
                            {isExpanded ? (
                              <>
                                <span>Collapse</span>
                                <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                <span>Expand</span>
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveFile(item.id)}
                            aria-label={`Remove extracted preview for ${item.fileName}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-4">
                          {item.status === "error" ? (
                            <div
                              role="alert"
                              className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 p-3.5 text-sm text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                            >
                              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                              <span>{item.errorMessage}</span>
                            </div>
                          ) : (
                            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-4 font-sans text-sm leading-relaxed text-[#0F172A] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF]">
                              {item.extractedText}
                            </pre>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Persistent Recruiter History: My Screening Sessions, Saved Job Descriptions, Candidate History */}
        <section
          aria-labelledby="recruiter-saved-history-heading"
          className="mt-10 space-y-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                Saved Hiring Workspace
              </p>
              <h2
                id="recruiter-saved-history-heading"
                className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
              >
                Screening History, Saved Job Descriptions &amp; Candidates
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void loadRecruiterPersistence()}
                disabled={historyLoading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${historyLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh History</span>
              </button>

              <button
                type="button"
                onClick={() => handleStartNewScreeningSession()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9]"
              >
                <PlusCircle className="h-3.5 w-3.5 text-[#22D3EE]" />
                <span>Start New Screening Session</span>
              </button>
            </div>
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
            {/* My Screening Sessions */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-7 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                <div className="flex items-center gap-2.5">
                  <History className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      My Screening Sessions
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                      Reopen previous candidate rankings, breakdowns, and exports
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                  {savedSessions.length} sessions
                </span>
              </div>

              {historyLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-24 animate-pulse rounded-lg bg-[#EDE9FE]/55 dark:bg-[#0F172A]"
                    />
                  ))}
                </div>
              ) : savedSessions.length === 0 ? (
                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  No screening sessions saved yet. Paste a job description, upload candidate PDFs, and click Extract Skills to save your screening history automatically.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {savedSessions.map((session) => {
                    const isActive = activeSessionId === session.id;
                    const isReopening = reopeningSessionId === session.id;
                    const isConfirming = confirmDeleteSessionId === session.id;
                    return (
                      <li
                        key={session.id}
                        className={`rounded-lg border p-4 transition-colors duration-200 ${
                          isActive
                            ? "border-[#7C3AED] bg-[#EDE9FE]/50 dark:border-[#22D3EE] dark:bg-[#0F172A]"
                            : "border-[#E2E8F0] bg-[#EDE9FE]/25 dark:border-[#334155] dark:bg-[#0F172A]"
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                              {session.sessionTitle}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                              <span>
                                {session.candidateCount}{" "}
                                {session.candidateCount === 1
                                  ? "candidate"
                                  : "candidates"}
                              </span>
                              <span className="font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                                Top: {session.topScore}/100
                              </span>
                              <span>Avg: {session.averageScore}/100</span>
                              {session.createdAt && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {session.createdAt.toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isReopening}
                              onClick={() => void handleReopenSession(session)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] disabled:opacity-60"
                            >
                              {isReopening ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FolderOpen className="h-3.5 w-3.5" />
                              )}
                              <span>Reopen Session</span>
                            </button>

                            {!isConfirming ? (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSessionId(session.id)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-pointer transition-colors duration-200 hover:border-[#DC2626]/40 hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:border-[#DC2626]/50 dark:hover:bg-[#450A0A]/50 dark:hover:text-[#FCA5A5]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingSessionId === session.id}
                                  onClick={() => void handleDeleteSavedSession(session)}
                                  className="inline-flex min-h-[32px] items-center rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-[#FFFFFF] cursor-pointer hover:bg-[#B91C1C] disabled:opacity-60"
                                >
                                  {deletingSessionId === session.id
                                    ? "Deleting..."
                                    : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSessionId(null)}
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

            {/* Saved Job Descriptions */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                <div className="flex items-center gap-2.5">
                  <Briefcase className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      Saved Job Descriptions
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                      Reuse previous role criteria in new batches
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                  {savedJobDescriptions.length} saved
                </span>
              </div>

              {historyLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-24 animate-pulse rounded-lg bg-[#EDE9FE]/55 dark:bg-[#0F172A]"
                    />
                  ))}
                </div>
              ) : savedJobDescriptions.length === 0 ? (
                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  Job descriptions from your screening sessions will appear here for quick reuse.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {savedJobDescriptions.map((session) => (
                    <li
                      key={`jd-${session.id}`}
                      className="rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/25 p-4 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]"
                    >
                      <p className="truncate text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {session.sessionTitle}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                        {session.jobDescription}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                          {session.jobDescriptionSkills.length} extracted skills
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleStartNewScreeningSession(session.jobDescription)
                          }
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
                          <span>Use in New Screening</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Candidate History */}
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-6 sm:flex-row sm:items-center sm:justify-between dark:border-[#334155]">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#7C3AED] dark:text-[#22D3EE]" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                    Candidate History
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                    Previously analysed candidates across your saved screening sessions
                  </p>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#CBD5E1]" />
                <input
                  type="search"
                  value={candidateHistorySearch}
                  onChange={(e) => setCandidateHistorySearch(e.target.value)}
                  placeholder="Filter candidates or roles..."
                  aria-label="Filter candidate history"
                  className="min-h-[38px] w-full rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/30 pr-3 pl-9 text-xs text-[#0F172A] placeholder:text-[#64748B]/70 transition-colors duration-200 focus:border-[#7C3AED] focus:bg-[#FFFFFF] focus:outline-none sm:w-64 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:placeholder:text-[#CBD5E1]/50 dark:focus:border-[#22D3EE]"
                />
              </div>
            </div>

            {historyLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-12 animate-pulse rounded-lg bg-[#EDE9FE]/50 dark:bg-[#0F172A]"
                  />
                ))}
              </div>
            ) : filteredCandidateHistory.length === 0 ? (
              <div className="p-6 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                {candidateHistory.length === 0
                  ? "No candidate records saved yet. Run a resume screening batch above to archive ranked candidates."
                  : "No saved candidates match your filter query."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#EDE9FE]/45 font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                      <th className="px-5 py-3">Candidate</th>
                      <th className="px-4 py-3">Screening Session</th>
                      <th className="px-4 py-3 text-right">Rank</th>
                      <th className="px-4 py-3 text-right">Overall</th>
                      <th className="px-4 py-3 text-right">Skill / Text / Exp</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                    {filteredCandidateHistory.map((item) => {
                      const parentSession = savedSessions.find(
                        (s) => s.id === item.sessionId
                      );
                      return (
                        <tr
                          key={`${item.sessionId}-${item.id}`}
                          className="transition-colors duration-200 hover:bg-[#EDE9FE]/25 dark:hover:bg-[#0F172A]/60"
                        >
                          <td className="px-5 py-3">
                            <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                              {item.detectedName || item.fileName}
                            </div>
                            {item.detectedName && (
                              <div className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#CBD5E1]">
                                {item.fileName}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[#64748B] dark:text-[#CBD5E1]">
                            {item.sessionTitle}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-[#0F172A] tabular-nums dark:text-[#FFFFFF]">
                            #{item.rank}
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#7C3AED] tabular-nums dark:text-[#22D3EE]">
                            {item.finalMatchScore}%
                          </td>
                          <td className="px-4 py-3 text-right text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                            {item.skillMatchScore}% · {item.textSimilarityScore}% ·{" "}
                            {item.experienceEducationScore}%
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {item.storageFileId && (
                                <button
                                  type="button"
                                  disabled={downloadingFileId === item.storageFileId}
                                  onClick={() =>
                                    void handleDownloadCandidatePdf(
                                      item.storageFileId,
                                      item.fileName
                                    )
                                  }
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 font-semibold text-[#0F172A] cursor-pointer hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                                >
                                  {downloadingFileId === item.storageFileId ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Download className="h-3 w-3" />
                                  )}
                                  <span>PDF</span>
                                </button>
                              )}
                              {parentSession && (
                                <button
                                  type="button"
                                  onClick={() => void handleReopenSession(parentSession)}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#7C3AED] px-2.5 py-1 font-semibold text-[#FFFFFF] cursor-pointer hover:bg-[#6D28D9]"
                                >
                                  <span>Open Session</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* AI Skill Extraction & Match Scoring Results (Recruiter Mode) */}
        {skillResults && (
          <section
            ref={resultsSectionRef}
            aria-labelledby="recruiter-skill-results-heading"
            className="mt-10 space-y-6"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7C3AED] dark:text-[#A78BFA]">
                  Resume Matching &amp; Scoring Engine
                </p>
                <h2
                  id="recruiter-skill-results-heading"
                  className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Candidate Match Scores &amp; Skill Comparison
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!skillResults || sortedCandidateRows.length === 0) {
                      setExportStatus({
                        type: "error",
                        message: "Run skill extraction on at least one candidate resume before downloading a PDF report.",
                      });
                      return;
                    }
                    try {
                      const fileName = downloadRecruiterPdfReport({
                        jobDescription,
                        skillResults,
                        rows: sortedCandidateRows,
                        analyzedAt: analyzedAt ?? new Date(),
                      });
                      setExportStatus({
                        type: "success",
                        message: `Downloaded ${fileName} with candidate comparison table, scores, skills, strengths, and review areas.`,
                      });
                    } catch {
                      setExportStatus({
                        type: "error",
                        message: "Unable to generate the Recruiter PDF report right now. Please try again.",
                      });
                    }
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-[#FFFFFF] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
                >
                  <Download className="h-4 w-4 text-[#22D3EE]" />
                  <span>Download PDF Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!skillResults || sortedCandidateRows.length === 0) {
                      setExportStatus({
                        type: "error",
                        message: "Run skill extraction on at least one candidate resume before downloading a CSV report.",
                      });
                      return;
                    }
                    try {
                      const fileName = downloadRecruiterCsvReport({
                        jobDescription,
                        skillResults,
                        rows: sortedCandidateRows,
                        analyzedAt: analyzedAt ?? new Date(),
                      });
                      setExportStatus({
                        type: "success",
                        message: `Downloaded ${fileName} formatted for Microsoft Excel and Google Sheets.`,
                      });
                    } catch {
                      setExportStatus({
                        type: "error",
                        message: "Unable to generate the Recruiter CSV report right now. Please try again.",
                      });
                    }
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#7C3AED] dark:text-[#22D3EE]" />
                  <span>Download CSV Report</span>
                </button>
              </div>
            </div>

            {skillResults.candidates.length > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter candidate results"
                  className="inline-flex flex-wrap rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-1 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCandidateTab === "all"}
                    onClick={() => setActiveCandidateTab("all")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                      activeCandidateTab === "all"
                        ? "bg-[#7C3AED] text-[#FFFFFF]"
                        : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                    }`}
                  >
                    All Candidates ({skillResults.candidates.length})
                  </button>
                  {sortedCandidateRows.map((row) => (
                    <button
                      key={row.analysis.id}
                      type="button"
                      role="tab"
                      aria-selected={activeCandidateTab === row.analysis.id}
                      onClick={() => setActiveCandidateTab(row.analysis.id)}
                      className={`max-w-[180px] truncate rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors duration-200 ${
                        activeCandidateTab === row.analysis.id
                          ? "bg-[#7C3AED] text-[#FFFFFF]"
                          : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                      }`}
                    >
                      {row.detectedName ?? row.fileName}
                    </button>
                  ))}
                </div>
              </div>
            )}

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
              redactedCount={skillResults.redactedSummary.redactedCount}
            />

            {/* Sortable Candidate Comparison Table & Weighted Comparison Chart */}
            <CandidateComparisonSection
              rows={sortedCandidateRows}
              sortOrder={sortOrder}
              onToggleSort={() =>
                setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
              }
              onSelectCandidate={(id) => setActiveCandidateTab(id)}
            />

            {/* Candidate Skill Gap Overview */}
            <RecruiterSkillGapOverview
              rows={displayedCandidates}
              totalRequiredSkills={skillResults.jobDescriptionSkills.length}
            />

            {/* Required JD Skills */}
            <CategorizedSkillsCard
              title="Required Skills from Job Description"
              subtitle="Categorized requirements extracted directly from your Job Description"
              skills={skillResults.jobDescriptionSkills}
              accentTone="sky"
              emptyText="No explicit skills were detected in the Job Description."
            />

            {/* Per-Candidate Detailed Breakdown Cards */}
            <div className="space-y-8">
              {displayedCandidates.map((row) => {
                const cand = row.analysis;
                const displayHeading = row.detectedName ?? row.fileName;
                return (
                  <div
                    key={cand.id}
                    className="animate-enter space-y-6 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 sm:p-7 dark:border-[#334155] dark:bg-[#1E293B]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                      <div>
                        <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                          {row.detectedName
                            ? `Candidate Name Detected: ${row.detectedName} · ${row.fileName}`
                            : `Candidate File: ${row.fileName} · Name not detected`}
                        </p>
                        <h3 className="mt-0.5 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                          {displayHeading}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                        {cand.scoreBreakdown && (
                          <span className="font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                            Score: {cand.scoreBreakdown.finalMatchScore} / 100
                          </span>
                        )}
                        <span className="font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                          {cand.matchingSkills.length} matching
                        </span>
                        <span className="font-semibold text-[#B45309] dark:text-[#FCD34D]">
                          {cand.notDetectedSkills.length} not detected
                        </span>
                        {row.storageFileId && (
                          <button
                            type="button"
                            disabled={downloadingFileId === row.storageFileId}
                            onClick={() =>
                              void handleDownloadCandidatePdf(
                                row.storageFileId,
                                row.fileName
                              )
                            }
                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#0F172A] cursor-pointer transition-colors duration-200 hover:border-[#7C3AED] hover:text-[#7C3AED] disabled:opacity-60 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE] dark:hover:text-[#22D3EE]"
                          >
                            {downloadingFileId === row.storageFileId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#22D3EE]" />
                            )}
                            <span>Download Resume PDF</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {cand.error ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/10 p-4 text-sm text-[#DC2626] dark:border-[#DC2626]/40 dark:bg-[#450A0A]/50 dark:text-[#FCA5A5]"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                        <span>{cand.error}</span>
                      </div>
                    ) : (
                      <>
                        {cand.scoreBreakdown && (
                          <ScoreBreakdownCard
                            title={`Match Score Breakdown — ${displayHeading}`}
                            subtitle="Calculated from detected skills, TF-IDF cosine similarity, and explicit background evidence"
                            scoreBreakdown={cand.scoreBreakdown}
                          />
                        )}

                        {/* Strengths & Areas Needing Further Review */}
                        {cand.backgroundFacts && (
                          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                            <div className="rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/35 p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                              <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                                Strengths Relevant to the Job Description
                              </h4>
                              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                                Grounded in extracted resume evidence
                              </p>
                              {cand.backgroundFacts.strengths.length > 0 ? (
                                <ul className="mt-4 space-y-2 text-sm text-[#475569] dark:text-[#CBD5E1]">
                                  {cand.backgroundFacts.strengths.map((item, idx) => (
                                    <li key={idx} className="flex items-start gap-2.5">
                                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                                  Insufficient explicit strengths highlighted.
                                </p>
                              )}
                            </div>

                            <div className="rounded-xl border border-[#E2E8F0] bg-[#EDE9FE]/35 p-6 transition-colors duration-200 dark:border-[#334155] dark:bg-[#0F172A]">
                              <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                                Areas Needing Further Human Review
                              </h4>
                              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                                Items to verify during recruiter screening or interview
                              </p>
                              {cand.backgroundFacts.reviewAreas.length > 0 ? (
                                <ul className="mt-4 space-y-2 text-sm text-[#475569] dark:text-[#CBD5E1]">
                                  {cand.backgroundFacts.reviewAreas.map((item, idx) => (
                                    <li key={idx} className="flex items-start gap-2.5">
                                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED] dark:text-[#22D3EE]" />
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-4 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                                  No additional review flags noted.
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        <ComparisonCardsGrid
                          matchingSkills={cand.matchingSkills}
                          notDetectedSkills={cand.notDetectedSkills}
                        />
                        <CategorizedSkillsCard
                          title={`Detected Skills in ${displayHeading}`}
                          subtitle="All skills extracted from this resume, organized by category with supporting text"
                          skills={cand.detectedSkills}
                          emptyText="No skills were detected in this resume."
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recent Screening Activity (Clearly Labelled Sample Data) */}
        <section aria-labelledby="recent-activity-heading" className="mt-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2
                  id="recent-activity-heading"
                  className="font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]"
                >
                  Recent Screening Activity
                </h2>
                <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                  Sample Data · Stage 1 Preview
                </span>
              </div>
              <p className="mt-1 text-sm text-[#475569] dark:text-[#CBD5E1]">
                Demonstration roles showing how active screening batches are organized. Select any row to inspect details.
              </p>
            </div>

            {/* Search & Segmented Filter */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#CBD5E1]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sample roles..."
                  aria-label="Search sample screening activity"
                  className="min-h-[40px] w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-[#64748B]/70 transition-colors duration-200 focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#22D3EE]/35 sm:w-56 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#FFFFFF] dark:placeholder:text-[#CBD5E1]/50 dark:focus:border-[#22D3EE] dark:focus:ring-[#22D3EE]/30"
                />
              </div>

              <div
                role="tablist"
                aria-label="Filter screening status"
                className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-1 transition-colors duration-200 dark:border-[#334155] dark:bg-[#1E293B]"
              >
                {(["all", "Sample Preview", "Sample Draft"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 ${
                      statusFilter === tab
                        ? "bg-[#7C3AED] text-[#FFFFFF]"
                        : "text-[#64748B] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]"
                    }`}
                  >
                    {tab === "all" ? "All" : tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Activity Table */}
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] transition-colors duration-200 lg:col-span-7 dark:border-[#334155] dark:bg-[#1E293B]">
              {loading ? (
                <div className="divide-y divide-[#E2E8F0] p-4 dark:divide-[#334155]">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="flex items-center justify-between py-3.5">
                      <div className="space-y-2">
                        <div className="h-4 w-44 animate-pulse rounded bg-[#E2E8F0] dark:bg-[#334155]" />
                        <div className="h-3 w-32 animate-pulse rounded bg-[#EDE9FE] dark:bg-[#0F172A]" />
                      </div>
                      <div className="h-4 w-20 animate-pulse rounded bg-[#EDE9FE] dark:bg-[#0F172A]" />
                    </div>
                  ))}
                </div>
              ) : fetchError ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-medium text-[#DC2626] dark:text-[#F87171]">
                    {fetchError}
                  </p>
                </div>
              ) : filteredActivities.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="font-display text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                    No matching sample roles
                  </p>
                  <p className="mt-1 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                    Adjust your search filter to view sample screening records.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                    }}
                    className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/45 px-4 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer hover:border-[#7C3AED] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#FFFFFF] dark:hover:border-[#22D3EE]"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#EDE9FE]/50 text-xs font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                        <th className="px-5 py-3.5">Sample Role</th>
                        <th className="px-4 py-3.5 text-right">Resumes</th>
                        <th className="px-4 py-3.5">Updated</th>
                        <th className="px-5 py-3.5 text-right">Stage Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                      {filteredActivities.map((item) => {
                        const isSelected = selectedActivity?.id === item.id;
                        return (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedActivity(item)}
                            className={`cursor-pointer transition-colors duration-200 ${
                              isSelected
                                ? "bg-[#EDE9FE]/65 dark:bg-[#0F172A]"
                                : "hover:bg-[#EDE9FE]/35 dark:hover:bg-[#0F172A]/60"
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                                {item.roleTitle}
                              </div>
                              <div className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                                {item.department} · {item.targetLocation}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs text-[#64748B] tabular-nums dark:text-[#CBD5E1]">
                              {item.resumeCount}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-[#64748B] tabular-nums whitespace-nowrap dark:text-[#CBD5E1]">
                              {item.updatedAt}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                                  item.status === "Sample Preview"
                                    ? "text-[#7C3AED] dark:text-[#22D3EE]"
                                    : "text-[#64748B] dark:text-[#CBD5E1]"
                                }`}
                              >
                                {item.status}
                                <ChevronRight className="h-3.5 w-3.5" />
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Selected Sample Detail Panel */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 transition-colors duration-200 lg:col-span-5 dark:border-[#334155] dark:bg-[#1E293B]">
              {selectedActivity ? (
                <div>
                  <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
                    <div>
                      <p className="text-xs font-semibold text-[#7C3AED] dark:text-[#22D3EE]">
                        Sample Batch Detail · {selectedActivity.status}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                        {selectedActivity.roleTitle}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        {selectedActivity.department} · {selectedActivity.targetLocation}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      Job Description Scope
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                      {selectedActivity.jobSummary}
                    </p>
                  </div>

                  <div className="mt-5">
                    <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                      Target Criteria Checklist
                    </h4>
                    <ul className="mt-2 space-y-1.5 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                      {selectedActivity.keyCriteria.map((criterion) => (
                        <li key={criterion} className="flex items-center gap-2">
                          <span
                            className="font-bold text-[#7C3AED] dark:text-[#22D3EE]"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span>{criterion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 border-t border-[#E2E8F0] pt-4 dark:border-[#334155]">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                        Sample Candidate Slots
                      </h4>
                      <span className="text-xs text-[#64748B] dark:text-[#CBD5E1]">
                        No AI score assigned yet
                      </span>
                    </div>
                    <ul className="mt-3 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#EDE9FE]/35 transition-colors duration-200 dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A]">
                      {selectedActivity.sampleApplicants.map((applicant) => (
                        <li key={applicant.label} className="px-3.5 py-2.5 text-xs">
                          <div className="font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                            {applicant.label}
                          </div>
                          <div className="mt-0.5 text-[#64748B] dark:text-[#CBD5E1]">
                            {applicant.background} · {applicant.note}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[220px] items-center justify-center text-sm text-[#64748B] dark:text-[#CBD5E1]">
                  Select a sample role from the table to view details.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
