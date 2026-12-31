# Production launch readiness evidence

Status: **local preparation only; not evidence that Production is ready**.

## Branch and source boundary

- Branch: `fix/production-reader-startup-safety-20261231`.
- Base commit: `c6fc01ca713c9d9c7cba2e9ba40fedbb87ea7231`.
- The clean clone's `main`, `HEAD`, and cached `origin/main` matched that SHA before branching. The owner supplied the same SHA as the verified base. A fresh `git fetch origin` could not complete because this shell could not resolve `github.com`; therefore this work does not independently establish that the remote has not advanced since that supplied verification.
- The separate preparation worktree was inspected and left unchanged. Only the intended reader, primary-exam startup guard, tests, and this document were transferred. No receipt, payment, environment, or deployment configuration files were copied.

## Implemented scope

- Replaced the student library's direct PDF attachment link with a same-origin in-app reader route. The browser requests `/api/student/resources/:productId/read` using the signed-in session; it does not receive a storage URL or filesystem path.
- The existing student route applies student-session authentication. The controller checks that the product is a published catalogue resource, that the current student has an active entitlement, and, for purchased access, that the linked order is paid and payment-verified. It also applies the existing exam-date entitlement expiry check. Free-resource access continues to use the existing active free entitlement flow.
- The reader response is `application/pdf`, inline, `private, no-store`, and `nosniff`. Private local and configured private-origin files are bounded by the existing 50 MB limit and checked for a PDF signature before bytes are streamed. External header acquisition is bounded to 15 seconds, with a separate 15-second per-read idle timeout during transfer; a progressing transfer is not cut off at 15 seconds total. Client disconnects and idle timeouts abort/cancel the upstream stream. The old `/download` route is no longer registered.
- The frontend uses a temporary Blob URL, revokes it when the reader unmounts, and has loading, error, retry, and responsive layout states. Reader routes receive `noindex` metadata.
- The primary-exam startup guard now validates the exact schema-declared key, unique option, and partial predicate; it tolerates MongoDB's equivalent `$eq: true` predicate and normalized simple-collation defaults. An incompatible index involving `isPrimary`, including one with an extra partial condition, fails with `PRIMARY_EXAM_INDEX_INCOMPATIBLE`. A correct and incompatible index coexisting also fails. The guard does not drop or replace indexes; a missing collection is tolerated.

## Reader limits

- This implementation is an authenticated in-app reader, not DRM. A user who can view browser-delivered content may still save, copy, inspect, or capture it. Common PDF toolbar controls are hidden only where the browser supports the fragment option.
- The frontend buffers the response as a Blob; range requests are not implemented. The endpoint retains its 50 MB limit. Representative large files and mobile browser behavior still need review in an isolated Preview.
- No student-specific server-side watermark is implemented. The reader validates a PDF signature in the first 1,024 bytes; this is not full structural PDF validation, so a file with a valid header but damaged body can still fail in the browser.
- Automated tests cover authenticated/anonymous access, cross-student denial, verified paid access, free access, publication changes, single- and nested-encoded path traversal, malformed/credentialed/unapproved storage URLs, size limit, invalid local/upstream PDF headers, response headers, attempted unauthenticated access through a public `/private/...` path, and frontend request/URL lifecycle. They use local test doubles/fixtures, not Production data.

## Startup and schema behavior

- `backend/src/db/ensure-primary-exam-index.js` reads the current index list and refuses a conflicting `isPrimary` index without changing it. The expected key is exactly `{ isPrimary: 1 }`, must be unique, and must have only `{ isPrimary: true }` as the partial filter (or MongoDB's equivalent `$eq: true`). Only absent or semantically simple collation defaults are accepted; sparse and TTL variants are rejected.
- `backend/src/server.js` still calls `Model.init()` for 15 models after the guard. Mongoose initialization may create collections and declared indexes. Consequently, this guard makes the conflict path non-destructive but does **not** make application startup read-only or prove all indexes safe for Production.
- `ensurePurchaseReservationBackfill(Order)` performs a compatibility check and fails startup when reservation fields require the separately reviewed backfill. No backfill was run.
- MongoDB sessions use `connect-mongo` with `autoRemove: 'native'`, relying on MongoDB TTL-index behavior. Session TTL and the actual collection/index state must be checked against an isolated restored database.
- `backend/scripts/audit-production-catalogue.js` is a read-only educational-catalogue/dependency audit; it is not a complete integrated schema preflight. `backend/scripts/production-schema-preflight.js` is absent from this source tree. No complete schema compatibility result is available.

### Database release gate

Before any backend deployment, obtain and verify a recoverable backup, restore it to an isolated target, compare collection names and document counts, compare complete index definitions/options, inspect legacy reservation fields and session TTL behavior, and run a complete read-only schema compatibility check against that isolated restore. Resolve conflicts only through a separately reviewed migration with a tested rollback plan. Do not use Production startup to discover schema compatibility.

## Launch gates and external evidence

- No registration or paid-purchase gate was changed. This branch does not enable either gate. No payment, refund, email delivery, migration, or database operation was performed.
- This task did not inspect live configuration. Current Production/Preview deployment identity, API health, database target, Atlas backup/restore state, private-volume backup schedule, payment-provider configuration, and gate values remain unverified here.
- Content distribution rights, approved prices, seller/KYC consistency, and final legal-policy decisions require their respective evidence/owner approval. Local tests are not evidence of those items.
- Browser E2E, desktop/mobile browser inspection, and live-domain requests were not run. No hosted deployment was made by this task.

### Explicit unresolved items

- Hosted external storage direct-access privacy is not verified. Origin/path allowlisting in the application does not prove the upstream storage origin blocks public access.
- Production backup/restore and full schema compatibility are unverified.
- Startup still calls `Model.init()` for 15 models and may create collections/indexes.
- Browser E2E and live protected-reader verification are pending.
- PDF delivery is not DRM; browser content can be copied or captured. No personalized server-side watermark is implemented.

## Local verification on this branch

Commands were run from the clean clone after the changes were transferred:

- `backend`: focused `node --test --test-reporter=spec test/primary-exam-index.test.js test/student-dashboard.test.js` — **20 passed, 0 failed**.
- `backend`: `npm test -- --test-reporter=spec` with a temporary, randomly generated process-only `SESSION_SECRET` — **206 passed, 0 failed**.
- `frontend`: focused reader/library/public-syllabus Vitest run with one worker — **3 files, 12 tests passed, 0 failed**.
- `frontend`: `npm test -- --maxWorkers=1 --no-file-parallelism --reporter=dot` — Node tests **29 passed, 0 failed**; Vitest **26 files, 110 tests passed, 0 failed**. The first default-parallel run had 15 timeouts across 6 files; the focused affected tests passed serially, then the full serial suite passed. No assertions or timeout limits were weakened.
- `frontend`: `PUBLIC_SITE_URL=https://mednexora.site npm run build` — **passed**.
- `git diff --check` — **passed** after final implementation and documentation changes.
- Reader URL validation was tightened to reject nested percent-encoded traversal and unresolved encoded path segments; new endpoint tests also verify malformed, credentialed, and unapproved-origin references are rejected before upstream fetch, and `/private/<file>.pdf` is not exposed by the API server.
- Backend/frontend dependencies were copied into ignored `node_modules` folders from the inspected preparation worktree because the lockfiles were byte-identical. A fresh offline install could not complete because the npm cache lacked `wrappy`; no package manifest or lockfile was changed. The preparation worktree's source and Git state were not changed.

These are local results only. They do not demonstrate Production schema compatibility, live authorization behavior, browser compatibility, or deployment health.

## Next safe steps

1. Restore GitHub DNS/connectivity and fetch `origin`; if `main` moved past the supplied base, reassess the local branch before release review.
2. Review the complete local diff and obtain independent security review.
3. Complete backup and isolated-restore/schema checks before any backend deployment.
4. Test the reader with representative private PDFs in an isolated Preview, including large files, mobile browsers, expiration/revocation, and storage failure.
5. Obtain independent review of the reader and startup changes before any deployment.
