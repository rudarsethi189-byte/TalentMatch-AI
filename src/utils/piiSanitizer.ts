const NON_NAME_HEADER_KEYWORDS = new Set([
  "resume",
  "curriculum",
  "vitae",
  "cv",
  "summary",
  "profile",
  "objective",
  "experience",
  "education",
  "skills",
  "technical",
  "projects",
  "certifications",
  "languages",
  "frameworks",
  "databases",
  "tools",
  "contact",
  "software",
  "engineer",
  "developer",
  "analyst",
  "designer",
  "intern",
  "student",
  "portfolio",
  "work",
]);

export interface SanitizedResult {
  sanitizedText: string;
  redactedCount: number;
}

/**
 * Redacts personal identifiers (emails, phone numbers, street/postal addresses,
 * explicit Name/Address labels, and probable top-line candidate names) before
 * sending document text to the AI service.
 */
export function redactPersonalInfo(input: string, isResume = true): SanitizedResult {
  let text = input;
  let redactedCount = 0;

  // 1. Emails
  text = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    () => {
      redactedCount += 1;
      return "[REDACTED_EMAIL]";
    }
  );

  // 2. Phone numbers (international, US, dashed, spaced, parenthesized)
  text = text.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g,
    () => {
      redactedCount += 1;
      return "[REDACTED_PHONE]";
    }
  );

  // 3. Explicit labeled PII lines (Name:, Address:, Location:, Phone:, Email:)
  text = text.replace(
    /^(?:full\s+name|candidate\s+name|name|home\s+address|address)\s*:\s*.+$/gim,
    (match) => {
      redactedCount += 1;
      const prefix = match.split(":")[0];
      return `${prefix}: [REDACTED]`;
    }
  );

  // 4. Street addresses (e.g. "1234 Oakwood Ave, Apt 5B" or "742 Evergreen Terrace")
  text = text.replace(
    /\b\d{1,5}\s+[A-Za-z0-9.\s]{2,40}\b(?:Street|St\.?|Avenue|Ave\.?|Boulevard|Blvd\.?|Road|Rd\.?|Lane|Ln\.?|Drive|Dr\.?|Court|Ct\.?|Terrace|Ter\.?|Place|Pl\.?|Square|Sq\.?|Trail|Trl\.?|Way|Parkway|Pkwy|Circle|Cir\.?)\b(?:,?\s*(?:Apt|Apartment|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)?/gi,
    () => {
      redactedCount += 1;
      return "[REDACTED_ADDRESS]";
    }
  );

  // 5. Probable candidate name on top resume header lines (2-4 capitalized words without technical keywords)
  if (isResume) {
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < Math.min(lines.length, 3); i += 1) {
      const trimmed = lines[i].trim();
      if (!trimmed || trimmed.includes("[REDACTED")) {
        continue;
      }
      const words = trimmed.split(/\s+/);
      const looksLikePersonName =
        words.length >= 2 &&
        words.length <= 4 &&
        trimmed.length <= 45 &&
        words.every((w) => /^[A-Z][a-zA-Z'’-]{1,20}$/.test(w)) &&
        !words.some((w) => NON_NAME_HEADER_KEYWORDS.has(w.toLowerCase()));

      if (looksLikePersonName) {
        lines[i] = "[CANDIDATE_NAME_REDACTED]";
        redactedCount += 1;
        break;
      }
    }
    text = lines.join("\n");
  }

  return {
    sanitizedText: text,
    redactedCount,
  };
}

/**
 * Extracts a probable candidate name strictly locally in the browser for Recruiter
 * display purposes only. Never transmitted to the AI model or used in scoring.
 */
export function detectCandidateNameFromText(rawText: string): string | null {
  const labeledMatch = rawText.match(
    /^(?:full\s+name|candidate\s+name|name)\s*:\s*([^\r\n]{2,45})$/im
  );
  if (labeledMatch && labeledMatch[1]) {
    const cleaned = labeledMatch[1].trim();
    if (cleaned && !cleaned.includes("[REDACTED")) {
      return cleaned;
    }
  }

  const lines = rawText.split(/\r?\n/);
  for (let i = 0; i < Math.min(lines.length, 3); i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    const looksLikePersonName =
      words.length >= 2 &&
      words.length <= 4 &&
      trimmed.length <= 45 &&
      words.every((w) => /^[A-Z][a-zA-Z'’-]{1,20}$/.test(w)) &&
      !words.some((w) => NON_NAME_HEADER_KEYWORDS.has(w.toLowerCase()));

    if (looksLikePersonName) {
      return trimmed;
    }
  }

  return null;
}

