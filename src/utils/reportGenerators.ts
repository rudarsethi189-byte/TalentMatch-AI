import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import Papa from "papaparse";
import type { CandidateTableRow } from "../components/MatchScoreCards";
import type {
  RecruiterSkillAnalysisResponse,
  StudentSkillAnalysisResponse,
} from "../types";
import { redactPersonalInfo } from "./piiSanitizer";

const NAVY: [number, number, number] = [11, 31, 58]; // #0B1F3A
const SKY: [number, number, number] = [2, 132, 199]; // #0284C7
const LIGHT_SKY: [number, number, number] = [224, 242, 254]; // #E0F2FE
const SLATE_BG: [number, number, number] = [248, 250, 252]; // #F8FAFC
const DARK_TEXT: [number, number, number] = [30, 41, 59]; // #1E293B
const MUTED_TEXT: [number, number, number] = [100, 116, 139]; // #64748B
const BORDER_GRAY: [number, number, number] = [203, 213, 225]; // #CBD5E1

/**
 * Normalizes punctuation to WinAnsi-safe ASCII equivalents so jsPDF's built-in
 * Helvetica font never prints garbled symbols or broken character widths.
 */
export function toPdfSafeText(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/\u00B7/g, " | ")
    .replace(/\u00D7/g, "x")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function deriveTargetRoleLabel(jobDescription: string): string {
  const sanitized = redactPersonalInfo(jobDescription, false).sanitizedText;
  const firstLine = sanitized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length >= 3);
  if (!firstLine) return "Target Role (From Job Description)";
  const cleaned = firstLine.replace(/^#+\s*/, "");
  return cleaned.length > 90 ? `${cleaned.slice(0, 87)}...` : cleaned;
}

function formatAnalysisTimestamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

function formatFileDateStamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function safeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  // Neutralize Excel/Sheets formula injection while leaving normal text intact
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export interface RecruiterReportInput {
  jobDescription: string;
  skillResults: RecruiterSkillAnalysisResponse;
  rows: CandidateTableRow[];
  analyzedAt?: Date;
}

/**
 * Generates an Excel- and Google Sheets-compatible UTF-8 CSV string with BOM.
 */
export function buildRecruiterCsvString(input: RecruiterReportInput): string {
  const { jobDescription, rows, analyzedAt = new Date() } = input;
  if (!rows || rows.length === 0) {
    throw new Error("No candidate analysis results are available to export.");
  }

  const sanitizedJd = redactPersonalInfo(jobDescription.trim(), false).sanitizedText;
  const targetRole = deriveTargetRoleLabel(jobDescription);
  const jdExcerpt =
    sanitizedJd.length > 500 ? `${sanitizedJd.slice(0, 497)}...` : sanitizedJd;
  const analysisDateStr = formatAnalysisTimestamp(analyzedAt);

  const csvRows = rows.map((row) => {
    const cand = row.analysis;
    const sb = cand.scoreBreakdown;
    const candidateName = row.detectedName ?? row.fileName;

    const matchedList = cand.matchingSkills
      .map((m) =>
        m.resumeSkill.toLowerCase() !== m.requiredSkill.toLowerCase()
          ? `${m.requiredSkill} (via ${m.resumeSkill})`
          : m.requiredSkill
      )
      .join("; ");

    const notDetectedList = cand.notDetectedSkills.map((m) => m.name).join("; ");

    const strengthsList =
      cand.backgroundFacts && cand.backgroundFacts.strengths.length > 0
        ? cand.backgroundFacts.strengths.join("; ")
        : "None highlighted";

    const reviewItems: string[] = [];
    if (cand.backgroundFacts?.reviewAreas) {
      reviewItems.push(...cand.backgroundFacts.reviewAreas);
    }
    if (cand.interviewAssessmentAreas) {
      for (const area of cand.interviewAssessmentAreas) {
        if (!reviewItems.includes(area.area)) {
          reviewItems.push(`${area.area} (${area.relatedMissingSkill})`);
        }
      }
    }

    return {
      "Target Role": safeCsvCell(targetRole),
      "Job Description Summary": safeCsvCell(jdExcerpt),
      "Analysis Date": safeCsvCell(analysisDateStr),
      "Candidate Name": safeCsvCell(candidateName),
      "Resume File": safeCsvCell(row.fileName),
      "Overall Match Score (0-100)": cand.error
        ? "Error"
        : sb
          ? sb.finalMatchScore
          : "N/A",
      "Skill Match Score (50%)": sb ? sb.skillMatchScore : "N/A",
      "Text Similarity Score (30%)": sb ? sb.textSimilarityScore : "N/A",
      "Experience/Education Fit Score (20%)": sb ? sb.experienceEducationScore : "N/A",
      "Experience/Education Fit Status": safeCsvCell(
        sb ? sb.experienceEducationDetails.status : cand.error ? "Error" : "N/A"
      ),
      "Matched Skills Count": cand.matchingSkills.length,
      "Not Detected Skills Count": cand.notDetectedSkills.length,
      "Matched Skills": safeCsvCell(matchedList || "None"),
      "Skills Not Detected in Resume": safeCsvCell(notDetectedList || "None"),
      "Candidate Strengths": safeCsvCell(strengthsList),
      "Areas for Review": safeCsvCell(
        cand.error
          ? cand.error
          : reviewItems.length > 0
            ? reviewItems.join("; ")
            : "None flagged"
      ),
    };
  });

  const csvBody = Papa.unparse(csvRows, {
    quotes: true,
    newline: "\r\n",
  });

  // Prepend UTF-8 BOM so Microsoft Excel preserves all characters cleanly
  return `\uFEFF${csvBody}`;
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const withTable = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return typeof withTable.lastAutoTable?.finalY === "number"
    ? withTable.lastAutoTable.finalY
    : fallback;
}

function addPageFooters(doc: jsPDF, label: string): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(toPdfSafeText(label), 14, pageHeight - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 8, {
      align: "right",
    });
  }
}

function drawReportHeader(
  doc: jsPDF,
  subtitle: string,
  title: string,
  metaLine: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 32, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(186, 230, 253); // #BAE6FD
  doc.text(toPdfSafeText(`TALENTMATCH AI  |  ${subtitle}`), 14, 11);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(toPdfSafeText(title), 14, 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(toPdfSafeText(metaLine), 14, 27);

  return 40;
}

function ensureSpace(doc: jsPDF, currentY: number, neededHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 18) {
    doc.addPage();
    return 18;
  }
  return currentY;
}

function drawWrappedBlock(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize = 9.5,
  lineHeight = 4.6,
  color: [number, number, number] = DARK_TEXT,
  fontStyle: "normal" | "bold" = "normal"
): number {
  doc.setFont("helvetica", fontStyle);
  doc.setFontSize(fontSize);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(toPdfSafeText(text), maxWidth) as string[];
  let cursorY = y;
  const pageHeight = doc.internal.pageSize.getHeight();
  for (const line of lines) {
    if (cursorY + lineHeight > pageHeight - 18) {
      doc.addPage();
      cursorY = 18;
      doc.setFont("helvetica", fontStyle);
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
    }
    doc.text(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

/**
 * Generates a structured multi-page Recruiter Screening PDF report with
 * comparison table and per-candidate score/skill/strength/review breakdowns.
 */
export function buildRecruiterPdfDocument(input: RecruiterReportInput): jsPDF {
  const { jobDescription, skillResults, rows, analyzedAt = new Date() } = input;
  if (!rows || rows.length === 0) {
    throw new Error("No candidate analysis results are available to export.");
  }

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 28;
  const analysisDateStr = formatAnalysisTimestamp(analyzedAt);
  const targetRole = deriveTargetRoleLabel(jobDescription);
  const sanitizedJd = redactPersonalInfo(jobDescription.trim(), false).sanitizedText;
  const jdExcerpt =
    sanitizedJd.length > 900 ? `${sanitizedJd.slice(0, 897)}...` : sanitizedJd;

  let y = drawReportHeader(
    doc,
    "RECRUITER SCREENING REPORT",
    "Candidate Match & Skill Comparison Summary",
    `Analysis Date: ${analysisDateStr}  |  Candidates Screened: ${rows.length}  |  Formula: 50% Skill + 30% Text Sim + 20% Exp/Edu`
  );

  // Job Description & Role Context Box
  doc.setFillColor(...SLATE_BG);
  doc.setDrawColor(...BORDER_GRAY);
  doc.roundedRect(14, y, contentWidth, 12, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text(toPdfSafeText(`Target Role: ${targetRole}`), 18, y + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_TEXT);
  doc.text(
    toPdfSafeText(
      `Required JD Skills Extracted: ${skillResults.jobDescriptionSkills.length}  |  Note: Approximate alignment indicator; human review required.`
    ),
    18,
    y + 9.5
  );
  y += 17;

  y = drawWrappedBlock(
    doc,
    "Job Description Overview:",
    14,
    y,
    contentWidth,
    10,
    5,
    NAVY,
    "bold"
  );
  y = drawWrappedBlock(doc, jdExcerpt, 14, y, contentWidth, 8.8, 4.3, DARK_TEXT, "normal");
  y += 4;

  // Comparison Table
  y = ensureSpace(doc, y, 28);
  y = drawWrappedBlock(
    doc,
    "Candidate Comparison Table",
    14,
    y,
    contentWidth,
    11,
    5.5,
    NAVY,
    "bold"
  );

  const tableBody = rows.map((row) => {
    const sb = row.analysis.scoreBreakdown;
    const label = row.detectedName
      ? `${row.detectedName} (${row.fileName})`
      : row.fileName;
    if (!sb) {
      return [
        toPdfSafeText(label),
        "N/A",
        "N/A",
        "N/A",
        "N/A",
        row.analysis.error ? "Error" : "0 / 0",
      ];
    }
    return [
      toPdfSafeText(label),
      `${sb.finalMatchScore} / 100`,
      `${sb.skillMatchScore}`,
      `${sb.textSimilarityScore}`,
      `${sb.experienceEducationScore}`,
      `${sb.skillStats.matchedCount} / ${sb.skillStats.totalRequiredCount}`,
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [
      [
        "Candidate",
        "Overall",
        "Skill (50%)",
        "Text Sim (30%)",
        "Exp/Edu (20%)",
        "Matched",
      ],
    ],
    body: tableBody,
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      textColor: DARK_TEXT,
      fontSize: 8.5,
      cellPadding: 2.5,
    },
    alternateRowStyles: {
      fillColor: SLATE_BG,
    },
    columnStyles: {
      0: { cellWidth: 68 },
      1: { halign: "right", fontStyle: "bold" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
  });

  y = getLastAutoTableY(doc, y + 20) + 8;

  // Per-Candidate Detailed Sections
  y = ensureSpace(doc, y, 22);
  y = drawWrappedBlock(
    doc,
    "Detailed Candidate Assessments",
    14,
    y,
    contentWidth,
    12,
    6,
    NAVY,
    "bold"
  );

  rows.forEach((row, idx) => {
    const cand = row.analysis;
    const sb = cand.scoreBreakdown;
    const displayName = row.detectedName
      ? `${row.detectedName} (${row.fileName})`
      : row.fileName;

    y = ensureSpace(doc, y, 36);

    doc.setFillColor(...LIGHT_SKY);
    doc.setDrawColor(...SKY);
    doc.roundedRect(14, y, contentWidth, 9, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(toPdfSafeText(`${idx + 1}. ${displayName}`), 17, y + 6);

    if (sb) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...SKY);
      doc.text(`Overall Score: ${sb.finalMatchScore} / 100`, pageWidth - 17, y + 6, {
        align: "right",
      });
    }
    y += 13;

    if (cand.error) {
      y = drawWrappedBlock(
        doc,
        `Extraction Note: ${cand.error}`,
        14,
        y,
        contentWidth,
        9,
        4.5,
        [185, 28, 28],
        "normal"
      );
      y += 4;
      return;
    }

    if (sb) {
      y = drawWrappedBlock(
        doc,
        `Score Breakdown: Skill Match = ${sb.skillMatchScore}/100 | Text Similarity = ${sb.textSimilarityScore}/100 | Experience/Education Fit = ${sb.experienceEducationScore}/100 (${sb.experienceEducationDetails.status})`,
        14,
        y,
        contentWidth,
        8.8,
        4.3,
        DARK_TEXT,
        "bold"
      );
      y = drawWrappedBlock(
        doc,
        `Exp/Edu Rationale: ${sb.experienceEducationDetails.explanation}`,
        14,
        y,
        contentWidth,
        8.5,
        4.2,
        MUTED_TEXT,
        "normal"
      );
      y += 1.5;
    }

    const matchedText =
      cand.matchingSkills.length > 0
        ? cand.matchingSkills
            .map((m) =>
              m.resumeSkill.toLowerCase() !== m.requiredSkill.toLowerCase()
                ? `${m.requiredSkill} (via ${m.resumeSkill})`
                : m.requiredSkill
            )
            .join(", ")
        : "None detected.";
    y = drawWrappedBlock(
      doc,
      `Matched Skills (${cand.matchingSkills.length}): ${matchedText}`,
      14,
      y,
      contentWidth,
      8.8,
      4.3,
      DARK_TEXT,
      "normal"
    );

    const notDetectedText =
      cand.notDetectedSkills.length > 0
        ? cand.notDetectedSkills.map((m) => m.name).join(", ")
        : "All extracted JD skills were detected.";
    y = drawWrappedBlock(
      doc,
      `Skills Not Detected in Resume (${cand.notDetectedSkills.length}): ${notDetectedText}`,
      14,
      y,
      contentWidth,
      8.8,
      4.3,
      DARK_TEXT,
      "normal"
    );

    const strengths = cand.backgroundFacts?.strengths ?? [];
    if (strengths.length > 0) {
      y = drawWrappedBlock(
        doc,
        `Candidate Strengths: ${strengths.join(" | ")}`,
        14,
        y,
        contentWidth,
        8.8,
        4.3,
        DARK_TEXT,
        "normal"
      );
    }

    const reviewPoints: string[] = [...(cand.backgroundFacts?.reviewAreas ?? [])];
    if (cand.interviewAssessmentAreas) {
      for (const area of cand.interviewAssessmentAreas) {
        reviewPoints.push(`${area.area} (${area.relatedMissingSkill}): ${area.assessmentFocus}`);
      }
    }
    if (reviewPoints.length > 0) {
      y = drawWrappedBlock(
        doc,
        `Areas for Review & Interview Assessment: ${reviewPoints.join(" | ")}`,
        14,
        y,
        contentWidth,
        8.8,
        4.3,
        DARK_TEXT,
        "normal"
      );
    }

    y += 5;
  });

  addPageFooters(
    doc,
    "TalentMatch AI - Recruiter Report (Approximate Indicator Only; Human Review Required)"
  );

  return doc;
}

export interface StudentReportInput {
  jobDescription: string;
  resumeFileName?: string;
  skillAnalysis: StudentSkillAnalysisResponse;
  checkedTasks?: Record<string, boolean>;
  analyzedAt?: Date;
}

/**
 * Generates a complete Student Mode PDF report including scores, detected/required/matched/missing skills,
 * skill-gap explanations, 3-stage Career Improvement Roadmap, and clickable verified resource URLs.
 */
export function buildStudentPdfDocument(input: StudentReportInput): jsPDF {
  const {
    jobDescription,
    resumeFileName = "Uploaded Resume.pdf",
    skillAnalysis,
    checkedTasks = {},
    analyzedAt = new Date(),
  } = input;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 28;
  const analysisDateStr = formatAnalysisTimestamp(analyzedAt);
  const targetRole = deriveTargetRoleLabel(jobDescription);
  const sb = skillAnalysis.scoreBreakdown;

  let y = drawReportHeader(
    doc,
    "STUDENT CAREER & SKILL GAP REPORT",
    "Personalised Resume Analysis & Learning Roadmap",
    `Analysis Date: ${analysisDateStr}  |  Document: ${resumeFileName}  |  Match Score: ${sb.finalMatchScore} / 100`
  );

  // Target Role & Score Summary Box
  doc.setFillColor(...SLATE_BG);
  doc.setDrawColor(...BORDER_GRAY);
  doc.roundedRect(14, y, contentWidth, 24, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(toPdfSafeText(`Target Role: ${targetRole}`), 18, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...SKY);
  doc.text(`Overall Match Score: ${sb.finalMatchScore} / 100`, 18, y + 12.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...DARK_TEXT);
  doc.text(
    toPdfSafeText(
      `Skill Match (50%): ${sb.skillMatchScore}/100 (${sb.skillStats.matchedCount}/${sb.skillStats.totalRequiredCount})  |  Text Similarity (30%): ${sb.textSimilarityScore}/100  |  Exp & Edu (20%): ${sb.experienceEducationScore}/100 (${sb.experienceEducationDetails.status})`
    ),
    18,
    y + 18.5
  );
  y += 29;

  // Exp/Edu rationale
  y = drawWrappedBlock(
    doc,
    `Experience & Education Fit Note: ${sb.experienceEducationDetails.explanation}`,
    14,
    y,
    contentWidth,
    8.5,
    4.2,
    MUTED_TEXT,
    "normal"
  );
  y += 3;

  // 1. Skill Comparison Table (Detected, Required, Matching, Not Detected)
  y = ensureSpace(doc, y, 24);
  y = drawWrappedBlock(
    doc,
    "1. Skill Comparison Summary",
    14,
    y,
    contentWidth,
    12,
    6,
    NAVY,
    "bold"
  );

  const detectedList =
    skillAnalysis.resumeSkills.length > 0
      ? skillAnalysis.resumeSkills.map((s) => `${s.name} (${s.category})`).join(", ")
      : "No explicit skills detected in uploaded resume.";

  const requiredList =
    skillAnalysis.jobDescriptionSkills.length > 0
      ? skillAnalysis.jobDescriptionSkills
          .map((s) => `${s.name} (${s.category})`)
          .join(", ")
      : "No explicit skills extracted from target Job Description.";

  const matchingList =
    skillAnalysis.matchingSkills.length > 0
      ? skillAnalysis.matchingSkills
          .map((m) =>
            m.resumeSkill.toLowerCase() !== m.requiredSkill.toLowerCase()
              ? `${m.requiredSkill} (matched via ${m.resumeSkill})`
              : m.requiredSkill
          )
          .join(", ")
      : "No overlapping skills detected.";

  const notDetectedList =
    skillAnalysis.notDetectedSkills.length > 0
      ? skillAnalysis.notDetectedSkills
          .map((m) => `${m.name} (${m.category})`)
          .join(", ")
      : "All extracted JD skills were detected in your resume.";

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [["Skill Group", "Count", "Details"]],
    body: [
      [
        "Detected in Your Resume",
        String(skillAnalysis.resumeSkills.length),
        toPdfSafeText(detectedList),
      ],
      [
        "Required by Target Job Description",
        String(skillAnalysis.jobDescriptionSkills.length),
        toPdfSafeText(requiredList),
      ],
      [
        "Matching Skills",
        String(skillAnalysis.matchingSkills.length),
        toPdfSafeText(matchingList),
      ],
      [
        "Not Detected in Resume",
        String(skillAnalysis.notDetectedSkills.length),
        toPdfSafeText(notDetectedList),
      ],
    ],
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      textColor: DARK_TEXT,
      fontSize: 8.3,
      cellPadding: 2.5,
    },
    alternateRowStyles: {
      fillColor: SLATE_BG,
    },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: "bold" },
      1: { cellWidth: 16, halign: "right" },
      2: { cellWidth: contentWidth - 62 },
    },
  });

  y = getLastAutoTableY(doc, y + 30) + 7;

  // 2. Skill Gap Analysis & Resume Improvement Suggestions
  y = ensureSpace(doc, y, 22);
  y = drawWrappedBlock(
    doc,
    "2. Your Skill Gap Analysis",
    14,
    y,
    contentWidth,
    12,
    6,
    NAVY,
    "bold"
  );

  const missingDetails = skillAnalysis.skillGapAnalysis?.missingSkillDetails ?? [];
  if (missingDetails.length === 0) {
    y = drawWrappedBlock(
      doc,
      "All extracted Job Description skills had supporting evidence in your resume text.",
      14,
      y,
      contentWidth,
      9,
      4.5,
      DARK_TEXT,
      "normal"
    );
  } else {
    for (const detail of missingDetails) {
      y = ensureSpace(doc, y, 18);
      y = drawWrappedBlock(
        doc,
        `- ${detail.skillName} (${detail.category} | ${detail.statusLabel})`,
        14,
        y,
        contentWidth,
        9.5,
        4.6,
        NAVY,
        "bold"
      );
      y = drawWrappedBlock(
        doc,
        `Why it matters: ${detail.whyItMatters}`,
        18,
        y,
        contentWidth - 4,
        8.5,
        4.2,
        DARK_TEXT,
        "normal"
      );
      y = drawWrappedBlock(
        doc,
        `Note: ${detail.distinctionNote}`,
        18,
        y,
        contentWidth - 4,
        8.2,
        4.0,
        MUTED_TEXT,
        "normal"
      );
      y += 2;
    }
  }

  const suggestions = skillAnalysis.backgroundFacts?.improvementSuggestions ?? [];
  if (suggestions.length > 0) {
    y = ensureSpace(doc, y, 16);
    y = drawWrappedBlock(
      doc,
      "Resume Tailoring Suggestions:",
      14,
      y,
      contentWidth,
      9.5,
      4.8,
      NAVY,
      "bold"
    );
    suggestions.forEach((s, i) => {
      y = drawWrappedBlock(
        doc,
        `${i + 1}. ${s}`,
        18,
        y,
        contentWidth - 4,
        8.6,
        4.2,
        DARK_TEXT,
        "normal"
      );
    });
    y += 3;
  }

  // 3. Personalised Career Improvement Roadmap + Clickable Verified Resources
  const roadmap = skillAnalysis.skillGapAnalysis?.roadmap;
  y = ensureSpace(doc, y, 22);
  y = drawWrappedBlock(
    doc,
    "3. Your Personalised Career Improvement Roadmap",
    14,
    y,
    contentWidth,
    12,
    6,
    NAVY,
    "bold"
  );

  if (roadmap) {
    y = drawWrappedBlock(
      doc,
      roadmap.summary,
      14,
      y,
      contentWidth,
      8.8,
      4.3,
      DARK_TEXT,
      "normal"
    );
    y += 2;

    for (const stage of roadmap.stages) {
      y = ensureSpace(doc, y, 20);
      doc.setFillColor(...LIGHT_SKY);
      doc.setDrawColor(...SKY);
      doc.roundedRect(14, y, contentWidth, 8.5, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      doc.setTextColor(...NAVY);
      doc.text(
        toPdfSafeText(`Stage ${stage.stageNumber}: ${stage.title}`),
        17,
        y + 5.7
      );
      y += 12;

      y = drawWrappedBlock(
        doc,
        stage.description,
        14,
        y,
        contentWidth,
        8.4,
        4.1,
        MUTED_TEXT,
        "normal"
      );
      y += 1.5;

      if (stage.skills.length === 0) {
        y = drawWrappedBlock(
          doc,
          "No unaddressed skills from your gap analysis were placed in this stage.",
          16,
          y,
          contentWidth - 2,
          8.5,
          4.2,
          MUTED_TEXT,
          "normal"
        );
        y += 3;
        continue;
      }

      for (const skill of stage.skills) {
        y = ensureSpace(doc, y, 30);
        y = drawWrappedBlock(
          doc,
          `${skill.skillName}  |  ${skill.learningLevel} Level  |  ${skill.category}`,
          14,
          y,
          contentWidth,
          10,
          4.8,
          NAVY,
          "bold"
        );
        y = drawWrappedBlock(
          doc,
          `Why learn it: ${skill.whyLearn}`,
          16,
          y,
          contentWidth - 2,
          8.5,
          4.2,
          DARK_TEXT,
          "normal"
        );

        if (skill.topicsToCover.length > 0) {
          y = drawWrappedBlock(
            doc,
            `Topics to cover: ${skill.topicsToCover.join(" | ")}`,
            16,
            y,
            contentWidth - 2,
            8.5,
            4.2,
            DARK_TEXT,
            "normal"
          );
        }

        y = drawWrappedBlock(
          doc,
          `Practical project idea - ${skill.practicalProjectIdea.title}: ${skill.practicalProjectIdea.description}`,
          16,
          y,
          contentWidth - 2,
          8.5,
          4.2,
          DARK_TEXT,
          "normal"
        );

        if (skill.checklist.length > 0) {
          y = drawWrappedBlock(
            doc,
            "Completion Checklist:",
            16,
            y,
            contentWidth - 2,
            8.5,
            4.2,
            NAVY,
            "bold"
          );
          for (const task of skill.checklist) {
            const prefix = checkedTasks[task.id] ? "[Done]" : "[ ]";
            y = drawWrappedBlock(
              doc,
              `${prefix} ${task.label}`,
              19,
              y,
              contentWidth - 5,
              8.3,
              4.0,
              DARK_TEXT,
              "normal"
            );
          }
        }

        const verifiedResources = skill.resources.filter(
          (r) => typeof r.url === "string" && r.url.trim().startsWith("https://")
        );

        y = drawWrappedBlock(
          doc,
          "Recommended Free Learning Resources:",
          16,
          y + 0.5,
          contentWidth - 2,
          8.5,
          4.2,
          NAVY,
          "bold"
        );

        if (verifiedResources.length === 0) {
          y = drawWrappedBlock(
            doc,
            "No verified resource available yet",
            19,
            y,
            contentWidth - 5,
            8.3,
            4.2,
            MUTED_TEXT,
            "normal"
          );
        } else {
          for (const res of verifiedResources) {
            y = ensureSpace(doc, y, 13);
            y = drawWrappedBlock(
              doc,
              `${res.title} (${res.resourceType} - ${res.provider}): ${res.description}`,
              19,
              y,
              contentWidth - 5,
              8.3,
              4.0,
              DARK_TEXT,
              "normal"
            );

            // Render actual clickable PDF hyperlink
            y = ensureSpace(doc, y, 6);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.2);
            doc.setTextColor(...SKY);
            doc.textWithLink(res.url, 19, y, { url: res.url });
            y += 4.5;
          }
        }

        y += 3;
      }
    }

    y = ensureSpace(doc, y, 14);
    y = drawWrappedBlock(
      doc,
      `Reliability Notice: ${roadmap.reliabilityNote}`,
      14,
      y,
      contentWidth,
      8.0,
      3.9,
      MUTED_TEXT,
      "normal"
    );
  }

  addPageFooters(
    doc,
    "TalentMatch AI - Student Skill Gap & Career Roadmap Report (Personal Data Redacted)"
  );

  return doc;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function downloadRecruiterCsvReport(input: RecruiterReportInput): string {
  const csvContent = buildRecruiterCsvString(input);
  const dateStamp = formatFileDateStamp(input.analyzedAt ?? new Date());
  const fileName = `talentmatch-recruiter-report-${dateStamp}.csv`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerBlobDownload(blob, fileName);
  return fileName;
}

export function downloadRecruiterPdfReport(input: RecruiterReportInput): string {
  const doc = buildRecruiterPdfDocument(input);
  const dateStamp = formatFileDateStamp(input.analyzedAt ?? new Date());
  const fileName = `talentmatch-recruiter-report-${dateStamp}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function downloadStudentPdfReport(input: StudentReportInput): string {
  const doc = buildStudentPdfDocument(input);
  const dateStamp = formatFileDateStamp(input.analyzedAt ?? new Date());
  const fileName = `talentmatch-student-report-${dateStamp}.pdf`;
  doc.save(fileName);
  return fileName;
}
