import 'dotenv/config';
import mongoose from 'mongoose';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import User from '../src/models/User.js';
import { STAGING_DATABASE_HOSTNAME, STAGING_DATABASE_NAME, STAGING_RAILWAY_TARGET } from '../src/config/stagingDatabaseTarget.js';
import {
  AdminAccountError,
  assertInteractiveTerminal,
  createAdminAccount,
  promptForAccount,
  validateAdminAccountInput,
} from './create-admin.js';

const approvedTarget = Object.freeze({
  projectId: STAGING_RAILWAY_TARGET.projectId,
  environmentId: STAGING_RAILWAY_TARGET.environmentId,
  serviceId: STAGING_RAILWAY_TARGET.serviceId,
  projectName: STAGING_RAILWAY_TARGET.projectName,
  environmentName: STAGING_RAILWAY_TARGET.environmentName,
  serviceName: STAGING_RAILWAY_TARGET.serviceName,
  databaseName: STAGING_DATABASE_NAME,
  databaseHostname: STAGING_DATABASE_HOSTNAME,
});

export function assertStagingAdminTarget(target = {}) {
  if (target.appEnv !== 'staging'
    || target.railwayProjectId !== approvedTarget.projectId
    || target.railwayEnvironmentId !== approvedTarget.environmentId
    || target.railwayServiceId !== approvedTarget.serviceId
    || target.railwayProjectName !== approvedTarget.projectName
    || target.railwayEnvironmentName !== approvedTarget.environmentName
    || target.railwayServiceName !== approvedTarget.serviceName) {
    throw new AdminAccountError('This command is restricted to the verified MEDNEXORA Staging API service.', 'STAGING_TARGET_REQUIRED');
  }

  if (typeof target.mongoUri !== 'string' || !target.mongoUri.trim()) {
    throw new AdminAccountError('The verified Staging database connection is not configured.', 'STAGING_DATABASE_REQUIRED');
  }

  let parsed;
  try {
    parsed = new URL(target.mongoUri.trim());
  } catch {
    throw new AdminAccountError('The configured Staging database target is invalid.', 'STAGING_DATABASE_INVALID');
  }
  let databaseName = '';
  try {
    databaseName = decodeURIComponent(parsed.pathname.slice(1));
  } catch {
    throw new AdminAccountError('The configured Staging database target is invalid.', 'STAGING_DATABASE_INVALID');
  }
  if (parsed.protocol !== 'mongodb+srv:'
    || parsed.hostname !== approvedTarget.databaseHostname) {
    throw new AdminAccountError('The configured Staging database host is not approved.', 'STAGING_DATABASE_HOST_MISMATCH');
  }
  if (databaseName !== approvedTarget.databaseName) {
    throw new AdminAccountError('The configured database is not the approved MEDNEXORA Staging database.', 'STAGING_DATABASE_MISMATCH');
  }
  return true;
}

export async function bootstrapFirstStagingAdmin({
  target,
  credentials,
  connect,
  disconnect,
  UserModel,
  getLockCollection,
  createAccount = createAdminAccount,
  now = () => new Date(),
}) {
  assertStagingAdminTarget(target);
  const deferredCredentials = typeof credentials === 'function';
  if (!deferredCredentials) validateAdminAccountInput(credentials);
  if (typeof connect !== 'function' || typeof disconnect !== 'function'
    || !UserModel?.exists || typeof getLockCollection !== 'function') {
    throw new TypeError('Staging admin bootstrap dependencies are incomplete.');
  }

  let connectionAttempted = false;
  let ownsLock = false;
  let accountCreated = false;
  let lockCollection;
  try {
    connectionAttempted = true;
    await connect(target.mongoUri);

    if (await UserModel.exists({ role: 'admin' })) {
      throw new AdminAccountError('A Staging administrator already exists; no account was changed.', 'ADMIN_ALREADY_EXISTS');
    }

    const accountCredentials = deferredCredentials ? await credentials() : credentials;
    validateAdminAccountInput(accountCredentials);

    lockCollection = await getLockCollection();
    try {
      await lockCollection.insertOne({ _id: 'first-staging-admin', createdAt: now() });
      ownsLock = true;
    } catch (error) {
      if (error?.code === 11000) {
        throw new AdminAccountError('A Staging administrator bootstrap is already in progress or has completed.', 'BOOTSTRAP_LOCKED');
      }
      throw error;
    }

    // Recheck after acquiring the atomic lock in case another provisioning path
    // created an administrator between the first read and lock acquisition.
    if (await UserModel.exists({ role: 'admin' })) {
      throw new AdminAccountError('A Staging administrator already exists; no account was changed.', 'ADMIN_ALREADY_EXISTS');
    }

    await createAccount({ ...accountCredentials, UserModel });
    accountCreated = true;
    return { created: true };
  } catch (error) {
    if (ownsLock && !accountCreated) {
      try {
        await lockCollection.deleteOne({ _id: 'first-staging-admin' });
      } catch {
        throw new AdminAccountError('Bootstrap lock cleanup could not be confirmed. Do not retry until the Staging lock is reviewed.', 'BOOTSTRAP_LOCK_CLEANUP_FAILED');
      }
    }
    throw error;
  } finally {
    if (connectionAttempted) await disconnect().catch(() => {});
  }
}

function targetFromEnvironment() {
  return {
    appEnv: process.env.APP_ENV,
    mongoUri: process.env.MONGODB_URI,
    railwayProjectId: process.env.RAILWAY_PROJECT_ID,
    railwayEnvironmentId: process.env.RAILWAY_ENVIRONMENT_ID,
    railwayServiceId: process.env.RAILWAY_SERVICE_ID,
    railwayProjectName: process.env.RAILWAY_PROJECT_NAME,
    railwayEnvironmentName: process.env.RAILWAY_ENVIRONMENT_NAME,
    railwayServiceName: process.env.RAILWAY_SERVICE_NAME,
  };
}

async function main() {
  try {
    const target = targetFromEnvironment();
    assertStagingAdminTarget(target);
    assertInteractiveTerminal();
    await bootstrapFirstStagingAdmin({
      target,
      credentials: () => promptForAccount(),
      connect: (uri) => mongoose.connect(uri),
      disconnect: () => mongoose.disconnect(),
      UserModel: User,
      getLockCollection: () => mongoose.connection.db.collection('mednexoraAdminBootstrapLocks'),
    });
    console.log('The Staging administrator was created. Sign in at /admin/login with the chosen administrator username.');
  } catch (error) {
    if (error instanceof AdminAccountError) console.error(error.message);
    else console.error('Staging administrator bootstrap failed. Review the Staging service and any bootstrap lock before retrying.');
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) await main();
