# Harvey — Legal AI Platform

A secure, enterprise-grade AI workspace designed for law firms and corporate legal teams. Harvey enables lawyers to ask questions over client matters with page-level citations, draft complex contracts against firm playbooks, extract structured data into review tables, and delegate multi-step legal workflows to autonomous agents — with non-negotiable security, ethical walls, and human-in-the-loop approval gates.

---

## Core Architecture Principles

1. **Permissions Resolve Before Retrieval:** Permitted document sets are computed per caller *before* any search runs. Queries never search broadly and filter afterwards; inaccessible documents never enter SQL clauses or vector indices.
2. **Every Claim is Grounded:** Responses making factual claims about matter documents carry verifiable inline citations `[Document · Version · Page]`. Answers without grounding are rejected by an automated eval gate.
3. **Synchronous, Append-Only Audit:** Every prompt, retrieved chunk, model inference, tool execution, export, and user action is written with a persistent `trace_id`.
4. **Human-in-the-Loop Delegation:** Actions that mutate matter files, trigger outbound syncs, or execute scheduled agents pause at an explicit approval gate before execution.
5. **Disposable Indexes, Postgres Source of Truth:** Postgres 16 (with `pgvector` and `tsvector`) is the single source of truth; vector and search indices can be rebuilt from Postgres and object storage at any time.

---

## Workspace Layout

```
Harvey/
├── apps/
│   ├── web/           # Next.js 15 App Router (firm workspace UI, design tokens, SSE streaming)
│   ├── api/           # Fastify REST & SSE API (auth, matters, vault, threads, workflows, admin)
│   ├── worker/        # BullMQ background worker (document ingestion, OCR, embeddings, triggers)
│   ├── admin/         # Owner platform console (system management, tenant provisioning, MFA)
│   └── mobile/        # React Native / Expo mobile client
│
├── packages/
│   ├── db/            # Drizzle ORM schema, 41 reversible migrations, RLS policies, seeds
│   ├── permissions/   # Permission engine (can / filter), ethical walls, role-based ACLs
│   ├── retrieval/     # Hybrid search (pgvector + tsvector), RRF reranking, citation verification
│   ├── models/        # Model gateway (Claude, GPT, Sarvam, OCR), token accounting, task router
│   ├── runner/        # Workflow & agent state machine, step execution, human approval gates
│   ├── mcp/           # Model Context Protocol (MCP) client, tool discovery, mutation guardrails
│   ├── tools/         # Built-in agent tools (vault query, redline, review table sync)
│   ├── ingestion/     # Document ingestion pipeline: PDF/DOCX parsing, OCR, chunking
│   ├── storage/       # S3-compatible and local disk durable document/export storage
│   ├── entitlements/  # Feature gating, plan quotas, license limits
│   ├── audit/         # Synchronous append-only audit event logger
│   ├── identity/      # Session management, JIT provisioning, SAML/SCIM interfaces
│   ├── shared/        # Shared error handling (AppError), logger (Pino), telemetry, cache
│   ├── ui/            # Shared component library & Harvey design tokens (Tailwind)
│   └── testing/       # Test database lifecycle management, test containers, fixtures
│
├── evals/             # Golden citation evaluation sets & CI eval gate
└── infra/
    └── docker/        # PostgreSQL 16 (pgvector), Redis 7, MinIO dev containers
```

> **Boundary Rule:** `apps/*` may import from `packages/*`. `packages/*` may only import another package's public API (`src/index.ts`) and never import from `apps/*`.

---

## Key Capabilities

### 1. Document Vault & Ingestion Pipeline
- **Multimodal Formats:** Ingests PDF, DOCX, TXT, scanned images, and ZIP matter archives.
- **OCR Engine:** Page-aware OCR for scanned PDFs preserving exact coordinate and page anchors.
- **Semantic Chunking:** Page-bounded semantic chunks stored with `pgvector` HNSW embeddings and full-text `tsvector` keyword indices.
- **DMS Connectors:** Direct bidirectional integration with iManage, NetDocuments, and Ansarada virtual data rooms.

### 2. Assistant & Grounded Retrieval
- **Hybrid Retrieval:** Reciprocal Rank Fusion (RRF) combining vector similarity with BM25 keyword matching inside caller-scoped document ACLs.
- **Streaming Responses:** Server-Sent Events (SSE) streaming tokens, citation anchors, and tool activity in real time.
- **Inline Citations & Source Drawer:** Factual claims map directly to interactive citation chips `[Doc Name · p. X]` opening the exact source page in the Vault viewer.

### 3. Review Tables
- **Structured Data Extraction:** Bulk extraction across large document sets (e.g., due diligence M&A lease or MSA reviews).
- **Auto-Sync & Real-Time Collaboration:** Optimistic cell editing, change history, and live synchronization.
- **Export Options:** One-click export to formatted Excel/CSV with citation audit trails.

### 4. Workflows & Autonomous Agents
- **Legal Workflows:** Multi-step repeatable legal workflows (contract review, disclosure checks, redlines).
- **Scheduled Triggers:** Cron-based and event-based agent triggers with BullMQ job queues.
- **Human Approval Gate:** Mutating actions pause in `awaiting_approval` state until reviewed by an authorized attorney.
- **Multimodal Nudges & Memory:** Persisted run attachments, slides generation, judgment nudges, and user memory inheritance.

### 5. Enterprise Governance & Security
- **Ethical Walls & Matter ACLs:** Granular `view`, `edit`, and `manage` access levels; strict matter-level ethical walls.
- **Single Sign-On (SAML/OIDC) & SCIM:** Enterprise IdP user provisioning and automated group sync.
- **Network Security:** CIDR-based IP allowlisting with request-time enforcement and audit alerts.
- **Data Retention & Legal Holds:** Configurable retention policies with non-destructive legal hold protection.
- **Outlook Add-In:** Email thread summarization, meeting brief generation, and one-click "Save to Vault".

---

## Quick Start

### Prerequisites
- **Node.js:** v22 LTS or newer
- **Package Manager:** `pnpm` v12 (`npm install -g pnpm@12`)
- **Docker & Docker Compose** (for local PostgreSQL 16 with pgvector & Redis)

### 1. Start Infrastructure
```bash
# Clone the repository
git clone https://github.com/AbhishekBorpa/Harvey.git
cd Harvey

# Copy environment template
cp .env.example .env

# Start Postgres (published on :5433) and Redis (:6379)
docker compose -f infra/docker/docker-compose.dev.yml up -d postgres redis
```

### 2. Install Dependencies & Setup Database
```bash
# Install workspace dependencies using frozen lockfile
pnpm install --frozen-lockfile

# Run Drizzle migrations
pnpm db:migrate

# Seed development workspace with test matter & admin user
pnpm db:seed
```

### 3. Start Development Servers
```bash
# Terminal 1: Fastify API (http://localhost:3001)
pnpm --filter @harvey/api dev

# Terminal 2: Next.js Workspace (http://localhost:3000)
pnpm --filter @harvey/web dev

# (Optional) Terminal 3: Background Worker
pnpm --filter @harvey/worker dev
```

Log in at `http://localhost:3000/login` with `demo@firm.com` (or `admin@firm.com`).

---

## Verification & Testing

Every commit and pull request runs through the complete automated CI suite:

```bash
# Typecheck all 19 workspace projects
pnpm typecheck

# Run unit and integration tests (71 test files, 265+ tests)
pnpm test

# Run End-to-End browser tests (Playwright Chromium)
pnpm exec playwright install --with-deps chromium
pnpm exec playwright test --project=chromium

# Code quality and lint checks (zero warnings allowed)
pnpm lint

# Citation Grounding Eval Gate
pnpm eval:gate
```

---

## Design System Tokens

From the product specification:

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--ink` | `#100F0C` | Primary typography |
| `--ink2` | `#524F49` | Secondary text |
| `--meta` | `#706D66` | Metadata, timestamps, captions |
| `--faint` | `#ADABA5` | Disabled states, subtle borders |
| `--line` | `#ECEBE9` | 1px dividers and borders |
| `--fill` | `#F6F5F4` | Background fills, table headers |
| `--card` | `#FAFAF9` | Card surfaces (no drop shadows) |
| `--green` | `#4E7D68` | Success, resolved, valid citations |
| `--amber` | `#A5762A` | In-progress, warning, awaiting approval |
| `--red` | `#B23B3B` | Error, rejected, destructive action |

---

## License

Private and proprietary. Developed for law firm and corporate legal operations.
