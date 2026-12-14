import type {
  CandidateBackgroundFacts,
  EducationLevel,
  ExtractedSkill,
  FitStatus,
  JdBackgroundRequirements,
  MatchScoreBreakdown,
  MatchedSkillComparison,
} from "../src/types.ts";

const STOP_WORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "also", "am", "an", "and",
  "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
  "between", "both", "but", "by", "can", "could", "did", "do", "does", "doing", "down",
  "during", "each", "few", "for", "from", "further", "had", "has", "have", "having",
  "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if",
  "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most", "my",
  "myself", "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or",
  "other", "our", "ours", "ourselves", "out", "over", "own", "same", "she", "should",
  "so", "some", "such", "than", "that", "the", "their", "theirs", "them", "themselves",
  "then", "there", "these", "they", "this", "those", "through", "to", "too", "under",
  "until", "up", "very", "was", "we", "were", "what", "when", "where", "which",
  "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours",
  "yourself", "yourselves",
  // Generic job-posting / resume filler words
  "redacted", "email", "phone", "address", "candidate", "name",
]);

function cleanRedactionMarkers(text: string): string {
  return text
    .replace(/\[CANDIDATE_NAME_REDACTED\]/gi, " ")
    .replace(/\[REDACTED(?:_[A-Z]+)?\]/gi, " ");
}

export function tokenizeForTfIdf(text: string): string[] {
  const cleaned = cleanRedactionMarkers(text).toLowerCase();
  // Preserve technical tokens like c++, c#, node.js, next.js, .net
  const rawTokens = cleaned.match(/[a-z0-9][a-z0-9.+#-]*[a-z0-9+#]|[a-z0-9]+/g) ?? [];

  const unigrams: string[] = [];
  for (const token of rawTokens) {
    const trimmed = token.replace(/^[.-]+|[.-]+$/g, "");
    if (trimmed.length < 2 && trimmed !== "c" && trimmed !== "r") {
      continue;
    }
    if (STOP_WORDS.has(trimmed)) {
      continue;
    }
    if (/^\d+$/.test(trimmed)) {
      continue;
    }
    unigrams.push(trimmed);
  }

  // Build unigrams + bigrams (matching standard TF-IDF ngram_range=(1,2))
  const terms: string[] = [...unigrams];
  for (let i = 0; i < unigrams.length - 1; i += 1) {
    terms.push(`${unigrams[i]} ${unigrams[i + 1]}`);
  }
  return terms;
}

export interface TfIdfSimilarityResult {
  cosineSimilarity: number; // 0..1
  scorePercent: number; // 0..100 integer
  sharedTerms: string[];
}

/**
 * Computes L2-normalized TF-IDF vectors with sublinear TF and smooth IDF
 * across the corpus [jobDescription, ...resumes], returning cosine similarity
 * for each resume against the Job Description.
 */
export function computeTfIdfBatchSimilarity(
  jobDescriptionText: string,
  resumeTexts: string[]
): TfIdfSimilarityResult[] {
  const jdTokens = tokenizeForTfIdf(jobDescriptionText);
  const resumeTokenLists = resumeTexts.map((txt) => tokenizeForTfIdf(txt));

  if (jdTokens.length === 0) {
    return resumeTexts.map(() => ({
      cosineSimilarity: 0,
      scorePercent: 0,
      sharedTerms: [],
    }));
  }

  const allDocs = [jdTokens, ...resumeTokenLists];
  const docCount = allDocs.length;

  // Document frequency per term
  const df = new Map<string, number>();
  for (const tokens of allDocs) {
    const uniqueInDoc = new Set(tokens);
    for (const term of uniqueInDoc) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  // Smooth IDF: ln((1 + N) / (1 + df(t))) + 1
  const idf = new Map<string, number>();
  for (const [term, freq] of df.entries()) {
    idf.set(term, Math.log((1 + docCount) / (1 + freq)) + 1);
  }

  const buildNormalizedVector = (tokens: string[]): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const t of tokens) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }

    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [term, count] of counts.entries()) {
      const termIdf = idf.get(term) ?? 1;
      const sublinearTf = 1 + Math.log(count);
      const weight = sublinearTf * termIdf;
      vec.set(term, weight);
      normSq += weight * weight;
    }

    const norm = Math.sqrt(normSq);
    if (norm > 0) {
      for (const [term, weight] of vec.entries()) {
        vec.set(term, weight / norm);
      }
    }
    return vec;
  };

  const jdVec = buildNormalizedVector(jdTokens);

  return resumeTokenLists.map((resTokens) => {
    if (resTokens.length === 0) {
      return {
        cosineSimilarity: 0,
        scorePercent: 0,
        sharedTerms: [],
      };
    }

    const resVec = buildNormalizedVector(resTokens);
    let dot = 0;
    const termContributions: Array<{ term: string; contrib: number }> = [];

    for (const [term, jdWeight] of jdVec.entries()) {
      const resWeight = resVec.get(term);
      if (resWeight !== undefined) {
        const contrib = jdWeight * resWeight;
        dot += contrib;
        // Prefer unigrams for readable sharedTerms display
        if (!term.includes(" ")) {
          termContributions.push({ term, contrib });
        }
      }
    }

    const clampedCosine = Math.max(0, Math.min(1, dot));
    termContributions.sort((a, b) => b.contrib - a.contrib);

    return {
      cosineSimilarity: Number(clampedCosine.toFixed(4)),
      scorePercent: Math.round(clampedCosine * 100),
      sharedTerms: termContributions.slice(0, 8).map((item) => item.term),
    };
  });
}

const EDUCATION_RANK: Record<EducationLevel, number> = {
  none: 0,
  unspecified: 0,
  associate: 1,
  bachelor: 2,
  master: 3,
  phd: 4,
};

const EDUCATION_LABELS: Record<EducationLevel, string> = {
  none: "None specified",
  unspecified: "Not specified",
  associate: "Associate degree",
  bachelor: "Bachelor's degree",
  master: "Master's degree",
  phd: "Doctoral degree (PhD)",
};

function fieldsAlign(preferredFields: string[], detectedFields: string[]): boolean {
  if (preferredFields.length === 0) return true;
  if (detectedFields.length === 0) return false;

  const detectedLower = detectedFields.map((f) => f.toLowerCase());
  return preferredFields.some((pref) => {
    const p = pref.toLowerCase();
    return detectedLower.some(
      (d) =>
        d.includes(p) ||
        p.includes(d) ||
        p
          .split(/\s+/)
          .filter((w) => w.length > 3)
          .some((word) => d.includes(word))
    );
  });
}

export function evaluateExperienceAndEducationFit(
  jd: JdBackgroundRequirements,
  candidate: CandidateBackgroundFacts
): {
  score: number;
  details: MatchScoreBreakdown["experienceEducationDetails"];
} {
  const resumeEvidence = [
    ...candidate.experienceEvidence,
    ...candidate.educationEvidence,
  ].slice(0, 6);

  const jdReqParts: string[] = [];
  if (jd.experienceSpecified) jdReqParts.push(jd.experienceSummary);
  if (jd.educationSpecified) jdReqParts.push(jd.educationSummary);
  const jdRequirementSummary =
    jdReqParts.length > 0
      ? jdReqParts.join(" · ")
      : "No formal experience or education thresholds specified in Job Description.";

  // Neutral handling when JD specifies neither experience nor education
  if (!jd.experienceSpecified && !jd.educationSpecified) {
    return {
      score: 50,
      details: {
        status: "Neutral",
        experienceStatus: "Neutral",
        educationStatus: "Neutral",
        explanation:
          "The Job Description did not specify formal experience or education requirements, so this component is held neutrally at 50/100.",
        resumeEvidence,
        jdRequirementSummary,
      },
    };
  }

  let expScore: number | null = null;
  let expStatus: FitStatus = "Neutral";
  let expReason = "";

  if (jd.experienceSpecified) {
    if (!candidate.hasExperienceEvidence && candidate.totalYearsDetected === null) {
      expScore = 0;
      expStatus = "Insufficient information";
      expReason = `JD asks for ${jd.experienceSummary}, but clear experience duration or role evidence was not detected in the resume (Insufficient information).`;
    } else if (jd.minYears !== null && jd.minYears > 0) {
      if (candidate.totalYearsDetected === null) {
        expScore = 50;
        expStatus = "Evaluated";
        expReason = `JD asks for ${jd.minYears}+ years of experience; the resume shows relevant role/project experience without an explicit total year count.`;
      } else if (candidate.totalYearsDetected >= jd.minYears) {
        expScore = 100;
        expStatus = "Evaluated";
        expReason = `Detected ${candidate.totalYearsDetected} years of experience, meeting the ${jd.minYears}+ year requirement.`;
      } else {
        expScore = Math.max(
          15,
          Math.round((candidate.totalYearsDetected / jd.minYears) * 100)
        );
        expStatus = "Evaluated";
        expReason = `Detected approximately ${candidate.totalYearsDetected} years of experience against the ${jd.minYears}+ years requested in the JD.`;
      }
    } else {
      // JD specifies qualitative experience level (intern, entry, mid, senior)
      expStatus = "Evaluated";
      const years = candidate.totalYearsDetected;
      if (jd.experienceLevel === "intern" || jd.experienceLevel === "entry") {
        expScore = 100;
        expReason = `Resume contains relevant ${candidate.experienceSummary || "project/work"} evidence aligned with an ${jd.experienceLevel}-level role.`;
      } else if (jd.experienceLevel === "mid") {
        if (years !== null && years >= 2) {
          expScore = 100;
          expReason = `Detected ${years} years of experience aligned with a mid-level requirement.`;
        } else if (years !== null && years > 0) {
          expScore = 70;
          expReason = `Detected ${years} year(s) of experience for a mid-level role; human review recommended.`;
        } else {
          expScore = 60;
          expReason = `Resume shows experience evidence without explicit duration for a mid-level role.`;
        }
      } else if (jd.experienceLevel === "senior") {
        if (years !== null && years >= 5) {
          expScore = 100;
          expReason = `Detected ${years} years of experience aligned with a senior-level requirement.`;
        } else if (years !== null && years >= 2) {
          expScore = 65;
          expReason = `Detected ${years} years of experience compared to senior-level expectations.`;
        } else {
          expScore = 45;
          expReason = `Resume includes experience evidence, though senior-level tenure could not be fully confirmed.`;
        }
      } else {
        expScore = 80;
        expReason = `Resume provides experience evidence relevant to the role description.`;
      }
    }
  }

  let eduScore: number | null = null;
  let eduStatus: FitStatus = "Neutral";
  let eduReason = "";

  if (jd.educationSpecified) {
    if (
      !candidate.hasEducationEvidence ||
      candidate.highestEducationLevel === "unspecified"
    ) {
      eduScore = 0;
      eduStatus = "Insufficient information";
      eduReason = `JD mentions ${jd.educationSummary}, but clear education details were not detected in the resume (Insufficient information).`;
    } else {
      eduStatus = "Evaluated";
      const candRank = EDUCATION_RANK[candidate.highestEducationLevel];
      const reqRank = EDUCATION_RANK[jd.requiredEducationLevel];

      if (reqRank === 0) {
        eduScore = 100;
        eduReason = `Resume lists ${EDUCATION_LABELS[candidate.highestEducationLevel]} (${candidate.fieldsDetected.join(", ") || "field listed"}).`;
      } else if (candRank >= reqRank) {
        const matchedField = fieldsAlign(jd.preferredFields, candidate.fieldsDetected);
        eduScore = matchedField ? 100 : 85;
        eduReason = matchedField
          ? `Resume lists ${EDUCATION_LABELS[candidate.highestEducationLevel]}${candidate.fieldsDetected.length ? ` in ${candidate.fieldsDetected.join(", ")}` : ""}, meeting the ${EDUCATION_LABELS[jd.requiredEducationLevel]} requirement.`
          : `Resume lists ${EDUCATION_LABELS[candidate.highestEducationLevel]}, meeting degree level; field alignment (${jd.preferredFields.join(", ")}) should be reviewed.`;
      } else {
        eduScore = Math.max(25, Math.round((candRank / reqRank) * 100));
        eduReason = `Resume lists ${EDUCATION_LABELS[candidate.highestEducationLevel]} compared to the ${EDUCATION_LABELS[jd.requiredEducationLevel]} mentioned in the JD.`;
      }
    }
  }

  const activeScores = [expScore, eduScore].filter((v): v is number => v !== null);
  const combinedScore =
    activeScores.length > 0
      ? Math.round(activeScores.reduce((sum, v) => sum + v, 0) / activeScores.length)
      : 50;

  const overallStatus: FitStatus =
    (jd.experienceSpecified ? expStatus === "Insufficient information" : true) &&
    (jd.educationSpecified ? eduStatus === "Insufficient information" : true)
      ? "Insufficient information"
      : "Evaluated";

  const explanationParts = [expReason, eduReason].filter(Boolean);

  return {
    score: combinedScore,
    details: {
      status: overallStatus,
      experienceStatus: expStatus,
      educationStatus: eduStatus,
      explanation: explanationParts.join(" "),
      resumeEvidence,
      jdRequirementSummary,
    },
  };
}

export function buildMatchScoreBreakdown(params: {
  jdSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  similarity: TfIdfSimilarityResult;
  jdBackground: JdBackgroundRequirements;
  candidateBackground: CandidateBackgroundFacts;
}): MatchScoreBreakdown {
  const uniqueRequiredKeys = new Set(
    params.jdSkills.map((s) => s.name.trim().toLowerCase()).filter(Boolean)
  );
  const uniqueMatchedKeys = new Set(
    params.matchingSkills
      .map((m) => m.requiredSkill.trim().toLowerCase())
      .filter((k) => uniqueRequiredKeys.has(k))
  );

  const totalRequiredCount = uniqueRequiredKeys.size;
  const matchedCount = uniqueMatchedKeys.size;

  const skillMatchScore =
    totalRequiredCount === 0
      ? 0
      : Math.min(100, Math.round((matchedCount / totalRequiredCount) * 100));

  const textSimilarityScore = Math.max(
    0,
    Math.min(100, params.similarity.scorePercent)
  );

  const expEdu = evaluateExperienceAndEducationFit(
    params.jdBackground,
    params.candidateBackground
  );

  const experienceEducationScore = Math.max(0, Math.min(100, expEdu.score));

  const finalMatchScore = Number(
    (
      0.5 * skillMatchScore +
      0.3 * textSimilarityScore +
      0.2 * experienceEducationScore
    ).toFixed(1)
  );

  return {
    finalMatchScore,
    skillMatchScore,
    textSimilarityScore,
    experienceEducationScore,
    weights: {
      skill: 0.5,
      textSimilarity: 0.3,
      experienceEducation: 0.2,
    },
    skillStats: {
      matchedCount,
      totalRequiredCount,
    },
    textSimilarityDetails: {
      cosineSimilarity: params.similarity.cosineSimilarity,
      sharedTerms: params.similarity.sharedTerms,
    },
    experienceEducationDetails: expEdu.details,
  };
}
