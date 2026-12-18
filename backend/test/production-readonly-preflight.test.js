import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';
import {
  assertReadOnlyMongoIdentity,
  inspectProductionDatabase,
  parseMongoTarget,
  PRODUCTION_PREFLIGHT_TARGET,
  validateProductionPreflightConfig,
} from '../src/db/production-readonly-preflight.js';

function validEnvironment() {
  return {
    APP_ENV: 'production',
    RAILWAY_PROJECT_ID: PRODUCTION_PREFLIGHT_TARGET.projectId,
    RAILWAY_ENVIRONMENT_ID: PRODUCTION_PREFLIGHT_TARGET.environmentId,
    RAILWAY_SERVICE_ID: PRODUCTION_PREFLIGHT_TARGET.serviceId,
    MONGODB_URI: 'mongodb+srv://app-user:app-password@cluster.example/mednexora?retryWrites=true&w=majority',
    CATALOGUE_AUDIT_MONGODB_URI: 'mongodb+srv://audit-user:audit-password@cluster.example/mednexora?authSource=admin',
  };
}

function fakeModel({ modelName, collectionName, indexes, arrays = [] }) {
  return {
    modelName,
    collection: { collectionName },
    schema: {
      indexes: () => indexes,
      path: (name) => arrays.includes(name) ? { instance: 'Array' } : undefined,
    },
  };
}

test('MongoDB target parsing reveals only safe identity fields and rejects malformed URIs', () => {
  const target = parseMongoTarget('mongodb+srv://audit%40user:do-not-display@cluster.example/mednexora?authSource=admin');
  assert.deepEqual(target, {
    databaseName: 'mednexora',
    hosts: ['cluster.example'],
    username: 'audit@user',
  });
  assert.throws(() => parseMongoTarget('mongodb+srv://user:secret@cluster.example/'), { code: 'MALFORMED_MONGODB_URI' });
  assert.throws(() => parseMongoTarget('not-a-mongodb-uri'), { code: 'MALFORMED_MONGODB_URI' });
});

test('production target validation requires exact Railway identity and a separate same-target audit user', () => {
  const env = validEnvironment();
  assert.deepEqual(validateProductionPreflightConfig(env).databaseName, 'mednexora');
  assert.throws(() => validateProductionPreflightConfig({ ...env, RAILWAY_ENVIRONMENT_ID: 'staging' }), {
    code: 'PRODUCTION_TARGET_IDENTITY_MISMATCH',
  });
  assert.throws(() => validateProductionPreflightConfig({ ...env, APP_ENV: 'staging' }), {
    code: 'PRODUCTION_TARGET_IDENTITY_MISMATCH',
  });
  assert.throws(() => validateProductionPreflightConfig({
    ...env,
    CATALOGUE_AUDIT_MONGODB_URI: 'mongodb+srv://app-user:password@cluster.example/mednexora',
  }), { code: 'AUDIT_DATABASE_TARGET_MISMATCH' });
  assert.throws(() => validateProductionPreflightConfig({
    ...env,
    CATALOGUE_AUDIT_MONGODB_URI: 'mongodb+srv://audit-user:password@other.example/mednexora',
  }), { code: 'AUDIT_DATABASE_TARGET_MISMATCH' });
});

test('read-only role validation rejects broad or inherited write-capable roles', () => {
  const safe = {
    authInfo: {
      authenticatedUsers: [{ user: 'audit-user', db: 'admin' }],
      authenticatedUserRoles: [{ role: 'read', db: 'mednexora' }],
      inheritedUserRoles: [{ role: 'read', db: 'mednexora' }],
    },
  };
  assert.equal(assertReadOnlyMongoIdentity(safe, { databaseName: 'mednexora', username: 'audit-user' }), true);
  assert.throws(() => assertReadOnlyMongoIdentity({
    authInfo: { ...safe.authInfo, authenticatedUserRoles: [{ role: 'readWrite', db: 'mednexora' }] },
  }, { databaseName: 'mednexora', username: 'audit-user' }), { code: 'READ_ONLY_ROLE_NOT_CONFIRMED' });
  assert.throws(() => assertReadOnlyMongoIdentity({
    authInfo: { ...safe.authInfo, inheritedUserRoles: [{ role: 'readWriteAnyDatabase', db: 'admin' }] },
  }, { databaseName: 'mednexora', username: 'audit-user' }), { code: 'READ_ONLY_ROLE_NOT_CONFIRMED' });
});

test('database inspection uses a read-only API surface and emits aggregate counts only', async () => {
  const student = new mongoose.mongo.ObjectId();
  const sharedProduct = new mongoose.mongo.ObjectId();
  const bundle = new mongoose.mongo.ObjectId();
  const child = new mongoose.mongo.ObjectId();
  const fixture = {
    names: ['users', 'orders', 'studymaterials', 'subjects'],
    users: [
      { email: 'private-sentinel@example.test', _id: new mongoose.mongo.ObjectId() },
      { email: 'private-sentinel@example.test', _id: new mongoose.mongo.ObjectId() },
    ],
    orders: [
      { _id: new mongoose.mongo.ObjectId(), student, status: 'pending', providerOrderId: 'provider-order-a', providerOrderStatus: 'ready', reservationProductIds: [sharedProduct], entitledProductIds: [], items: [{ product: sharedProduct }] },
      { _id: new mongoose.mongo.ObjectId(), student, status: 'failed', providerOrderId: 'provider-order-b', providerOrderStatus: 'ready', reservationProductIds: [sharedProduct], entitledProductIds: [], items: [{ product: sharedProduct }] },
      { _id: new mongoose.mongo.ObjectId(), student, status: 'pending', providerOrderStatus: 'not-created', reservationProductIds: [], entitledProductIds: [], items: [{ product: bundle }] },
      { _id: new mongoose.mongo.ObjectId(), student, status: 'pending', providerOrderId: 'provider-order-c', providerOrderStatus: 'ready', reservationProductIds: 'malformed', entitledProductIds: [], items: [{ product: child }] },
    ],
    materials: [
      { _id: bundle, bundleItems: [child] },
      { _id: child, bundleItems: [] },
    ],
    indexes: {
      users: [{ name: '_id_', key: { _id: 1 } }],
      orders: [{ name: '_id_', key: { _id: 1 } }],
      studymaterials: [{ name: '_id_', key: { _id: 1 } }],
      subjects: [{ name: '_id_', key: { _id: 1 } }],
    },
  };
  const fingerprintFixture = () => createHash('sha256').update(JSON.stringify(fixture)).digest('hex');
  const before = fingerprintFixture();
  const operations = [];
  const pipelines = [];
  const makeCursor = (rows) => ({
    async toArray() { return rows; },
    async *[Symbol.asyncIterator]() { yield* rows; },
  });
  const readCollection = (name) => {
    const readApi = {
      listIndexes() { operations.push(`listIndexes:${name}`); return makeCursor(fixture.indexes[name] ?? [{ name: '_id_', key: { _id: 1 } }]); },
      aggregate(pipeline) {
        operations.push(`aggregate:${name}`);
        pipelines.push({ name, pipeline });
        assert.ok(Array.isArray(pipeline));
        return makeCursor(name === 'users'
          ? [{ duplicateKeyGroups: 1, duplicateDocuments: 2, duplicateExcessDocuments: 1 }]
          : []);
      },
      countDocuments(filter = {}) {
        operations.push(`countDocuments:${name}`);
        if (name !== 'orders') return 0;
        return Object.keys(filter).length === 0 ? fixture.orders.length : 2;
      },
      find(filter = {}) {
        operations.push(`find:${name}`);
        if (name === 'orders') return makeCursor(fixture.orders);
        if (name === 'studymaterials') {
          const wanted = new Set((filter?._id?.$in ?? []).map((id) => id.toHexString()));
          return makeCursor(fixture.materials.filter((item) => wanted.has(item._id.toHexString())));
        }
        return makeCursor([]);
      },
    };
    return new Proxy(readApi, {
      get(target, property, receiver) {
        if (typeof property === 'string' && /^(insert|update|replace|delete|remove|drop|create|rename|bulk)/iu.test(property)) {
          return () => { operations.push(`forbidden:${name}:${property}`); throw new Error('Write method forbidden in read-only test double.'); };
        }
        return Reflect.get(target, property, receiver);
      },
    });
  };
  const db = {
    listCollections() {
      operations.push('listCollections');
      return makeCursor(fixture.names.map((name) => ({ name })));
    },
    collection(name) {
      operations.push(`collectionHandle:${name}`);
      return readCollection(name);
    },
  };
  const fakeUsers = fakeModel({
    modelName: 'AuditUser',
    collectionName: 'users',
    indexes: [
      [{ email: 1 }, { unique: true }],
      [{ adminUsername: 1 }, { unique: true, sparse: true }],
    ],
  });
  const fakeSubject = fakeModel({
    modelName: 'AuditSubject',
    collectionName: 'subjects',
    indexes: [
      [{ exam: 1, slug: 1 }, { unique: true }],
      [{ academicSemester: 1, slug: 1 }, { unique: true, partialFilterExpression: { academicSemester: { $type: 'objectId' } } }],
    ],
  });
  const report = await inspectProductionDatabase({ db, models: [fakeUsers, fakeSubject] });

  assert.equal(report.uniqueIndexChecks[0].duplicateKeyGroups, 1);
  assert.equal(report.uniqueIndexChecks[0].duplicateDocuments, 2);
  const sparseCheckPipeline = pipelines.find(({ name, pipeline }) => name === 'users' && pipeline.some((stage) => stage.$match?.$or?.[0]?.adminUsername));
  assert.ok(sparseCheckPipeline);
  const legacySlugPipeline = pipelines.find(({ name, pipeline }) => name === 'subjects' && JSON.stringify(pipeline).includes('"exam"'));
  assert.ok(legacySlugPipeline);
  assert.ok(JSON.stringify(legacySlugPipeline.pipeline).includes('"$ifNull"'));
  const academicPartialPipeline = pipelines.find(({ name, pipeline }) => name === 'subjects'
    && JSON.stringify(pipeline).includes('"$type":"objectId"'));
  assert.ok(academicPartialPipeline);
  assert.equal(report.reservations.totalOrders, 4);
  assert.equal(report.reservations.activePaymentOrders, 4);
  assert.equal(report.reservations.activeOrdersWithValidReservationFields, 2);
  assert.equal(report.reservations.ordersRequiringStartupBackfill, 2);
  assert.equal(report.reservations.malformedReservationFieldOrders, 1);
  assert.equal(report.reservations.proposedBackfillConflictAnalysis.complete, false);
  assert.ok(report.reservations.proposedBackfillConflictAnalysis.conflictKeyGroups >= 1);
  assert.equal(JSON.stringify(report).includes('private-sentinel@example.test'), false);
  assert.equal(JSON.stringify(report).includes('provider-order-a'), false);
  assert.equal(fingerprintFixture(), before);
  assert.ok(operations.length > 0);
  assert.ok(operations.every((operation) => !operation.startsWith('forbidden:')), operations.join(','));
  assert.ok(operations.every((operation) => /^(listCollections|collectionHandle:|listIndexes:|aggregate:|countDocuments:|find:)/u.test(operation)), operations.join(','));
});

test('an absent orders collection is reported as absent, not as an inspected empty collection', async () => {
  const db = {
    listCollections() { return { async toArray() { return []; } }; },
  };
  const report = await inspectProductionDatabase({ db, models: [] });
  assert.equal(report.reservations.ordersCollectionPresent, false);
  assert.equal(report.reservations.totalOrders, 0);
});
