import type { ResourceType, SkillLearningResource } from "../src/types.ts";

interface CatalogEntry {
  canonicalKey: string;
  aliases: string[];
  resources: SkillLearningResource[];
}

const VERIFIED_RESOURCE_CATALOG: CatalogEntry[] = [
  {
    canonicalKey: "python",
    aliases: ["python", "python3", "python 3"],
    resources: [
      {
        title: "The Python Tutorial",
        resourceType: "Official Documentation",
        provider: "Python.org",
        description:
          "Official Python 3 tutorial covering data structures, modules, functions, and standard library fundamentals.",
        url: "https://docs.python.org/3/tutorial/",
      },
      {
        title: "Python Tutorial",
        resourceType: "Beginner-Friendly Website",
        provider: "W3Schools",
        description:
          "Interactive beginner exercises covering Python syntax, loops, functions, and file handling.",
        url: "https://www.w3schools.com/python/",
      },
    ],
  },
  {
    canonicalKey: "javascript",
    aliases: ["javascript", "js", "ecmascript", "es6"],
    resources: [
      {
        title: "JavaScript Guide",
        resourceType: "Official Documentation",
        provider: "MDN Web Docs",
        description:
          "Comprehensive Mozilla guide covering functions, closures, promises, async/await, and modern JavaScript.",
        url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
      },
      {
        title: "JavaScript Tutorial",
        resourceType: "Beginner-Friendly Website",
        provider: "W3Schools",
        description:
          "Step-by-step JavaScript examples covering DOM manipulation, events, and core syntax.",
        url: "https://www.w3schools.com/js/",
      },
    ],
  },
  {
    canonicalKey: "typescript",
    aliases: ["typescript", "ts"],
    resources: [
      {
        title: "The TypeScript Handbook",
        resourceType: "Official Documentation",
        provider: "TypeScriptLang.org",
        description:
          "Official introduction to static types, interfaces, generics, and type narrowing in TypeScript.",
        url: "https://www.typescriptlang.org/docs/handbook/intro.html",
      },
    ],
  },
  {
    canonicalKey: "react",
    aliases: ["react", "react.js", "reactjs", "react hooks"],
    resources: [
      {
        title: "Learn React",
        resourceType: "Official Documentation",
        provider: "React.dev",
        description:
          "Official React learning path covering components, props, state, effects, and interactive UI patterns.",
        url: "https://react.dev/learn",
      },
    ],
  },
  {
    canonicalKey: "nextjs",
    aliases: ["next.js", "nextjs", "next"],
    resources: [
      {
        title: "Next.js Documentation",
        resourceType: "Official Documentation",
        provider: "Next.js by Vercel",
        description:
          "Official documentation covering App Router, routing, server/client components, and data fetching.",
        url: "https://nextjs.org/docs",
      },
    ],
  },
  {
    canonicalKey: "vue",
    aliases: ["vue", "vue.js", "vuejs"],
    resources: [
      {
        title: "Vue.js Introduction Guide",
        resourceType: "Official Documentation",
        provider: "Vue.js",
        description:
          "Official guide introducing Vue reactivity, declarative rendering, and Single-File Components.",
        url: "https://vuejs.org/guide/introduction.html",
      },
    ],
  },
  {
    canonicalKey: "angular",
    aliases: ["angular", "angularjs"],
    resources: [
      {
        title: "Angular Overview",
        resourceType: "Official Documentation",
        provider: "Angular.dev",
        description:
          "Official overview of Angular components, signals, dependency injection, and routing.",
        url: "https://angular.dev/overview",
      },
    ],
  },
  {
    canonicalKey: "redux",
    aliases: ["redux", "redux toolkit"],
    resources: [
      {
        title: "Redux Essentials Tutorial",
        resourceType: "Official Documentation",
        provider: "Redux.js.org",
        description:
          "Official tutorial on predictable state management, slices, and async thunks with Redux Toolkit.",
        url: "https://redux.js.org/tutorials/essentials/part-1-overview-concepts",
      },
    ],
  },
  {
    canonicalKey: "html",
    aliases: ["html", "html5", "semantic html"],
    resources: [
      {
        title: "Structuring Content with HTML",
        resourceType: "Official Documentation",
        provider: "MDN Web Docs",
        description:
          "Core MDN curriculum covering semantic HTML elements, document structure, links, and forms.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content",
      },
      {
        title: "HTML Tutorial",
        resourceType: "Beginner-Friendly Website",
        provider: "W3Schools",
        description:
          "Beginner-friendly reference and interactive editor for HTML tags, attributes, and page layout.",
        url: "https://www.w3schools.com/html/",
      },
    ],
  },
  {
    canonicalKey: "css",
    aliases: ["css", "css3", "flexbox", "css grid", "responsive design"],
    resources: [
      {
        title: "CSS Styling Basics",
        resourceType: "Official Documentation",
        provider: "MDN Web Docs",
        description:
          "Official MDN guide to selectors, the box model, specificity, responsive layout, and modern styling.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Styling_basics",
      },
      {
        title: "CSS Tutorial",
        resourceType: "Beginner-Friendly Website",
        provider: "W3Schools",
        description:
          "Hands-on CSS examples covering flexbox, grid, spacing, and responsive media queries.",
        url: "https://www.w3schools.com/css/",
      },
    ],
  },
  {
    canonicalKey: "tailwind",
    aliases: ["tailwind", "tailwind css", "tailwindcss"],
    resources: [
      {
        title: "Tailwind CSS Installation & Core Concepts",
        resourceType: "Official Documentation",
        provider: "Tailwind CSS",
        description:
          "Official documentation for setting up Tailwind CSS and building responsive utility-first interfaces.",
        url: "https://tailwindcss.com/docs/installation",
      },
    ],
  },
  {
    canonicalKey: "accessibility",
    aliases: ["accessibility", "a11y", "wcag", "ui accessibility", "web accessibility"],
    resources: [
      {
        title: "Web Accessibility Guide",
        resourceType: "Official Documentation",
        provider: "MDN Web Docs",
        description:
          "Learn semantic ARIA roles, keyboard navigation, color contrast, and screen-reader best practices.",
        url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility",
      },
    ],
  },
  {
    canonicalKey: "sql",
    aliases: ["sql", "structured query language", "sql querying"],
    resources: [
      {
        title: "SQL Tutorial",
        resourceType: "Beginner-Friendly Website",
        provider: "W3Schools",
        description:
          "Clear interactive SQL lessons covering SELECT, JOINs, GROUP BY, subqueries, and filtering.",
        url: "https://www.w3schools.com/sql/",
      },
      {
        title: "SQLBolt Interactive Lessons",
        resourceType: "Free Tutorial",
        provider: "SQLBolt",
        description:
          "Interactive browser exercises for practicing SQL queries, joins, and aggregations step by step.",
        url: "https://sqlbolt.com/",
      },
    ],
  },
  {
    canonicalKey: "postgresql",
    aliases: ["postgresql", "postgres", "psql"],
    resources: [
      {
        title: "PostgreSQL Official Tutorial",
        resourceType: "Official Documentation",
        provider: "PostgreSQL.org",
        description:
          "Official PostgreSQL tutorial introducing relational tables, queries, joins, and transactions.",
        url: "https://www.postgresql.org/docs/current/tutorial.html",
      },
      {
        title: "PostgreSQL Practical Tutorial",
        resourceType: "Free Tutorial",
        provider: "PostgreSQL Tutorial",
        description:
          "Practical PostgreSQL examples covering filtering, CTEs, window functions, and schema indexing.",
        url: "https://www.postgresqltutorial.com/",
      },
    ],
  },
  {
    canonicalKey: "mysql",
    aliases: ["mysql"],
    resources: [
      {
        title: "MySQL Getting Started Guide",
        resourceType: "Official Documentation",
        provider: "MySQL.com",
        description:
          "Official documentation for setting up MySQL databases, tables, and running core SQL queries.",
        url: "https://dev.mysql.com/doc/mysql-getting-started/en/",
      },
    ],
  },
  {
    canonicalKey: "sqlite",
    aliases: ["sqlite", "sqlite3"],
    resources: [
      {
        title: "SQLite Quickstart",
        resourceType: "Official Documentation",
        provider: "SQLite.org",
        description:
          "Official quickstart showing how to create local SQLite databases and execute SQL queries.",
        url: "https://www.sqlite.org/quickstart.html",
      },
    ],
  },
  {
    canonicalKey: "mongodb",
    aliases: ["mongodb", "mongo", "nosql"],
    resources: [
      {
        title: "MongoDB Getting Started Tutorial",
        resourceType: "Official Documentation",
        provider: "MongoDB",
        description:
          "Official tutorial on document modeling, CRUD operations, and querying collections in MongoDB.",
        url: "https://www.mongodb.com/docs/manual/tutorial/getting-started/",
      },
    ],
  },
  {
    canonicalKey: "redis",
    aliases: ["redis", "caching"],
    resources: [
      {
        title: "Redis Developer Documentation",
        resourceType: "Official Documentation",
        provider: "Redis.io",
        description:
          "Official developer docs covering Redis data structures, caching patterns, and key expiration.",
        url: "https://redis.io/docs/latest/develop/",
      },
    ],
  },
  {
    canonicalKey: "git",
    aliases: ["git", "version control", "git workflow", "github"],
    resources: [
      {
        title: "Git Reference Documentation",
        resourceType: "Official Documentation",
        provider: "Git-SCM.com",
        description:
          "Official Git documentation covering commits, branching, merging, rebasing, and remote workflows.",
        url: "https://git-scm.com/doc",
      },
      {
        title: "Pro Git Free Book",
        resourceType: "Free Tutorial",
        provider: "Git-SCM.com",
        description:
          "Complete free online book explaining Git internals, collaboration workflows, and troubleshooting.",
        url: "https://git-scm.com/book/en/v2",
      },
    ],
  },
  {
    canonicalKey: "github-actions",
    aliases: ["github actions", "ci/cd", "cicd", "ci cd", "continuous integration"],
    resources: [
      {
        title: "GitHub Actions Quickstart",
        resourceType: "Official Documentation",
        provider: "GitHub Docs",
        description:
          "Official quickstart guide to creating automated build, test, and CI/CD workflows with YAML.",
        url: "https://docs.github.com/en/actions/get-started/quickstart",
      },
    ],
  },
  {
    canonicalKey: "nodejs",
    aliases: ["node.js", "nodejs", "node"],
    resources: [
      {
        title: "Introduction to Node.js",
        resourceType: "Official Documentation",
        provider: "Nodejs.org",
        description:
          "Official Node.js learning guide covering asynchronous runtime fundamentals and HTTP servers.",
        url: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs",
      },
    ],
  },
  {
    canonicalKey: "express",
    aliases: ["express", "express.js", "expressjs"],
    resources: [
      {
        title: "Express Getting Started Guide",
        resourceType: "Official Documentation",
        provider: "Expressjs.com",
        description:
          "Official starter guide covering Express routing, middleware, and REST API server setup.",
        url: "https://expressjs.com/en/starter/installing.html",
      },
    ],
  },
  {
    canonicalKey: "rest",
    aliases: ["rest", "rest api", "rest apis", "restful", "restful apis", "api design"],
    resources: [
      {
        title: "REST Architecture Glossary & Concepts",
        resourceType: "Official Documentation",
        provider: "MDN Web Docs",
        description:
          "Clear explanation of REST architectural constraints, HTTP methods, status codes, and endpoints.",
        url: "https://developer.mozilla.org/en-US/docs/Glossary/REST",
      },
    ],
  },
  {
    canonicalKey: "graphql",
    aliases: ["graphql"],
    resources: [
      {
        title: "Introduction to GraphQL",
        resourceType: "Official Documentation",
        provider: "GraphQL.org",
        description:
          "Official GraphQL guide covering schemas, types, queries, mutations, and resolvers.",
        url: "https://graphql.org/learn/",
      },
    ],
  },
  {
    canonicalKey: "docker",
    aliases: ["docker", "containers", "containerization"],
    resources: [
      {
        title: "Get Started with Docker",
        resourceType: "Official Documentation",
        provider: "Docker Docs",
        description:
          "Official Docker walkthrough covering images, containers, Dockerfiles, and multi-service Compose apps.",
        url: "https://docs.docker.com/get-started/",
      },
    ],
  },
  {
    canonicalKey: "kubernetes",
    aliases: ["kubernetes", "k8s"],
    resources: [
      {
        title: "Kubernetes Basics Tutorial",
        resourceType: "Official Documentation",
        provider: "Kubernetes.io",
        description:
          "Official interactive tutorial covering pods, deployments, services, and scaling workloads.",
        url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
      },
    ],
  },
  {
    canonicalKey: "terraform",
    aliases: ["terraform", "infrastructure as code", "iac"],
    resources: [
      {
        title: "Terraform Tutorials",
        resourceType: "Official Documentation",
        provider: "HashiCorp Developer",
        description:
          "Official hands-on Terraform tutorials for provisioning and managing cloud infrastructure as code.",
        url: "https://developer.hashicorp.com/terraform/tutorials",
      },
    ],
  },
  {
    canonicalKey: "fastapi",
    aliases: ["fastapi"],
    resources: [
      {
        title: "FastAPI User Guide & Tutorial",
        resourceType: "Official Documentation",
        provider: "FastAPI",
        description:
          "Official step-by-step FastAPI tutorial covering path parameters, Pydantic validation, and OpenAPI.",
        url: "https://fastapi.tiangolo.com/tutorial/",
      },
    ],
  },
  {
    canonicalKey: "django",
    aliases: ["django"],
    resources: [
      {
        title: "Writing Your First Django App",
        resourceType: "Official Documentation",
        provider: "Django Project",
        description:
          "Official Django tutorial covering models, views, templates, migrations, and admin setup.",
        url: "https://docs.djangoproject.com/en/stable/intro/tutorial01/",
      },
    ],
  },
  {
    canonicalKey: "flask",
    aliases: ["flask"],
    resources: [
      {
        title: "Flask Quickstart",
        resourceType: "Official Documentation",
        provider: "Pallets Projects",
        description:
          "Official Flask guide covering routing, HTTP methods, request handling, and templates.",
        url: "https://flask.palletsprojects.com/en/stable/quickstart/",
      },
    ],
  },
  {
    canonicalKey: "pandas",
    aliases: ["pandas"],
    resources: [
      {
        title: "Pandas Getting Started Tutorials",
        resourceType: "Official Documentation",
        provider: "PyData Pandas",
        description:
          "Official guides on DataFrames, filtering, grouping, merging, and tabular data cleaning.",
        url: "https://pandas.pydata.org/docs/getting_started/index.html",
      },
    ],
  },
  {
    canonicalKey: "numpy",
    aliases: ["numpy"],
    resources: [
      {
        title: "NumPy: The Absolute Basics for Beginners",
        resourceType: "Official Documentation",
        provider: "NumPy.org",
        description:
          "Official beginner introduction to n-dimensional arrays, vectorization, and numerical operations.",
        url: "https://numpy.org/doc/stable/user/absolute_beginners.html",
      },
    ],
  },
  {
    canonicalKey: "scikit-learn",
    aliases: ["scikit-learn", "sklearn", "machine learning"],
    resources: [
      {
        title: "Scikit-learn Getting Started",
        resourceType: "Official Documentation",
        provider: "Scikit-learn.org",
        description:
          "Official tutorial introducing estimators, preprocessing pipelines, and model evaluation.",
        url: "https://scikit-learn.org/stable/getting_started.html",
      },
    ],
  },
  {
    canonicalKey: "pytorch",
    aliases: ["pytorch", "torch"],
    resources: [
      {
        title: "PyTorch Learn the Basics",
        resourceType: "Official Documentation",
        provider: "PyTorch.org",
        description:
          "Official PyTorch beginner tutorial covering tensors, datasets, autograd, and neural networks.",
        url: "https://pytorch.org/tutorials/beginner/basics/intro.html",
      },
    ],
  },
  {
    canonicalKey: "tensorflow",
    aliases: ["tensorflow", "keras"],
    resources: [
      {
        title: "TensorFlow Official Tutorials",
        resourceType: "Official Documentation",
        provider: "TensorFlow.org",
        description:
          "Official tutorials for building, training, and evaluating machine learning models with TensorFlow.",
        url: "https://www.tensorflow.org/tutorials",
      },
    ],
  },
  {
    canonicalKey: "tableau",
    aliases: ["tableau"],
    resources: [
      {
        title: "Tableau Get Started Tutorial",
        resourceType: "Official Documentation",
        provider: "Tableau Help",
        description:
          "Official step-by-step tutorial on connecting data sources, building views, and designing dashboards.",
        url: "https://help.tableau.com/current/guides/get-started-tutorial/en-us/get-started-tutorial-home.htm",
      },
    ],
  },
  {
    canonicalKey: "power-bi",
    aliases: ["power bi", "powerbi"],
    resources: [
      {
        title: "Get Started with Power BI Learning Path",
        resourceType: "Official Documentation",
        provider: "Microsoft Learn",
        description:
          "Free official Microsoft Learn modules covering Power BI Desktop, data modeling, and visuals.",
        url: "https://learn.microsoft.com/en-us/training/powerplatform/power-bi",
      },
    ],
  },
  {
    canonicalKey: "excel",
    aliases: ["excel", "microsoft excel", "spreadsheets"],
    resources: [
      {
        title: "Excel Help & Learning",
        resourceType: "Official Documentation",
        provider: "Microsoft Support",
        description:
          "Official tutorials on Excel formulas, PivotTables, lookup functions, and data visualization.",
        url: "https://support.microsoft.com/en-us/excel",
      },
    ],
  },
  {
    canonicalKey: "aws",
    aliases: ["aws", "amazon web services"],
    resources: [
      {
        title: "Getting Started with AWS",
        resourceType: "Official Documentation",
        provider: "Amazon Web Services",
        description:
          "Official AWS fundamentals and hands-on cloud tutorials for compute, storage, and IAM.",
        url: "https://aws.amazon.com/getting-started/",
      },
    ],
  },
  {
    canonicalKey: "gcp",
    aliases: ["gcp", "google cloud", "google cloud platform"],
    resources: [
      {
        title: "Get Started with Google Cloud",
        resourceType: "Official Documentation",
        provider: "Google Cloud Docs",
        description:
          "Official overview and quickstart guides for Google Cloud compute, storage, and deployment tools.",
        url: "https://cloud.google.com/docs/get-started",
      },
    ],
  },
  {
    canonicalKey: "azure",
    aliases: ["azure", "microsoft azure"],
    resources: [
      {
        title: "Microsoft Azure Training",
        resourceType: "Official Documentation",
        provider: "Microsoft Learn",
        description:
          "Free official learning paths covering Azure cloud fundamentals, networking, and app hosting.",
        url: "https://learn.microsoft.com/en-us/training/azure/",
      },
    ],
  },
  {
    canonicalKey: "linux",
    aliases: ["linux", "bash", "shell scripting", "command line", "cli"],
    resources: [
      {
        title: "The Linux Command Line for Beginners",
        resourceType: "Free Tutorial",
        provider: "Ubuntu Tutorials",
        description:
          "Beginner-friendly hands-on guide to navigating files, permissions, and shell commands in Linux.",
        url: "https://ubuntu.com/tutorials/command-line-for-beginners",
      },
    ],
  },
  {
    canonicalKey: "jest",
    aliases: ["jest"],
    resources: [
      {
        title: "Jest Getting Started",
        resourceType: "Official Documentation",
        provider: "Jestjs.io",
        description:
          "Official Jest documentation on writing unit tests, matchers, mocks, and async test suites.",
        url: "https://jestjs.io/docs/getting-started",
      },
    ],
  },
  {
    canonicalKey: "vitest",
    aliases: ["vitest"],
    resources: [
      {
        title: "Vitest Getting Started Guide",
        resourceType: "Official Documentation",
        provider: "Vitest.dev",
        description:
          "Official guide to fast unit and component testing with Vitest in Vite-based projects.",
        url: "https://vitest.dev/guide/",
      },
    ],
  },
  {
    canonicalKey: "pytest",
    aliases: ["pytest"],
    resources: [
      {
        title: "Pytest Get Started",
        resourceType: "Official Documentation",
        provider: "Pytest.org",
        description:
          "Official guide to writing concise unit tests, assertions, and fixtures in Python with pytest.",
        url: "https://docs.pytest.org/en/stable/getting-started.html",
      },
    ],
  },
  {
    canonicalKey: "playwright",
    aliases: ["playwright", "end-to-end testing", "e2e testing"],
    resources: [
      {
        title: "Playwright Installation & First Test",
        resourceType: "Official Documentation",
        provider: "Playwright.dev",
        description:
          "Official guide to writing reliable browser end-to-end tests and assertions with Playwright.",
        url: "https://playwright.dev/docs/intro",
      },
    ],
  },
  {
    canonicalKey: "cypress",
    aliases: ["cypress"],
    resources: [
      {
        title: "Cypress Getting Started",
        resourceType: "Official Documentation",
        provider: "Cypress Docs",
        description:
          "Official guide introducing end-to-end and component testing workflows in Cypress.",
        url: "https://docs.cypress.io/app/get-started/why-cypress",
      },
    ],
  },
  {
    canonicalKey: "java",
    aliases: ["java"],
    resources: [
      {
        title: "Learn Java",
        resourceType: "Official Documentation",
        provider: "Dev.java",
        description:
          "Official Java learning portal covering object-oriented fundamentals, collections, and streams.",
        url: "https://dev.java/learn/",
      },
    ],
  },
  {
    canonicalKey: "spring-boot",
    aliases: ["spring boot", "spring"],
    resources: [
      {
        title: "Building an Application with Spring Boot",
        resourceType: "Official Documentation",
        provider: "Spring.io",
        description:
          "Official Spring guide showing how to structure REST controllers and services with Spring Boot.",
        url: "https://spring.io/guides/gs/spring-boot",
      },
    ],
  },
  {
    canonicalKey: "go",
    aliases: ["go", "golang"],
    resources: [
      {
        title: "Go Getting Started Tutorial",
        resourceType: "Official Documentation",
        provider: "Go.dev",
        description:
          "Official Go tutorial covering packages, modules, functions, and idiomatic Go syntax.",
        url: "https://go.dev/doc/tutorial/getting-started",
      },
    ],
  },
  {
    canonicalKey: "rust",
    aliases: ["rust"],
    resources: [
      {
        title: "The Rust Programming Language Book",
        resourceType: "Official Documentation",
        provider: "Rust-Lang.org",
        description:
          "Official free online book teaching ownership, borrowing, structs, enums, and Cargo.",
        url: "https://doc.rust-lang.org/book/",
      },
    ],
  },
  {
    canonicalKey: "cpp",
    aliases: ["c++", "cpp"],
    resources: [
      {
        title: "Learn C++ Free Tutorial",
        resourceType: "Free Tutorial",
        provider: "LearnCpp.com",
        description:
          "Structured free C++ lessons covering memory management, templates, STL containers, and modern C++.",
        url: "https://www.learncpp.com/",
      },
    ],
  },
  {
    canonicalKey: "csharp",
    aliases: ["c#", "csharp", ".net", "dotnet"],
    resources: [
      {
        title: "A Tour of C#",
        resourceType: "Official Documentation",
        provider: "Microsoft Learn",
        description:
          "Official Microsoft guide introducing C# types, classes, LINQ, and asynchronous programming.",
        url: "https://learn.microsoft.com/en-us/dotnet/csharp/tour-of-csharp/",
      },
    ],
  },
  {
    canonicalKey: "ruby",
    aliases: ["ruby", "ruby on rails"],
    resources: [
      {
        title: "Ruby in Twenty Minutes",
        resourceType: "Official Documentation",
        provider: "Ruby-Lang.org",
        description:
          "Official quickstart introducing Ruby syntax, blocks, classes, and interactive REPL usage.",
        url: "https://www.ruby-lang.org/en/documentation/quickstart/",
      },
    ],
  },
  {
    canonicalKey: "php",
    aliases: ["php"],
    resources: [
      {
        title: "PHP Getting Started Manual",
        resourceType: "Official Documentation",
        provider: "PHP.net",
        description:
          "Official PHP manual covering installation, request handling, and core language syntax.",
        url: "https://www.php.net/manual/en/getting-started.php",
      },
    ],
  },
  {
    canonicalKey: "swift",
    aliases: ["swift", "ios"],
    resources: [
      {
        title: "A Swift Tour",
        resourceType: "Official Documentation",
        provider: "Swift.org",
        description:
          "Official Swift guided tour covering optionals, protocols, structs, closures, and concurrency.",
        url: "https://docs.swift.org/swift-book/documentation/the-swift-programming-language/guidedtour/",
      },
    ],
  },
  {
    canonicalKey: "kotlin",
    aliases: ["kotlin", "android"],
    resources: [
      {
        title: "Get Started with Kotlin",
        resourceType: "Official Documentation",
        provider: "KotlinLang.org",
        description:
          "Official Kotlin documentation covering null safety, data classes, coroutines, and JVM interop.",
        url: "https://kotlinlang.org/docs/getting-started.html",
      },
    ],
  },
  {
    canonicalKey: "figma",
    aliases: ["figma", "ui design", "wireframing", "prototyping"],
    resources: [
      {
        title: "Get Started with Figma",
        resourceType: "Official Documentation",
        provider: "Figma Help Center",
        description:
          "Official guides on frames, auto-layout, components, design tokens, and interactive prototyping.",
        url: "https://help.figma.com/hc/en-us/categories/360002051613-Get-started",
      },
    ],
  },
  {
    canonicalKey: "agile",
    aliases: ["agile", "scrum", "agile methodology"],
    resources: [
      {
        title: "The Official Scrum Guide",
        resourceType: "Official Documentation",
        provider: "ScrumGuides.org",
        description:
          "Concise official guide defining Scrum roles, sprint planning, retrospectives, and iterative delivery.",
        url: "https://scrumguides.org/scrum-guide.html",
      },
    ],
  },
];

// Build fast alias lookup map
const ALIAS_MAP = new Map<string, CatalogEntry>();
for (const entry of VERIFIED_RESOURCE_CATALOG) {
  for (const alias of entry.aliases) {
    ALIAS_MAP.set(alias.toLowerCase(), entry);
  }
}

function findCatalogResourcesForSkill(skillName: string): SkillLearningResource[] {
  const normalized = skillName.trim().toLowerCase();
  if (!normalized) return [];

  // 1. Exact alias match
  const exact = ALIAS_MAP.get(normalized);
  if (exact) {
    return exact.resources;
  }

  // 2. Clean punctuation variations (e.g. "PostgreSQL / SQL", "React (Hooks)")
  const cleaned = normalized
    .replace(/[()[\],/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const cleanedMatch = ALIAS_MAP.get(cleaned);
  if (cleanedMatch) {
    return cleanedMatch.resources;
  }

  // 3. Word-boundary match for compound skill names like "PostgreSQL Database" or "Python Scripting"
  const words = cleaned.split(" ").filter(Boolean);
  const matchedEntries: CatalogEntry[] = [];
  const seenKeys = new Set<string>();

  // Check multi-word aliases contained as whole phrases first
  for (const entry of VERIFIED_RESOURCE_CATALOG) {
    for (const alias of entry.aliases) {
      if (alias.length < 3 && words.length > 1) continue; // avoid tiny false matches like "go" inside longer phrases
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, "i");
      if (regex.test(cleaned) && !seenKeys.has(entry.canonicalKey)) {
        seenKeys.add(entry.canonicalKey);
        matchedEntries.push(entry);
      }
    }
  }

  const collected: SkillLearningResource[] = [];
  for (const entry of matchedEntries) {
    for (const res of entry.resources) {
      collected.push(res);
      if (collected.length >= 2) return collected;
    }
  }

  return collected;
}

// URL live verification cache (6-hour TTL)
const URL_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const urlVerificationCache = new Map<
  string,
  { valid: boolean; checkedAt: number }
>();

const BLOCKED_HOSTS = new Set([
  "example.com",
  "www.example.com",
  "placeholder.com",
  "via.placeholder.com",
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
]);

function isWellFormedPublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".") || BLOCKED_HOSTS.has(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export async function verifyResourceUrlLive(
  rawUrl: string,
  skillName: string,
  isFromCuratedCatalog: boolean
): Promise<boolean> {
  const url = rawUrl.trim();
  if (!isWellFormedPublicHttpsUrl(url)) {
    return false;
  }

  const cacheKey = `${url}::${isFromCuratedCatalog ? "curated" : skillName.toLowerCase()}`;
  const cached = urlVerificationCache.get(cacheKey);
  if (cached && Date.now() - cached.checkedAt < URL_CACHE_TTL_MS) {
    return cached.valid;
  }

  let isValid = false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1800);

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (response.ok && response.status >= 200 && response.status < 400) {
      // Read a small snippet to detect soft-404 pages without downloading huge bodies
      const reader = response.body?.getReader();
      let snippet = "";
      if (reader) {
        const decoder = new TextDecoder();
        let bytesRead = 0;
        while (bytesRead < 6000) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            snippet += decoder.decode(value, { stream: true });
            bytesRead += value.byteLength;
          }
        }
        await reader.cancel().catch(() => undefined);
      }

      const titleMatch = snippet.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const titleLower = (titleMatch?.[1] ?? "").toLowerCase();
      const looksLikeErrorPage =
        titleLower.includes("404") ||
        titleLower.includes("page not found") ||
        titleLower.includes("not found") ||
        titleLower.includes("access denied") ||
        titleLower.includes("error");

      if (!looksLikeErrorPage) {
        if (isFromCuratedCatalog) {
          isValid = true;
        } else {
          // For AI-suggested URLs, ensure it didn't redirect to an unrelated root homepage
          const originalParsed = new URL(url);
          const finalParsed = new URL(response.url || url);
          const redirectedToBareRoot =
            originalParsed.pathname.length > 2 && finalParsed.pathname === "/";
          const skillTokens = skillName
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .filter((t) => t.length >= 2);
          const snippetLower = snippet.toLowerCase();
          const mentionsTopic =
            skillTokens.length === 0 ||
            skillTokens.some(
              (tok) =>
                snippetLower.includes(tok) ||
                finalParsed.href.toLowerCase().includes(tok)
            );
          isValid = !redirectedToBareRoot && mentionsTopic;
        }
      }
    }
  } catch {
    isValid = false;
  } finally {
    clearTimeout(timeout);
  }

  urlVerificationCache.set(cacheKey, { valid: isValid, checkedAt: Date.now() });
  return isValid;
}

export interface CandidateResourceInput {
  title: string;
  resourceType: ResourceType;
  provider: string;
  description: string;
  url?: string;
}

const TRUSTED_AI_RESOURCE_DOMAINS = [
  "docs.python.org",
  "developer.mozilla.org",
  "react.dev",
  "www.w3schools.com",
  "git-scm.com",
  "www.typescriptlang.org",
  "www.postgresql.org",
  "docs.docker.com",
  "graphql.org",
  "nodejs.org",
  "expressjs.com",
  "tailwindcss.com",
  "nextjs.org",
  "kubernetes.io",
  "redis.io",
  "www.mongodb.com",
  "fastapi.tiangolo.com",
  "docs.djangoproject.com",
  "flask.palletsprojects.com",
  "pandas.pydata.org",
  "numpy.org",
  "scikit-learn.org",
  "learn.microsoft.com",
  "aws.amazon.com",
  "cloud.google.com",
  "docs.github.com",
  "jestjs.io",
  "vitest.dev",
  "docs.pytest.org",
  "playwright.dev",
  "docs.cypress.io",
  "vuejs.org",
  "angular.dev",
  "dev.java",
  "go.dev",
  "doc.rust-lang.org",
  "developer.hashicorp.com",
  "pytorch.org",
  "www.tensorflow.org",
  "web.dev",
  "sqlbolt.com",
  "www.freecodecamp.org",
  "khanacademy.org",
  "www.khanacademy.org",
];

function isTrustedResourceDomain(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return TRUSTED_AI_RESOURCE_DOMAINS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

export async function resolveVerifiedResourcesForSkill(
  skillName: string,
  aiCandidates: CandidateResourceInput[]
): Promise<SkillLearningResource[]> {
  const curated = findCatalogResourcesForSkill(skillName);

  const candidatesWithSource: Array<{
    resource: SkillLearningResource;
    isCurated: boolean;
  }> = [];
  const seenUrls = new Set<string>();

  for (const item of curated) {
    const normUrl = item.url.trim();
    if (!seenUrls.has(normUrl)) {
      seenUrls.add(normUrl);
      candidatesWithSource.push({ resource: item, isCurated: true });
    }
  }

  // Only inspect AI-provided URLs if we have fewer than 2 curated resources AND the URL belongs to a known trusted documentation/learning platform
  if (candidatesWithSource.length < 2) {
    for (const aiItem of aiCandidates) {
      const candidateUrl = typeof aiItem.url === "string" ? aiItem.url.trim() : "";
      if (
        !candidateUrl ||
        !isWellFormedPublicHttpsUrl(candidateUrl) ||
        !isTrustedResourceDomain(candidateUrl) ||
        seenUrls.has(candidateUrl)
      ) {
        continue;
      }
      seenUrls.add(candidateUrl);
      candidatesWithSource.push({
        resource: {
          title: aiItem.title,
          resourceType: aiItem.resourceType,
          provider: aiItem.provider,
          description: aiItem.description,
          url: candidateUrl,
        },
        isCurated: false,
      });
    }
  }

  if (candidatesWithSource.length === 0) {
    return [];
  }

  // Verify every candidate URL live via HTTP before returning to frontend
  const checks = await Promise.all(
    candidatesWithSource.map(async ({ resource, isCurated }) => {
      const ok = await verifyResourceUrlLive(resource.url, skillName, isCurated);
      return ok ? resource : null;
    })
  );

  return checks.filter((item): item is SkillLearningResource => item !== null).slice(0, 3);
}
