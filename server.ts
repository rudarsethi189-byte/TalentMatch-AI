import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
  GeminiServiceError,
  analyzeStudentJdAndResume,
  extractAndCompareResumeFacts,
  extractJobDescriptionAnalysis,
  generateStudentSkillGapAndRoadmap,
} from "./server/geminiSkills.ts";
import {
  buildMatchScoreBreakdown,
  computeTfIdfBatchSimilarity,
} from "./server/scoringEngine.ts";
import {
  FileStorageError,
  MAX_PDF_BYTES,
  batchDeleteProtectedPdfs,
  deleteProtectedPdf,
  readProtectedPdf,
  sanitizeDownloadFilename,
  saveProtectedPdf,
} from "./server/fileStorage.ts";
import { redactPersonalInfo } from "./src/utils/piiSanitizer.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseConfigFile {
  projectId: string;
  firestoreDatabaseId?: string;
}

const firebaseConfigPath = path.resolve(__dirname, "firebase-applet-config.json");
const firebaseConfig: FirebaseConfigFile = JSON.parse(
  fs.readFileSync(firebaseConfigPath, "utf-8")
);

const firebaseAdminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const firebaseAdminAuth = getAuth(firebaseAdminApp);

type AppRole = "student" | "recruiter";

async function fetchVerifiedUserRole(uid: string, idToken: string): Promise<AppRole | null> {
  const databaseId = firebaseConfig.firestoreDatabaseId || "(default)";
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/users/${encodeURIComponent(uid)}`;

  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Firestore role lookup failed with HTTP ${response.status}`);
  }

  const docJson = (await response.json()) as {
    fields?: {
      role?: { stringValue?: string };
    };
  };
  const roleValue = docJson.fields?.role?.stringValue;
  return roleValue === "student" || roleValue === "recruiter" ? roleValue : null;
}

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    role: AppRole;
  };
}

async function verifyRequestUser(
  req: Request,
  res: Response
): Promise<{ uid: string; role: AppRole } | null> {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: "Authentication required. Please log in to access this workspace.",
    });
    return null;
  }

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({
      error: "Missing authentication token. Please sign in again.",
    });
    return null;
  }

  let decoded;
  try {
    decoded = await firebaseAdminAuth.verifyIdToken(idToken);
  } catch (err) {
    console.error("[Auth] verifyIdToken failed:", err instanceof Error ? err.message : err);
    res.status(401).json({
      error: "Your authentication session is invalid or expired. Please sign in again.",
    });
    return null;
  }

  if (!decoded.uid || decoded.email_verified !== true) {
    res.status(403).json({
      error: "A verified Google account is required to access this workspace.",
    });
    return null;
  }

  let userRole: AppRole | null = null;
  try {
    userRole = await fetchVerifiedUserRole(decoded.uid, idToken);
  } catch (err) {
    console.error("[Auth] fetchVerifiedUserRole failed:", err instanceof Error ? err.message : err);
    res.status(503).json({
      error: "Unable to verify your workspace role right now. Please try again.",
    });
    return null;
  }

  if (!userRole) {
    res.status(403).json({
      error: "Account setup is incomplete. Please select your workspace role first.",
    });
    return null;
  }

  return { uid: decoded.uid, role: userRole };
}

function requireAuthenticatedUser() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const verified = await verifyRequestUser(req, res);
      if (!verified) return;
      req.authUser = verified;
      next();
    } catch (err) {
      console.error("[Auth] Unexpected auth error:", err);
      res.status(500).json({
        error: "Authentication check failed unexpectedly. Please sign in again.",
      });
    }
  };
}

function requireFirebaseRole(requiredRole: AppRole) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const verified = await verifyRequestUser(req, res);
      if (!verified) return;

      if (verified.role !== requiredRole) {
        res.status(403).json({
          error: `Access denied. This action requires a ${
            requiredRole === "recruiter" ? "Recruiter" : "Student"
          } account.`,
        });
        return;
      }

      req.authUser = verified;
      next();
    } catch (err) {
      console.error("[Auth] Unexpected role check error:", err);
      res.status(500).json({
        error: "Role verification failed unexpectedly. Please sign in again.",
      });
    }
  };
}

const SAMPLE_RECRUITER_ACTIVITIES = [
  {
    id: "sample-rec-01",
    roleTitle: "Frontend Engineering Intern",
    department: "Product Engineering",
    targetLocation: "Hybrid · San Francisco",
    resumeCount: 18,
    updatedAt: "2026-12-03",
    status: "Sample Preview",
    jobSummary:
      "Compare candidate portfolios for React, TypeScript, accessible component structure, and REST API integration.",
    keyCriteria: ["React & TypeScript", "Responsive CSS Layouts", "Git Workflow", "UI Accessibility"],
    sampleApplicants: [
      { label: "Sample Candidate A", background: "B.S. Computer Science · Class of 2027", note: "Awaiting Stage 2 resume parsing" },
      { label: "Sample Candidate B", background: "Full-Stack Bootcamp Graduate", note: "Awaiting Stage 2 resume parsing" },
      { label: "Sample Candidate C", background: "Software Engineering Co-op", note: "Awaiting Stage 2 resume parsing" },
    ],
  },
  {
    id: "sample-rec-02",
    roleTitle: "Junior Data Analyst",
    department: "Business Intelligence",
    targetLocation: "Remote · North America",
    resumeCount: 24,
    updatedAt: "2026-12-01",
    status: "Sample Draft",
    jobSummary:
      "Evaluate entry-level analysts on SQL querying, spreadsheet modeling, dashboard storytelling, and Python data cleaning.",
    keyCriteria: ["SQL Joins & Aggregations", "Python (Pandas)", "Data Visualization", "Statistical Reporting"],
    sampleApplicants: [
      { label: "Sample Candidate D", background: "B.A. Economics & Statistics", note: "Awaiting Stage 2 resume parsing" },
      { label: "Sample Candidate E", background: "M.S. Information Systems", note: "Awaiting Stage 2 resume parsing" },
    ],
  },
  {
    id: "sample-rec-03",
    roleTitle: "Associate Product Designer",
    department: "Design Systems",
    targetLocation: "On-site · New York",
    resumeCount: 12,
    updatedAt: "2026-11-28",
    status: "Sample Preview",
    jobSummary:
      "Screen product design resumes for user research documentation, wireframe clarity, design tokens, and cross-team handoff.",
    keyCriteria: ["User Flows & Wireframing", "Component Libraries", "Usability Testing", "Design Documentation"],
    sampleApplicants: [
      { label: "Sample Candidate F", background: "B.F.A. Interaction Design", note: "Awaiting Stage 2 resume parsing" },
      { label: "Sample Candidate G", background: "HCI Research Assistant", note: "Awaiting Stage 2 resume parsing" },
    ],
  },
  {
    id: "sample-rec-04",
    roleTitle: "Cloud Operations Associate",
    department: "Platform Infrastructure",
    targetLocation: "Hybrid · Austin",
    resumeCount: 9,
    updatedAt: "2026-11-24",
    status: "Sample Draft",
    jobSummary:
      "Review infrastructure resumes against Linux fundamentals, container workflows, CI/CD pipelines, and incident documentation.",
    keyCriteria: ["Linux & Networking", "Docker Basics", "CI/CD Pipelines", "Monitoring Concepts"],
    sampleApplicants: [
      { label: "Sample Candidate H", background: "Information Technology Senior", note: "Awaiting Stage 2 resume parsing" },
    ],
  },
];

const SAMPLE_STUDENT_GUIDES = [
  {
    trackId: "swe",
    trackName: "Software Engineering",
    targetRole: "Junior Full-Stack Developer",
    description:
      "Example structure showing how TalentMatch AI organizes core role requirements alongside resume gaps you can address before applying.",
    coreExpectations: [
      "Component-driven frontend architecture (React or Vue)",
      "Server-side API design with relational or document storage",
      "Automated unit or integration test coverage",
      "Clear project outcomes showing latency, scale, or user adoption",
    ],
    sampleMissingSkills: [
      "REST error handling & input validation examples",
      "PostgreSQL schema design or query indexing keywords",
      "Unit testing framework mentions (Vitest or Jest)",
    ],
    improvementActions: [
      "Add one quantified technical outcome to each capstone project bullet.",
      "List specific testing tools and API protocols in your technical skills section.",
      "Include a public repository link demonstrating clean modular code.",
    ],
  },
  {
    trackId: "data",
    trackName: "Data & Analytics",
    targetRole: "Entry-Level Data Analyst",
    description:
      "Illustrative checklist showing how analytical resumes are compared against hiring requirements for entry-level data teams.",
    coreExpectations: [
      "Structured SQL querying across multi-table datasets",
      "Data cleaning and exploratory analysis in Python or R",
      "Executive-ready dashboard design (Tableau, Power BI, or Looker)",
      "Clear business framing of analytical findings",
    ],
    sampleMissingSkills: [
      "Window functions and CTE usage in SQL project descriptions",
      "Data validation or anomaly detection workflow examples",
      "Stakeholder impact summary (decisions informed by analysis)",
    ],
    improvementActions: [
      "Specify dataset size and business question answered in every project summary.",
      "Move core querying and visualization tools near the top of your resume.",
      "Replace generic course names with concrete analytical deliverables.",
    ],
  },
  {
    trackId: "product",
    trackName: "Product & UX",
    targetRole: "Associate Product Manager / UX",
    description:
      "Sample framework illustrating how product and design candidates align user research evidence with job description priorities.",
    coreExpectations: [
      "Structured problem framing and user interview synthesis",
      "Prioritization frameworks and cross-functional roadmap delivery",
      "Usability testing metrics and iteration documentation",
      "Clear articulation of trade-offs made during product launches",
    ],
    sampleMissingSkills: [
      "Post-launch measurement metrics (task completion or retention)",
      "Cross-functional collaboration with engineering or QA teams",
      "Accessibility standards compliance in design handoffs",
    ],
    improvementActions: [
      "Pair every case study link with a 1-sentence problem and outcome summary.",
      "Highlight how user feedback directly changed a feature decision.",
      "Verify that terminology matches the target job description wording.",
    ],
  },
];

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";
  const PORT = isProd ? Number(process.env.PORT) || 3000 : 3000;

  app.use(express.json({ limit: "10mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      stage: "stage-1-structure-preview",
      timestamp: new Date().toISOString(),
    });
  });

  app.get(
    "/api/demo/recruiter-activities",
    requireFirebaseRole("recruiter"),
    (_req, res) => {
      res.json({
        isSampleData: true,
        note: "Sample Stage 1 demonstration records. Live PDF resume parsing will be integrated in Stage 2.",
        items: SAMPLE_RECRUITER_ACTIVITIES,
      });
    }
  );

  app.get(
    "/api/demo/student-guides",
    requireFirebaseRole("student"),
    (_req, res) => {
      res.json({
        isSampleData: true,
        note: "Illustrative Stage 1 skill-gap guidance examples. Live resume analysis will be integrated in Stage 2.",
        tracks: SAMPLE_STUDENT_GUIDES,
      });
    }
  );

  app.post("/api/contact", (req, res) => {
    const body = req.body as {
      name?: string;
      email?: string;
      role?: string;
      message?: string;
    };

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const role = typeof body?.role === "string" ? body.role.trim() : "General";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!name || !email || !email.includes("@") || !message) {
      res.status(400).json({
        ok: false,
        error: "Please provide your name, a valid email address, and a message.",
      });
      return;
    }

    res.json({
      ok: true,
      receivedAt: new Date().toISOString(),
      confirmation: `Thank you, ${name}. Your ${role.toLowerCase()} inquiry has been recorded for the TalentMatch AI team.`,
    });
  });

  app.post(
    "/api/files/upload",
    requireAuthenticatedUser(),
    express.raw({ type: "application/pdf", limit: MAX_PDF_BYTES }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const authUser = req.authUser;
        if (!authUser) {
          res.status(401).json({ error: "Authentication required." });
          return;
        }

        const requestedScope = req.header("x-workspace-scope")?.trim();
        if (
          requestedScope &&
          requestedScope !== "student" &&
          requestedScope !== "recruiter"
        ) {
          res.status(400).json({ error: "Invalid workspace scope." });
          return;
        }
        if (requestedScope && requestedScope !== authUser.role) {
          res.status(403).json({
            error: "Workspace scope does not match your account role.",
          });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({
            error: "Please upload a valid PDF file with Content-Type application/pdf.",
          });
          return;
        }

        const stored = await saveProtectedPdf(authUser.uid, req.body);
        res.status(201).json(stored);
      } catch (err) {
        if (err instanceof FileStorageError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: "Unable to save the uploaded PDF resume right now.",
        });
      }
    }
  );

  app.post(
    "/api/files/batch-delete",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const authUser = req.authUser;
        if (!authUser) {
          res.status(401).json({ error: "Authentication required." });
          return;
        }
        const body = req.body as { fileIds?: unknown };
        const fileIds = Array.isArray(body?.fileIds)
          ? body.fileIds
              .filter((item): item is string => typeof item === "string")
              .slice(0, 200)
          : [];
        const result = await batchDeleteProtectedPdfs(authUser.uid, fileIds);
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof FileStorageError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Unable to delete stored PDF files." });
      }
    }
  );

  app.get(
    "/api/files/:fileId",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const authUser = req.authUser;
        if (!authUser) {
          res.status(401).json({ error: "Authentication required." });
          return;
        }
        const fileId = Array.isArray(req.params.fileId)
          ? req.params.fileId[0]
          : req.params.fileId;
        const rawFilename =
          typeof req.query.filename === "string" ? req.query.filename : undefined;
        const safeFilename = sanitizeDownloadFilename(rawFilename);
        const pdfBuffer = await readProtectedPdf(authUser.uid, fileId);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${safeFilename}"`
        );
        res.send(pdfBuffer);
      } catch (err) {
        if (err instanceof FileStorageError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Unable to retrieve the requested PDF." });
      }
    }
  );

  app.delete(
    "/api/files/:fileId",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const authUser = req.authUser;
        if (!authUser) {
          res.status(401).json({ error: "Authentication required." });
          return;
        }
        const fileId = Array.isArray(req.params.fileId)
          ? req.params.fileId[0]
          : req.params.fileId;
        const deleted = await deleteProtectedPdf(authUser.uid, fileId);
        res.json({ ok: true, deleted });
      } catch (err) {
        if (err instanceof FileStorageError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({ error: "Unable to delete the requested PDF." });
      }
    }
  );

  app.post("/api/skills/recruiter", requireFirebaseRole("recruiter"), async (req, res) => {
    try {
      const body = req.body as {
        jobDescription?: string;
        candidates?: Array<{ id?: string; text?: string }>;
      };

      const rawJd = typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";
      if (!rawJd) {
        res.status(400).json({ error: "Please enter a Job Description before extracting skills." });
        return;
      }

      const rawCandidates = Array.isArray(body?.candidates) ? body.candidates : [];
      if (rawCandidates.length === 0) {
        res.status(400).json({ error: "Please provide at least one extracted resume." });
        return;
      }
      if (rawCandidates.length > 25) {
        res.status(400).json({ error: "Please extract skills for up to 25 resumes at a time." });
        return;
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

      // Compute deterministic TF-IDF cosine similarity across [JD, ...resumes]
      const similarityResults = computeTfIdfBatchSimilarity(
        sanitizedJd.sanitizedText,
        sanitizedCandidatePairs.map((c) => c.sanitizedText)
      );

      // Extract JD skills + background requirements once
      const jdAnalysis = await extractJobDescriptionAnalysis(sanitizedJd.sanitizedText);

      // Process each candidate separately with bounded concurrency of 3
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

      res.json({
        jobDescriptionSkills: jdAnalysis.skills,
        jdBackgroundRequirements: jdAnalysis.backgroundRequirements,
        candidates: results,
        redactedSummary: {
          redactedCount: totalRedacted,
        },
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        console.error(`[/api/skills/recruiter] GeminiServiceError (${err.statusCode}): ${err.message}`);
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error("[/api/skills/recruiter] Unexpected error:", err);
      res.status(500).json({
        error: "Unable to complete skill extraction right now. Please try again.",
      });
    }
  });

  app.post("/api/skills/student", requireFirebaseRole("student"), async (req, res) => {
    try {
      const body = req.body as {
        jobDescription?: string;
        resumeText?: string;
      };

      const rawJd = typeof body?.jobDescription === "string" ? body.jobDescription.trim() : "";
      const rawResume = typeof body?.resumeText === "string" ? body.resumeText.trim() : "";

      if (!rawJd) {
        res.status(400).json({ error: "Please paste a target Job Description first." });
        return;
      }
      if (!rawResume) {
        res.status(400).json({ error: "Please upload and extract a resume PDF first." });
        return;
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

      res.json({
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
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        console.error(`[/api/skills/student] GeminiServiceError (${err.statusCode}): ${err.message}`);
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error("[/api/skills/student] Unexpected error:", err);
      res.status(500).json({
        error: "Unable to analyze skills right now. Please try again.",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TalentMatch AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start TalentMatch AI server:", err);
  process.exit(1);
});
