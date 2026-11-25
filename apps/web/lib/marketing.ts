// Content model for the public marketing site. Mirrors the information
// architecture of harvey.ai: Platform, Apps, Connect, Solutions, Customers,
// Security, Resources, Company.

export type MegaMenuItem = { label: string; href: string; desc?: string; badge?: string };
export type MegaMenuColumn = { heading?: string; items: MegaMenuItem[] };
export type MarketingNavGroup = { label: string; href: string; columns: MegaMenuColumn[] };

export const MARKETING_NAV: MarketingNavGroup[] = [
  {
    label: "Products",
    href: "/platform",
    columns: [
      {
        heading: "Platform",
        items: [
          { label: "Overview", href: "/platform", desc: "One platform for all legal AI work" },
          { label: "Agents", href: "/platform/agents", desc: "AI agents designed for legal work" },
          { label: "Vault", href: "/platform/vault", desc: "Store and analyze legal documents" },
          { label: "Knowledge", href: "/platform/knowledge", desc: "Legal, regulatory, and tax research" },
          { label: "Spaces", href: "/platform/spaces", desc: "Secure, shared legal workspaces" },
          { label: "Command Center", href: "/platform/command-center", desc: "Analytics to lead AI transformation" },
          { label: "Memory", href: "/platform/memory", desc: "AI that remembers your preferences" },
          { label: "Review Tables", href: "/platform/review-tables", desc: "Connected, cited tables your team builds on" },
          { label: "Legal Work Orchestration", href: "/platform/legal-work-orchestration", desc: "Orchestrate legal work with agents" },
        ],
      },
      {
        heading: "Apps",
        items: [
          { label: "Contract Intelligence", href: "/apps/contract-intelligence", desc: "AI contract review and negotiation" },
          { label: "Horizon Scanning", href: "/apps/horizon-scanning", desc: "Track and act on regulatory changes" },
          { label: "Intake", href: "/apps/intake", desc: "Capture and resolve legal requests" },
          { label: "Facts & Chronologies", href: "/apps/facts-chronologies", desc: "Connect facts, strengthen your case", badge: "New" },
        ],
      },
      {
        heading: "Connect",
        items: [
          { label: "Connector Library", href: "/connect", desc: "Connect your tools to Harvey via MCP", badge: "New" },
          { label: "Ecosystem", href: "/connect#ecosystem", desc: "Use Harvey wherever you work" },
        ],
      },
    ],
  },
  {
    label: "Solutions",
    href: "/solutions",
    columns: [
      {
        heading: "Overview",
        items: [
          { label: "For In-House Teams", href: "/solutions/in-house" },
          { label: "For Law Firms", href: "/solutions/law-firms" },
          { label: "For Mid-Size Firms", href: "/solutions/mid-size-firms" },
        ],
      },
      {
        heading: "Industries",
        items: [
          { label: "Healthcare & Life Sciences", href: "/solutions/healthcare-life-sciences" },
          { label: "Energy & Utilities", href: "/solutions/energy-utilities" },
          { label: "Technology", href: "/solutions/technology" },
          { label: "Media, Entertainment & Telecom", href: "/solutions/media-entertainment-telecom" },
          { label: "Public Sector", href: "/solutions/public-sector" },
        ],
      },
      {
        heading: "Practice Area & Teams",
        items: [
          { label: "Litigation", href: "/solutions/litigation" },
          { label: "Transactional", href: "/solutions/transactional" },
          { label: "Innovation", href: "/solutions/innovation" },
        ],
      },
      {
        heading: "Featured",
        items: [
          { label: "A New Era of Collaboration for Legal and Professional Services", href: "/customers", desc: "Law firms and professional service networks building new service models together." },
        ],
      },
    ],
  },
  {
    label: "Resources",
    href: "/resources",
    columns: [
      {
        items: [
          { label: "Blog", href: "/blog", desc: "Product updates, insights, and behind-the-scenes" },
          { label: "Resources Hub", href: "/resources", desc: "The latest videos, webinars, guides, and reports" },
          { label: "Research", href: "/resources/research", desc: "Research on the frontier of legal AI" },
          { label: "Press Kit", href: "/resources/press-kit", desc: "Official logos and brand guidelines" },
          { label: "Support Hub", href: "/resources/support", desc: "Product documentation and trainings" },
          { label: "Services", href: "/resources/services", desc: "Harvey's experts, working alongside your team" },
        ],
      },
    ],
  },
  {
    label: "Company",
    href: "/about",
    columns: [
      {
        items: [
          { label: "About", href: "/about", desc: "Who we are and what we're building." },
          { label: "Careers", href: "/careers", desc: "Join our team and help shape the future of professional services." },
          { label: "Newsroom", href: "/newsroom", desc: "Press releases and partnership announcements." },
        ],
      },
    ],
  },
];

// Top-level links without dropdowns, rendered between Solutions and Resources.
export const MARKETING_PLAIN_LINKS: { label: string; href: string }[] = [
  { label: "Customers", href: "/customers" },
  { label: "Security", href: "/security" },
];

export const FOOTER_COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Platform",
    links: [
      { label: "Overview", href: "/platform" },
      { label: "Agents", href: "/platform/agents" },
      { label: "Vault", href: "/platform/vault" },
      { label: "Knowledge", href: "/platform/knowledge" },
      { label: "Spaces", href: "/platform/spaces" },
      { label: "Command Center", href: "/platform/command-center" },
      { label: "Memory", href: "/platform/memory" },
      { label: "Review Tables", href: "/platform/review-tables" },
      { label: "Legal Work Orchestration", href: "/platform/legal-work-orchestration" },
    ],
  },
  {
    title: "Apps",
    links: [
      { label: "Contract Intelligence", href: "/apps/contract-intelligence" },
      { label: "Horizon Scanning", href: "/apps/horizon-scanning" },
      { label: "Intake", href: "/apps/intake" },
      { label: "Facts & Chronologies", href: "/apps/facts-chronologies" },
    ],
  },
  {
    title: "Connect",
    links: [
      { label: "Connector Library", href: "/connect" },
      { label: "Ecosystem", href: "/connect#ecosystem" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "For In-House Teams", href: "/solutions/in-house" },
      { label: "For Law Firms", href: "/solutions/law-firms" },
      { label: "For Mid-Size Firms", href: "/solutions/mid-size-firms" },
      { label: "Healthcare & Life Sciences", href: "/solutions/healthcare-life-sciences" },
      { label: "Energy & Utilities", href: "/solutions/energy-utilities" },
      { label: "Technology", href: "/solutions/technology" },
      { label: "Media, Entertainment & Telecom", href: "/solutions/media-entertainment-telecom" },
      { label: "Public Sector", href: "/solutions/public-sector" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog", href: "/blog" },
      { label: "Resources Hub", href: "/resources" },
      { label: "Research", href: "/resources/research" },
      { label: "Press Kit", href: "/resources/press-kit" },
      { label: "Support Hub", href: "/resources/support" },
      { label: "Services", href: "/resources/services" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Careers", href: "/careers" },
      { label: "Newsroom", href: "/newsroom" },
      { label: "Customers", href: "/customers" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/legal" },
      { label: "Terms", href: "/legal" },
      { label: "Your Privacy Choices", href: "/legal" },
    ],
  },
];

export type ProductPage = {
  slug: string;
  name: string;
  eyebrow: string;
  tagline: string;
  intro: string;
  features: { title: string; body: string }[];
  related: string[];
};

export const PLATFORM_PRODUCTS: ProductPage[] = [
  {
    slug: "agents",
    name: "Agents",
    eyebrow: "Platform",
    tagline: "AI agents designed for legal work",
    intro:
      "Orchestrate complex legal work with agents that plan, route, and execute multi-step tasks — with a human approval gate before anything is written, sent, or deleted.",
    features: [
      { title: "Task routing", body: "Break a matter-level objective into steps and route each to the right agent or tool, automatically." },
      { title: "Scheduled and triggered runs", body: "Agents run on a schedule or on events — a new document, a matter update, a connector change." },
      { title: "Human approval gates", body: "Writes, sends, and deletes pause for explicit confirmation. Nothing irreversible happens without a person." },
      { title: "Permission inheritance", body: "An agent inherits the permissions of whoever triggered it. No shared service identity, ever." },
    ],
    related: ["legal-work-orchestration", "review-tables", "spaces"],
  },
  {
    slug: "vault",
    name: "Vault",
    eyebrow: "Platform",
    tagline: "Store and analyze legal documents",
    intro:
      "A secure document vault for every matter: upload, ingestion, versioning, and page-level extraction — with every answer traceable to a document and page.",
    features: [
      { title: "Ingestion pipeline", body: "Upload → extract → chunk → index, with a live progress state and page anchors preserved." },
      { title: "Versioning and retention", body: "Documents are soft-deleted with retention policies; Postgres is the source of truth and indexes are disposable." },
      { title: "Permission-scoped search", body: "Permissions resolve before retrieval — the permitted document set is computed first, then searched." },
      { title: "Matter-native organization", body: "Every document carries its matter and ACL, so access is structural, not bolted on." },
    ],
    related: ["knowledge", "review-tables", "legal-work-orchestration"],
  },
  {
    slug: "knowledge",
    name: "Knowledge",
    eyebrow: "Platform",
    tagline: "Legal, regulatory, and tax research",
    intro:
      "Grounded research over your own documents and matters — plus legal, regulatory, and tax sources — with citations on every factual claim.",
    features: [
      { title: "Hybrid retrieval", body: "Permission-scoped hybrid search with reranking keeps page anchors on every result." },
      { title: "Inline citations", body: "Every factual sentence in an answer traces to a document, version, and page." },
      { title: "Automated citation check", body: "A CI-enforced check verifies that supported claims carry working citations." },
      { title: "Fail closed", body: "If the permission service is unavailable, retrieval returns no results — never a leak.", },
    ],
    related: ["vault", "agents", "memory"],
  },
  {
    slug: "spaces",
    name: "Spaces",
    eyebrow: "Platform",
    tagline: "Secure, shared legal workspaces",
    intro:
      "Bring firms, clients, and co-counsel into one shared workspace, with the governance and ethical walls that sensitive legal work demands.",
    features: [
      { title: "Shared matter context", body: "Clients, co-counsel, and internal teams work from the same documents and threads." },
      { title: "Ethical walls", body: "Workspace and matter scoping is structural — every row carries a workspace_id." },
      { title: "Row-level security", body: "Postgres RLS is a second line of defence behind application-level permission checks." },
      { title: "Auditable by default", body: "Every prompt, retrieval, tool call, and export lands in an append-only audit log." },
    ],
    related: ["vault", "agents", "command-center"],
  },
  {
    slug: "command-center",
    name: "Command Center",
    eyebrow: "Platform",
    tagline: "Analytics to lead AI transformation",
    intro:
      "See who's using Harvey, on what work, across teams, practice groups, and offices — and benchmark against comparable organizations.",
    features: [
      { title: "Adoption analytics", body: "Track active users, product usage, and matter coverage across the firm." },
      { title: "Peer benchmarking", body: "Compare your rollout against organizations at a similar stage." },
      { title: "Power-user visibility", body: "Identify the teams getting the most value and replicate what works." },
      { title: "Audit-grade logs", body: "Usage data comes from the same append-only audit trail as everything else." },
    ],
    related: ["memory", "agents", "spaces"],
  },
  {
    slug: "memory",
    name: "Memory",
    eyebrow: "Platform",
    tagline: "AI that remembers your preferences",
    intro:
      "Harvey learns how you like to work — preferred formats, citation style, jurisdiction focus — so every answer starts where you left off.",
    features: [
      { title: "Preference learning", body: "Formatting, tone, and jurisdiction preferences persist across threads and matters." },
      { title: "Matter-aware context", body: "Memory is scoped to your permissions — it never surfaces context you can't access." },
      { title: "Inspectable and editable", body: "Users can review and delete what the system remembers about them." },
      { title: "No cross-customer learning", body: "Preferences stay inside your workspace. Customer data is never used to train models.", },
    ],
    related: ["knowledge", "agents", "spaces"],
  },
  {
    slug: "review-tables",
    name: "Review Tables",
    eyebrow: "Platform",
    tagline: "Connected, cited tables your team builds on",
    intro:
      "Extract structured answers across hundreds of documents into review tables where every cell links back to its source — then build on them with agents.",
    features: [
      { title: "Document-set extraction", body: "Define columns once; Harvey fills them across the whole vault with page-level citations." },
      { title: "Cited cells", body: "Every extracted value carries a citation to document, version, and page." },
      { title: "Agent-ready output", body: "Tables feed directly into workflows and agents as structured input." },
      { title: "Collaborative review", body: "Teams annotate, correct, and export — corrections feed back into retrieval quality." },
    ],
    related: ["vault", "agents", "legal-work-orchestration"],
  },
  {
    slug: "legal-work-orchestration",
    name: "Legal Work Orchestration",
    eyebrow: "Platform",
    tagline: "Orchestrate legal work with agents",
    intro:
      "Compose agents, review tables, vault content, and connectors into repeatable workflows — run once or on a schedule, always under human oversight.",
    features: [
      { title: "Composable workflows", body: "Chain retrieval, extraction, drafting, and review steps into named, versioned workflows." },
      { title: "Runs and run steps", body: "Every execution is recorded step-by-step with inputs, outputs, cost, and status." },
      { title: "Approval gates", body: "Any step that writes, sends, or deletes pauses for human confirmation." },
      { title: "Trigger on events", body: "Start a workflow from a schedule, a document upload, or a connector event." },
    ],
    related: ["agents", "review-tables", "vault"],
  },
];

export const APPS: ProductPage[] = [
  {
    slug: "contract-intelligence",
    name: "Contract Intelligence",
    eyebrow: "App",
    tagline: "AI contract review and negotiation",
    intro:
      "Accelerate routine reviews, sharpen negotiations, and surface portfolio-wide insights across your contract repository.",
    features: [
      { title: "First-pass review", body: "Extract key terms, flag deviations from your playbook, and summarize risk in minutes." },
      { title: "Negotiation support", body: "Generate redlines and fallback language grounded in your precedent library." },
      { title: "Portfolio analytics", body: "See term trends, renewal exposure, and liability concentration across thousands of contracts." },
      { title: "Cited findings", body: "Every extracted term links to the clause and page it came from." },
    ],
    related: ["vault", "review-tables", "knowledge"],
  },
  {
    slug: "horizon-scanning",
    name: "Horizon Scanning",
    eyebrow: "App",
    tagline: "Track and act on regulatory changes",
    intro:
      "Monitor regulatory, legislative, and enforcement developments that affect your clients or business — and get cited briefings before they become problems.",
    features: [
      { title: "Continuous monitoring", body: "Scheduled agents watch the sources that matter to each matter or business unit." },
      { title: "Impact briefs", body: "Each development is summarized with the 'so what' for your specific context." },
      { title: "Source-grounded", body: "Every claim in a brief cites the underlying document or public source." },
      { title: "Escalation paths", body: "Route material changes to the right owner with an approval-gated notification." },
    ],
    related: ["agents", "knowledge", "legal-work-orchestration"],
  },
  {
    slug: "intake",
    name: "Intake",
    eyebrow: "App",
    tagline: "Capture and resolve legal requests",
    intro:
      "Turn a flood of legal requests into triaged, routed, and often fully answered work — with full audit trail from request to resolution.",
    features: [
      { title: "Structured capture", body: "Requests arrive via forms, email, or chat and are normalized into a consistent schema." },
      { title: "Auto-triage", body: "Classify by practice area, urgency, and precedent — route to the right owner automatically." },
      { title: "Knowledge-grounded answers", body: "Routine requests get cited answers drafted from your vault and knowledge base." },
      { title: "SLA visibility", body: "Track turnaround, backlog, and resolution rates in Command Center." },
    ],
    related: ["agents", "knowledge", "spaces"],
  },
  {
    slug: "facts-chronologies",
    name: "Facts & Chronologies",
    eyebrow: "App",
    tagline: "Connect facts, strengthen your case",
    intro:
      "Build litigation-ready chronologies and fact patterns from your document sets — every entry linked to the page it came from.",
    features: [
      { title: "Chronology builder", body: "Extract dated events across a document set into a sortable, cited timeline." },
      { title: "Fact linking", body: "Connect assertions to supporting documents and flag gaps in the record." },
      { title: "Deposition and discovery support", body: "Cross-reference testimony against produced documents instantly." },
      { title: "Export ready", body: "Chronologies export to standard litigation formats with citations intact.", },
    ],
    related: ["vault", "review-tables", "agents"],
  },
];

export const SOLUTION_PAGES: Record<string, { name: string; eyebrow: string; intro: string; points: { title: string; body: string }[] }> = {
  "in-house": {
    name: "For In-House Teams",
    eyebrow: "Solutions",
    intro: "Manage your contracts intelligently, optimize external counsel relationships, and hand the repetitive work to agents.",
    points: [
      { title: "Contract lifecycle", body: "Review, negotiate, and track obligations across your entire contract portfolio." },
      { title: "Outside counsel management", body: "Benchmark firms, track spend, and route work to the right team automatically." },
      { title: "Regulatory horizon", body: "See regulatory change coming and brief the business before it lands." },
      { title: "Intake at scale", body: "Resolve routine legal requests with cited answers, freeing the team for strategic work." },
    ],
  },
  "law-firms": {
    name: "For Law Firms",
    eyebrow: "Solutions",
    intro: "Run every client matter securely on one platform, with your lawyers and agents working from the same context.",
    points: [
      { title: "Matter-centric work", body: "Documents, threads, tables, and agents all live inside the matter — with ethical walls enforced structurally." },
      { title: "Client confidentiality", body: "Permission-scoped retrieval means no user ever sees a document outside their matters." },
      { title: "New service models", body: "Fixed-fee, volume, and automated review offerings become economically viable." },
      { title: "Leverage without headcount", body: "Associates get partner-level research support; partners get leverage without adding leverage risk." },
    ],
  },
  "mid-size-firms": {
    name: "For Mid-Size Firms",
    eyebrow: "Solutions",
    intro: "Compete with the largest firms on capability without their infrastructure budget.",
    points: [
      { title: "Four workflows to start", body: "Contract review, regulatory monitoring, intake triage, and chronology building — proven starting points." },
      { title: "No infrastructure team required", body: "Managed platform, SSO and SCIM included, indexes that rebuild themselves." },
      { title: "Matter economics", body: "See which matters benefit most and where AI actually pays for itself." },
      { title: "Expand capacity", body: "Take on more complex work without proportionally growing headcount." },
    ],
  },
  "healthcare-life-sciences": {
    name: "Healthcare & Life Sciences",
    eyebrow: "Solutions · Industries",
    intro: "Regulatory complexity is your product. Harvey keeps you ahead of it.",
    points: [
      { title: "FDA and EMA monitoring", body: "Track guidance, warning letters, and approval pathways across jurisdictions." },
      { title: "Clinical trial documentation", body: "Review protocols, consents, and CSRs with cited extraction." },
      { title: "Privacy and compliance", body: "HIPAA-aware workflows with region pinning and audit logging." },
      { title: "Transactional support", body: "Licensing, M&A, and partnership agreements reviewed against your playbook." },
    ],
  },
  "energy-utilities": {
    name: "Energy & Utilities",
    eyebrow: "Solutions · Industries",
    intro: "Navigate energy transition regulation, project finance, and operational risk with cited, permission-scoped AI.",
    points: [
      { title: "Regulatory tracking", body: "Monitor FERC, state PUC, and international energy regulation changes." },
      { title: "Project documentation", body: "PPAs, interconnection agreements, and permits reviewed and extracted at scale." },
      { title: "Litigation support", body: "Chronologies and fact patterns built across decades of operational records." },
      { title: "Contract portfolio", body: "Surface take-or-pay exposure, renewal windows, and change-of-law clauses." },
    ],
  },
  "technology": {
    name: "Technology",
    eyebrow: "Solutions · Industries",
    intro: "Move at product speed while legal keeps pace — IP, privacy, and commercial work on one platform.",
    points: [
      { title: "IP portfolio management", body: "Patent, trademark, and open-source obligations tracked with cited records." },
      { title: "Privacy requests", body: "DSARs and privacy impact assessments grounded in your actual data practices." },
      { title: "Vendor and customer contracts", body: "High-volume review against your standard positions." },
      { title: "Product counsel workflow", body: "Feature-launch checklists and risk memos generated from precedent." },
    ],
  },
  "media-entertainment-telecom": {
    name: "Media, Entertainment & Telecom",
    eyebrow: "Solutions · Industries",
    intro: "Content, spectrum, and subscriber agreements — reviewed with the speed your business demands.",
    points: [
      { title: "Content licensing", body: "Review talent, distribution, and syndication agreements against rights obligations." },
      { title: "Spectrum and regulatory", body: "Track FCC and international spectrum proceedings that affect your roadmap." },
      { title: "Subscriber agreements", body: "Analyze terms across consumer and enterprise contract sets." },
      { title: "Litigation chronology", body: "Build cited timelines across production and network records." },
    ],
  },
  "public-sector": {
    name: "Public Sector",
    eyebrow: "Solutions · Industries",
    intro: "The rigor public institutions require, with the controls auditors expect.",
    points: [
      { title: "Procurement and grants", body: "Review solicitations, contracts, and grant terms with cited extraction." },
      { title: "Regulatory counsel", body: "Track rulemaking and enforcement relevant to your jurisdiction." },
      { title: "Records and FOIA", body: "Search across records with permission scoping that satisfies records law." },
      { title: "Ethics and compliance", body: "Conflict checks and gift/hospitality reviews grounded in your code." },
    ],
  },
  litigation: {
    name: "Litigation",
    eyebrow: "Solutions · Practice Areas",
    intro: "From intake to closing argument: chronologies, review tables, and research that hold up under scrutiny.",
    points: [
      { title: "Chronologies", body: "Cited timelines built across the entire document set in hours, not weeks." },
      { title: "Review tables", body: "Extract every relevant fact pattern across productions into structured, cited tables." },
      { title: "Research", body: "Case and regulatory research grounded in your matter documents and knowledge sources." },
      { title: "Privilege hygiene", body: "Permission scoping means reviewers only ever see what their ethical walls allow.", },
    ],
  },
  transactional: {
    name: "Transactional",
    eyebrow: "Solutions · Practice Areas",
    intro: "Diligence, drafting, and closing support that compresses weeks of review into days.",
    points: [
      { title: "Diligence extraction", body: "Pull key terms, change-of-control triggers, and consent requirements across data rooms." },
      { title: "Drafting", body: "Generate first drafts from your precedent library with tracked, cited sources.", },
      { title: "Review tables", body: "Compare contract sets side-by-side with every deviation cited to source." },
      { title: "Closing checklists", body: "Condition-precedent tracking tied to the documents that satisfy each item.", },
    ],
  },
  innovation: {
    name: "Innovation",
    eyebrow: "Solutions · Practice Areas",
    intro: "For the lawyers building the firm's AI practice — measure adoption, prove ROI, and scale what works.",
    points: [
      { title: "Transformation analytics", body: "Command Center shows where AI creates value and where it doesn't." },
      { title: "Workflow design", body: "Prototype agentic workflows with approval gates and full run traces." },
      { title: "Change management", body: "Harvey's services team has run dozens of firm-wide rollouts." },
      { title: "Responsible AI", body: "Permission-first architecture, audit logging, and no training on customer data — built in, not bolted on.", },
    ],
  },
};

export const RESOURCE_PAGES: Record<string, { name: string; eyebrow: string; intro: string; sections: { heading: string; body: string }[] }> = {
  "resources-hub": {
    name: "Resources Hub",
    eyebrow: "Resources",
    intro: "The latest videos, webinars, guides, and reports from the Harvey team.",
    sections: [
      { heading: "Webinars", body: "Live and on-demand sessions with customers, innovation teams, and the Harvey product team." },
      { heading: "Guides", body: "Practical playbooks for deploying legal AI: pilot design, change management, and measuring ROI." },
      { heading: "Reports", body: "Benchmarks and research on legal AI adoption across firm sizes and practice areas." },
      { heading: "Videos", body: "Customer stories and product walkthroughs — see Harvey in real matters." },
    ],
  },
  research: {
    name: "Research",
    eyebrow: "Resources",
    intro: "Research on the frontier of legal AI — benchmarks, evaluations, and methods behind the Harvey platform.",
    sections: [
      { heading: "Benchmarks", body: "How Harvey models perform on legal tasks: retrieval accuracy, citation correctness, and task completion." },
      { heading: "Evaluation methodology", body: "The golden sets and CI-blocking evals that keep answer quality honest." },
      { heading: "Retrieval research", body: "Hybrid search, reranking, and permission-scoped retrieval — the methods and the trade-offs." },
      { heading: "Publications", body: "Papers and talks from the Harvey research team." },
    ],
  },
  "press-kit": {
    name: "Press Kit",
    eyebrow: "Resources",
    intro: "Official logos and brand guidelines for Harvey.",
    sections: [
      { heading: "Logos", body: "Harvey wordmark and mark in SVG and PNG, light and dark variants." },
      { heading: "Brand guidelines", body: "Color, typography, and usage rules for the Harvey brand." },
      { heading: "Boilerplate", body: "Approved company description for press and partner use." },
      { heading: "Media contacts", body: "Press inquiries route through the communications team." },
    ],
  },
  support: {
    name: "Support Hub",
    eyebrow: "Resources",
    intro: "Product documentation and trainings for Harvey users and admins.",
    sections: [
      { heading: "Documentation", body: "Guides for assistant, vault, review tables, workflows, agents, and admin." },
      { heading: "Training", body: "Role-based onboarding: associates, partners, knowledge teams, and IT admins." },
      { heading: "Harvey Academy", body: "Self-paced courses on legal AI fundamentals and platform workflows." },
      { heading: "System status", body: "Live status and incident history for the Harvey platform." },
    ],
  },
  services: {
    name: "Services",
    eyebrow: "Resources",
    intro: "Harvey's experts, working alongside your team — from pilot design to firm-wide rollout.",
    sections: [
      { heading: "Implementation", body: "SSO/SCIM setup, connector configuration, and matter migration." },
      { heading: "Workflow design", body: "We sit with your lawyers to map real matters into agentic workflows." },
      { heading: "Change management", body: "Training, champions programs, and adoption measurement." },
      { heading: "Managed review", body: "Surge capacity for large-scale document review and extraction projects." },
    ],
  },
};

export const CUSTOMER_LOGOS = [
  "Deutsche Telekom", "Bayer", "A&O Shearman", "Norton Rose Fulbright",
  "Latham & Watkins", "KKR", "Repsol", "O'Melveny", "Mori Hamada & Matsumoto",
  "Booking.com", "Procter & Gamble", "Gleiss Lutz", "Hengeler Mueller",
  "Tokyo Electron", "Bridgewater", "Ashurst", "Cuatrecasas", "Flex",
  "Shardul Amarchand Mangaldas", "Khaitan & Co", "Comcast", "NAVER",
  "Reed Smith", "Anderson Mori & Tomotsune", "Markel", "Creel Garcia",
  "América Móvil", "Stikeman Elliott", "Mallesons", "National Grid",
  "Merck", "Bredin Prat", "Davies Ward Phillips & Vineberg", "Vinson & Elkins",
  "BonelliErede", "Rajah & Tann Asia",
];

// Home-page logo wall, in live-site order. Assets downloaded from the Harvey
// CDN into apps/web/public/logos. Detail pages are not built yet, so every
// logo links to /customers.
export const LOGO_WALL: { name: string; src: string; href: string }[] = [
  { name: "Deutsche Telekom", src: "/logos/deutsche-telekom.svg", href: "/customers" },
  { name: "A&O Shearman", src: "/logos/ao-shearman.svg", href: "/customers" },
  { name: "Latham & Watkins LLP", src: "/logos/latham-watkins.svg", href: "/customers" },
  { name: "Repsol", src: "/logos/repsol.svg", href: "/customers" },
  { name: "Mori Hamada & Matsumoto", src: "/logos/mori-hamada.svg", href: "/customers" },
  { name: "Procter & Gamble", src: "/logos/procter-gamble.svg", href: "/customers" },
  { name: "Hengeler Mueller", src: "/logos/hengeler-mueller.svg", href: "/customers" },
  { name: "Bridgewater", src: "/logos/bridgewater.svg", href: "/customers" },
  { name: "Cuatrecasas", src: "/logos/cuatrecasas.svg", href: "/customers" },
  { name: "Shardul Amarchand Mangaldas & Co", src: "/logos/shardul-amarchand.svg", href: "/customers" },
  { name: "Comcast", src: "/logos/comcast.svg", href: "/customers" },
  { name: "Reed Smith", src: "/logos/reed-smith.svg", href: "/customers" },
  { name: "Markel", src: "/logos/markel.svg", href: "/customers" },
  { name: "América Móvil", src: "/logos/america-movil.svg", href: "/customers" },
  { name: "Mallesons", src: "/logos/mallesons.svg", href: "/customers" },
  { name: "Merck", src: "/logos/merck.svg", href: "/customers" },
  { name: "Davies Ward Phillips & Vineberg", src: "/logos/davies-ward.svg", href: "/customers" },
  { name: "BonelliErede", src: "/logos/bonellierede.svg", href: "/customers" },
];
