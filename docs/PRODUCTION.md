# Production deployment checklist

## 1. Configure PostgreSQL and Redis

- Provision PostgreSQL 16 with the `pgvector` extension available.
- Provision Redis 7 for BullMQ.
- Set `DATABASE_URL` and `REDIS_URL`.
- Set `NEXTAUTH_SECRET` to at least 32 random bytes.

Run migrations before starting the API or worker:

```bash
pnpm db:migrate
pnpm db:seed
```

## 2. Configure OIDC

Set all of:

- `OIDC_ISSUER`
- `OIDC_CLIENT_ID`
- `OIDC_CLIENT_SECRET`
- `OIDC_REDIRECT_URI`
- `OIDC_APP_REDIRECT_URI`

Register `OIDC_REDIRECT_URI` as an allowed callback URI with the identity provider.
The API exposes `/auth/sso/start` and `/auth/sso/callback`.

## 3. Configure SCIM

Set a high-entropy `SCIM_BEARER_TOKEN`.

Configure the identity provider against:

- Base URL: `https://api.example.com/scim/v2`
- Users: `/Users`
- Groups: `/Groups`

The bearer token must be sent as `Authorization: Bearer <token>`.

## 4. Configure owner-console WebAuthn

Set:

- `OWNER_MFA_REQUIRED=true`
- `NEXT_PUBLIC_OWNER_MFA_REQUIRED=true`
- `OWNER_RP_ID=admin.example.com`
- `OWNER_ORIGIN=https://admin.example.com`
- `OWNER_RP_NAME=Harvey Owner Console`
- `OWNER_MFA_ALLOWED_EMAILS=owner1@example.com,owner2@example.com`

`OWNER_MFA_ALLOWED_EMAILS` is required by the predeploy check — only these
addresses may enroll an owner credential.

Enroll at least one credential before enabling MFA:

1. Start the owner console on its production origin.
2. Sign in with an allowed email.
3. Complete security-key registration.
4. Verify the registered credential.

The owner console must never be used on an origin that differs from `OWNER_ORIGIN`.
Hardware-key enrollment and verification are rejected outside the expected origin and RP ID.

## 5. Export approvals and file storage

Exports capture a source snapshot when requested and remain unavailable until a
different authorized user approves them. Matter exports require matter-manage
access from the approver; workspace-level review tables require an owner or
admin. Downloads recheck the caller's current source permissions and are
audited.

Set `EXPORT_DIR` to a private, durable directory that is not served directly by
the web server. The current implementation stores generated files on the API
host's filesystem; use a private shared object store before running multiple API
instances or treating this storage as production-durable.

For documents, drafts and exports, set `S3_BUCKET` (plus `S3_ENDPOINT`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, and
`S3_FORCE_PATH_STYLE=true` for MinIO/R2) to use the durable S3-compatible
backend. Without `S3_BUCKET`, the API falls back to local `UPLOAD_DIR`, which is
single-instance only. The predeploy check warns when `S3_BUCKET` is unset.

## 6. Upload scanning and scanned-PDF OCR

Set `VIRUS_SCAN_ENABLED=true` and point `CLAMAV_HOST` / `CLAMAV_PORT` at a
ClamAV daemon. Uploads are scanned before any database row or object is
written; infected files are rejected with `422`, audited as
`document.malware_detected`, and never stored. An unreachable or unconfigured
scanner fails closed in production.

Scanned PDFs with no selectable text are OCR'd in the ingest worker. Set
`OPENAI_API_KEY` (and optionally `OPENAI_VISION_MODEL`) if scanned documents are
expected; OCR text is written back to the document version with page markers
and audited as `document.ocr_completed`. Without a key those documents fail
with a `document.ocr_failed` audit event rather than being indexed as blank.

## 7. Review-table extraction

Apply migrations `0018_review_table_extractions.sql` and
`0019_review_table_collaboration.sql`, run the API and worker, and configure an
`ANTHROPIC_API_KEY` or `OPENAI_API_KEY` before starting an extraction.
Only ready, readable documents attached to the table's matter are eligible.
Extracted values are saved only with verbatim evidence that matches the cited
page; unsupported values remain empty. The worker rechecks matter and document
permissions before committing results. Review-table edits require the current
version in `If-Match`; stale edits return `409` rather than overwriting another
collaborator's work. The table page receives committed changes over an
authorization-checked server-sent event stream.

## 8. Draft persistence

Apply migration `0021_draft_persistence.sql`. Drafts use the document ACL and
version tables, so listing and editing always recheck the caller's matter or
document permissions. Saving a version requires the current version in
`If-Match`; stale saves return `409` rather than overwriting newer work. Draft
creation, version updates, and their audit events commit transactionally.
Draft content is stored under the private `UPLOAD_DIR`; use a durable shared
storage service before deploying multiple API instances.

## 9. Predeploy verification

Run:

```bash
pnpm deploy:check
pnpm db:migrate
pnpm typecheck
pnpm test
pnpm lint
pnpm eval:gate
```

`deploy:check` fails closed if database, Redis, session, OIDC, SCIM, or owner WebAuthn configuration is missing.
