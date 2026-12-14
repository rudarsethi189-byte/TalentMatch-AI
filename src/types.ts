export type ViewMode = "landing" | "auth" | "recruiter" | "student";

export type UserRole = "student" | "recruiter";

export type AuthTabMode = "login" | "signup";

export interface UserProfile {
  uid: string;
  role: UserRole;
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface SampleApplicant {
  label: string;
  background: string;
  note: string;
}

export interface RecruiterActivity {
  id: string;
  roleTitle: string;
  department: string;
  targetLocation: string;
  resumeCount: number;
  updatedAt: string;
  status: "Sample Preview" | "Sample Draft";
  jobSummary: string;
  keyCriteria: string[];
  sampleApplicants: SampleApplicant[];
}

export interface StudentSkillGuideTrack {
  trackId: string;
  trackName: string;
  targetRole: string;
  description: string;
  coreExpectations: string[];
  sampleMissingSkills: string[];
  improvementActions: string[];
}

export type ExtractionStatus = "pending" | "extracting" | "success" | "error";

export interface UploadedResumeFile {
  id: string;
  file: File;
  fileName: string;
  fileSize: number;
  status: ExtractionStatus;
  extractedText: string;
  pageCount: number;
  errorMessage: string | null;
}

export const SKILL_CATEGORIES = [
  "Programming Languages",
  "Frameworks and Libraries",
  "Databases",
  "Tools and Technologies",
  "Technical Skills",
  "Soft Skills",
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export type SkillCertainty = "explicit" | "uncertain";

export interface ExtractedSkill {
  name: string;
  category: SkillCategory;
  evidence: string;
  certainty: SkillCertainty;
}

export interface MatchedSkillComparison {
  requiredSkill: string;
  category: SkillCategory;
  resumeSkill: string;
  jdEvidence: string;
  resumeEvidence: string;
  certainty: SkillCertainty;
}

export interface MissingSkillItem {
  name: string;
  category: SkillCategory;
  jdEvidence: string;
  statusLabel: "Not detected in resume";
}

export type EducationLevel =
  | "none"
  | "associate"
  | "bachelor"
  | "master"
  | "phd"
  | "unspecified";

export type ExperienceLevel =
  | "intern"
  | "entry"
  | "mid"
  | "senior"
  | "unspecified";

export interface JdBackgroundRequirements {
  experienceSpecified: boolean;
  minYears: number | null;
  experienceLevel: ExperienceLevel;
  experienceSummary: string;
  experienceEvidence: string;
  educationSpecified: boolean;
  requiredEducationLevel: EducationLevel;
  preferredFields: string[];
  educationSummary: string;
  educationEvidence: string;
}

export interface CandidateBackgroundFacts {
  totalYearsDetected: number | null;
  hasExperienceEvidence: boolean;
  experienceSummary: string;
  experienceEvidence: string[];
  highestEducationLevel: EducationLevel;
  hasEducationEvidence: boolean;
  fieldsDetected: string[];
  educationSummary: string;
  educationEvidence: string[];
  strengths: string[];
  reviewAreas: string[];
  improvementSuggestions: string[];
}

export type FitStatus =
  | "Evaluated"
  | "Neutral"
  | "Insufficient information";

export interface MatchScoreBreakdown {
  finalMatchScore: number; // 0 - 100 (weighted sum)
  skillMatchScore: number; // 0 - 100 (50% weight)
  textSimilarityScore: number; // 0 - 100 (30% weight)
  experienceEducationScore: number; // 0 - 100 (20% weight)
  weights: {
    skill: 0.5;
    textSimilarity: 0.3;
    experienceEducation: 0.2;
  };
  skillStats: {
    matchedCount: number;
    totalRequiredCount: number;
  };
  textSimilarityDetails: {
    cosineSimilarity: number;
    sharedTerms: string[];
  };
  experienceEducationDetails: {
    status: FitStatus;
    explanation: string;
    experienceStatus: FitStatus;
    educationStatus: FitStatus;
    resumeEvidence: string[];
    jdRequirementSummary: string;
  };
}

export type RoadmapStageId =
  | "start-learning"
  | "build-practical-skills"
  | "prepare-for-target-role";

export type LearningLevel = "Beginner" | "Intermediate" | "Advanced";

export type ResourceType =
  | "Official Documentation"
  | "Free Tutorial"
  | "Beginner-Friendly Website";

export interface SkillLearningResource {
  title: string;
  resourceType: ResourceType;
  provider: string;
  description: string;
  url: string;
}

export interface MissingSkillGapDetail {
  skillName: string;
  category: SkillCategory;
  statusLabel: "Not detected in resume";
  whyItMatters: string;
  distinctionNote: string;
}

export interface RoadmapChecklistTask {
  id: string;
  label: string;
}

export interface RoadmapSkillItem {
  id: string;
  skillName: string;
  category: SkillCategory;
  stage: RoadmapStageId;
  learningLevel: LearningLevel;
  whyLearn: string;
  topicsToCover: string[];
  practicalProjectIdea: {
    title: string;
    description: string;
  };
  checklist: RoadmapChecklistTask[];
  resources: SkillLearningResource[];
}

export interface CareerImprovementRoadmapStage {
  id: RoadmapStageId;
  stageNumber: 1 | 2 | 3;
  title:
    | "Start Learning"
    | "Build Practical Skills"
    | "Prepare for the Target Role";
  description: string;
  skills: RoadmapSkillItem[];
}

export interface CareerImprovementRoadmap {
  summary: string;
  reliabilityNote: string;
  stages: CareerImprovementRoadmapStage[];
}

export interface StudentSkillGapAnalysis {
  missingSkillDetails: MissingSkillGapDetail[];
  roadmap: CareerImprovementRoadmap;
}

export interface InterviewAssessmentArea {
  area: string;
  relatedMissingSkill: string;
  assessmentFocus: string;
}

export interface CandidateSkillAnalysis {
  id: string;
  detectedSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
  backgroundFacts?: CandidateBackgroundFacts;
  interviewAssessmentAreas?: InterviewAssessmentArea[];
  scoreBreakdown?: MatchScoreBreakdown;
  error?: string;
}

export interface RecruiterSkillAnalysisResponse {
  jobDescriptionSkills: ExtractedSkill[];
  jdBackgroundRequirements?: JdBackgroundRequirements;
  candidates: CandidateSkillAnalysis[];
  redactedSummary: {
    redactedCount: number;
  };
}

export interface StudentSkillAnalysisResponse {
  jobDescriptionSkills: ExtractedSkill[];
  jdBackgroundRequirements?: JdBackgroundRequirements;
  resumeSkills: ExtractedSkill[];
  matchingSkills: MatchedSkillComparison[];
  notDetectedSkills: MissingSkillItem[];
  backgroundFacts?: CandidateBackgroundFacts;
  scoreBreakdown: MatchScoreBreakdown;
  skillGapAnalysis?: StudentSkillGapAnalysis;
  redactedSummary: {
    redactedCount: number;
  };
}

export interface SavedStudentResume {
  id: string;
  ownerUid: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  extractedText: string;
  storageFileId: string;
  detectedSkills: ExtractedSkill[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SavedStudentAnalysis {
  id: string;
  ownerUid: string;
  resumeId: string;
  resumeFileName: string;
  storageFileId?: string;
  jobTitle: string;
  jobDescription: string;
  finalMatchScore: number;
  skillMatchScore: number;
  textSimilarityScore: number;
  experienceEducationScore: number;
  analysisResult: StudentSkillAnalysisResponse;
  roadmapChecklist: Record<string, boolean>;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SavedRecruiterSession {
  id: string;
  ownerUid: string;
  sessionTitle: string;
  jobDescription: string;
  jobDescriptionSkills: ExtractedSkill[];
  jdBackgroundRequirements?: JdBackgroundRequirements;
  redactedCount: number;
  candidateCount: number;
  topScore: number;
  averageScore: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SavedRecruiterCandidate {
  id: string;
  ownerUid: string;
  sessionId: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  detectedName: string;
  storageFileId: string;
  rank: number;
  finalMatchScore: number;
  skillMatchScore: number;
  textSimilarityScore: number;
  experienceEducationScore: number;
  analysis: CandidateSkillAnalysis;
  createdAt: Date | null;
}


