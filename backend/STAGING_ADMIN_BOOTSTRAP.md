# Staging administrator bootstrap

Use `npm run admin:create:staging` only from the Railway CLI context for the verified Staging API service. The command requires `APP_ENV=staging`, the exact Railway project, environment and service IDs/names, and a MongoDB URI whose selected database is exactly `mednexora_staging`. It rejects Production or any ambiguous target before connecting.

The command asks interactively for the administrator name, username, email, password and confirmation. Password entries are hidden; do not pass passwords in command-line arguments or environment variables. It refuses if an administrator already exists and uses a unique first-admin lock document to serialize concurrent invocations. A successful run leaves that lock in place as a completion marker. If the process stops unexpectedly after acquiring the lock, do not retry or remove the lock blindly; have an owner inspect the Staging database first.

From a normal PowerShell terminal, enter `backend` and use Railway CLI to inject variables from the exact Staging service:

```powershell
railway run --project 99479a36-f669-461f-ab58-38275adcf2f1 --environment staging --service MEDNEXORA-STAGING-API -- npm run admin:create:staging
```

The command requires an interactive terminal. Stop if the CLI reports a different project, environment or service, or if the command reports an unverified target. Do not run it against a local `.env` or a Production service. It creates no student, course, payment or content records. The generic `npm run admin:create` command is not restricted to Staging and must not be run against an ambiguous Railway-injected database URI.
