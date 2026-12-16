export interface ApiJsonResponse {
  status: number;
  body: unknown;
}

export interface ApiBinaryResponse {
  status: number;
  buffer?: Buffer;
  headers?: Record<string, string>;
  errorBody?: { error: string };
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

export function handleHealth(): ApiJsonResponse {
  return {
    status: 200,
    body: {
      status: "ok",
      stage: "stage-1-structure-preview",
      timestamp: new Date().toISOString(),
    },
  };
}

export function handleDemoRecruiterActivities(): ApiJsonResponse {
  return {
    status: 200,
    body: {
      isSampleData: true,
      note: "Sample Stage 1 demonstration records. Live PDF resume parsing will be integrated in Stage 2.",
      items: SAMPLE_RECRUITER_ACTIVITIES,
    },
  };
}

export function handleDemoStudentGuides(): ApiJsonResponse {
  return {
    status: 200,
    body: {
      isSampleData: true,
      note: "Illustrative Stage 1 skill-gap guidance examples. Live resume analysis will be integrated in Stage 2.",
      tracks: SAMPLE_STUDENT_GUIDES,
    },
  };
}

export function handleContact(rawBody: unknown): ApiJsonResponse {
  const body = (rawBody ?? {}) as {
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
    return {
      status: 400,
      body: {
        ok: false,
        error: "Please provide your name, a valid email address, and a message.",
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      receivedAt: new Date().toISOString(),
      confirmation: `Thank you, ${name}. Your ${role.toLowerCase()} inquiry has been recorded for the TalentMatch AI team.`,
    },
  };
}
