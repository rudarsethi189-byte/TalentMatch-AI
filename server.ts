import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  verifyBearerUser,
  type AppRole,
  type AuthenticatedUser,
} from "./server/auth.ts";
import { MAX_PDF_BYTES } from "./server/fileStorage.ts";
import {
  handleContact,
  handleDemoRecruiterActivities,
  handleDemoStudentGuides,
  handleFileBatchDelete,
  handleFileDelete,
  handleFileDownload,
  handleFileUpload,
  handleHealth,
  handleRecruiterSkills,
  handleStudentSkills,
} from "./server/handlers.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

function requireAuthenticatedUser() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const verified = await verifyBearerUser(req.headers.authorization);
      if (!verified.ok) {
        res.status(verified.status).json({ error: verified.error });
        return;
      }
      req.authUser = verified.user;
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
      const verified = await verifyBearerUser(req.headers.authorization, requiredRole);
      if (!verified.ok) {
        res.status(verified.status).json({ error: verified.error });
        return;
      }
      req.authUser = verified.user;
      next();
    } catch (err) {
      console.error("[Auth] Unexpected role check error:", err);
      res.status(500).json({
        error: "Role verification failed unexpectedly. Please sign in again.",
      });
    }
  };
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === "production";
  const PORT = isProd ? Number(process.env.PORT) || 3000 : 3000;

  app.use(express.json({ limit: "10mb" }));

  app.get("/api/health", (_req, res) => {
    const result = handleHealth();
    res.status(result.status).json(result.body);
  });

  app.get(
    "/api/demo/recruiter-activities",
    requireFirebaseRole("recruiter"),
    (_req, res) => {
      const result = handleDemoRecruiterActivities();
      res.status(result.status).json(result.body);
    }
  );

  app.get(
    "/api/demo/student-guides",
    requireFirebaseRole("student"),
    (_req, res) => {
      const result = handleDemoStudentGuides();
      res.status(result.status).json(result.body);
    }
  );

  app.post("/api/contact", (req, res) => {
    const result = handleContact(req.body);
    res.status(result.status).json(result.body);
  });

  app.post(
    "/api/files/upload",
    requireAuthenticatedUser(),
    express.raw({ type: "application/pdf", limit: MAX_PDF_BYTES }),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const result = await handleFileUpload({
        authUser: req.authUser,
        requestedScope: req.header("x-workspace-scope"),
        pdfBuffer: Buffer.isBuffer(req.body) ? req.body : null,
      });
      res.status(result.status).json(result.body);
    }
  );

  app.post(
    "/api/files/batch-delete",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const result = await handleFileBatchDelete({
        authUser: req.authUser,
        rawBody: req.body,
      });
      res.status(result.status).json(result.body);
    }
  );

  app.get(
    "/api/files/:fileId",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const fileId = Array.isArray(req.params.fileId)
        ? req.params.fileId[0]
        : req.params.fileId;
      const rawFilename =
        typeof req.query.filename === "string" ? req.query.filename : undefined;
      const result = await handleFileDownload({
        authUser: req.authUser,
        fileId,
        rawFilename,
      });
      if (result.headers) {
        for (const [k, v] of Object.entries(result.headers)) {
          res.setHeader(k, v);
        }
      }
      if (!result.buffer) {
        res
          .status(result.status)
          .json(result.errorBody ?? { error: "Unable to retrieve the requested PDF." });
        return;
      }
      res.status(result.status).send(result.buffer);
    }
  );

  app.delete(
    "/api/files/:fileId",
    requireAuthenticatedUser(),
    async (req: AuthenticatedRequest, res: Response) => {
      if (!req.authUser) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const fileId = Array.isArray(req.params.fileId)
        ? req.params.fileId[0]
        : req.params.fileId;
      const result = await handleFileDelete({
        authUser: req.authUser,
        fileId,
      });
      res.status(result.status).json(result.body);
    }
  );

  app.post("/api/skills/recruiter", requireFirebaseRole("recruiter"), async (req, res) => {
    const result = await handleRecruiterSkills(req.body);
    res.status(result.status).json(result.body);
  });

  app.post("/api/skills/student", requireFirebaseRole("student"), async (req, res) => {
    const result = await handleStudentSkills(req.body);
    res.status(result.status).json(result.body);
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
