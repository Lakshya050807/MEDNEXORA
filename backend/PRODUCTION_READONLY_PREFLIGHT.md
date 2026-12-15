# Production read-only preflight

This diagnostic does not use the application's database credential to read records. It requires `CATALOGUE_AUDIT_MONGODB_URI`, checks that it targets the same host set and database as `MONGODB_URI`, and confirms that MongoDB reports exactly the built-in `read` role on that database before inspecting anything. It also requires Railway's exact Production project, environment and service IDs.

It uses the native MongoDB driver directly. It does not call `mongoose.connect()`, `Model.init()`, `syncIndexes()`, migrations or the reservation backfill. Its database operations are limited to `connectionStatus`, `listCollections`, `listIndexes`, `aggregate`, `countDocuments` and projected `find` cursors. It never emits document values or duplicate keys; duplicate and reservation results are counts only.

## Preconditions

- The Railway Production service has a separate `CATALOGUE_AUDIT_MONGODB_URI` user with only the built-in `read` role on the same database used by `MONGODB_URI`.
- The source worktree is the reviewed release branch and its backend dependencies are installed.
- Railway CLI is authenticated. The command below selects the Production project, environment and service explicitly; do not run it from a Staging-linked context without those flags.
- A successful run prints the database name and a SHA-256 target fingerprint, not a URI or username. The report includes collection names, index definitions, index compatibility states, duplicate counts, and reservation totals including active-payment orders and active orders with valid reservation arrays.

## Command

From the repository's `backend` directory, run:

```powershell
railway run --project 99479a36-f669-461f-ab58-38275adcf2f1 --environment production --service MEDNEXORA -- npm run db:production:readonly-preflight
```

The script fails before querying collections if Railway identity, URI target equivalence, or the read-only role check does not pass. It closes the client after the read-only inspection. A failure prints only a fixed error code; it does not print an exception, URI, username, or server response.

Do not replace `CATALOGUE_AUDIT_MONGODB_URI` with `MONGODB_URI`. If the read-only variable is absent, targets a different database, uses the same account as the app, or does not verify as exactly `read` on the target database, stop and have the owner configure an appropriately scoped audit identity through the normal Railway/Atlas approval process.

## Interpreting the report

- `missing_collection_and_index`: `Model.init()` may create the collection and its declared indexes.
- `missing_index`: `Model.init()` may add that declared index to an existing collection.
- `conflict`: same key pattern exists with incompatible name/options; do not start the release until reviewed.
- `duplicateKeyGroups` or `duplicateExcessDocuments` above zero: the corresponding unique index cannot be created as declared until the data is reconciled.
- `ordersRequiringStartupBackfill` above zero: candidate startup will refuse to start. Do not run the backfill from this diagnostic.
- Check `reservations.ordersCollectionPresent` before interpreting zero counts; an absent collection is reported separately and is not treated as inspected empty data.
- Incomplete proposed-backfill conflict analysis or any malformed count requires manual review; do not infer zero conflicts.

This is an observational preflight, not a migration. It does not create or modify collections, indexes, documents, or backups.
