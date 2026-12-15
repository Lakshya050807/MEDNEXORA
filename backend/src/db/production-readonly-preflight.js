import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Exam from '../models/Exam.js';
import AcademicProgram from '../models/AcademicProgram.js';
import AcademicSemester from '../models/AcademicSemester.js';
import Subject from '../models/Subject.js';
import Topic from '../models/Topic.js';
import Chapter from '../models/Chapter.js';
import StudyMaterial from '../models/StudyMaterial.js';
import Course from '../models/Course.js';
import QuestionBank from '../models/QuestionBank.js';
import MockTest from '../models/MockTest.js';
import TestAttempt from '../models/TestAttempt.js';
import Order from '../models/Order.js';
import PurchasedAccess from '../models/PurchasedAccess.js';
import CourseProgress from '../models/CourseProgress.js';
import PaymentWebhookEvent from '../models/PaymentWebhookEvent.js';
import PaymentRefund from '../models/PaymentRefund.js';
import PasswordResetRateLimit from '../models/PasswordResetRateLimit.js';
import RegistrationVerificationChallenge from '../models/RegistrationVerificationChallenge.js';
import EmailDeliveryOutbox from '../models/EmailDeliveryOutbox.js';
import ProductAccessRevocation from '../models/ProductAccessRevocation.js';

export const PRODUCTION_PREFLIGHT_TARGET = Object.freeze({
  appEnv: 'production',
  projectId: '99479a36-f669-461f-ab58-38275adcf2f1',
  environmentId: 'fca0e0af-363d-4e83-b8ac-34788c7093a9',
  serviceId: '596eba47-e6c7-43d9-9e8e-b8eaf8c584dc',
});

export const PRODUCTION_PREFLIGHT_MODELS = Object.freeze([
  User, Exam, AcademicProgram, AcademicSemester, Subject, Topic, Chapter, StudyMaterial, Course,
  QuestionBank, MockTest, TestAttempt, Order, PurchasedAccess, CourseProgress, PaymentWebhookEvent,
  PaymentRefund, PasswordResetRateLimit, RegistrationVerificationChallenge, EmailDeliveryOutbox,
  ProductAccessRevocation,
]);

const activePaymentStatuses = new Set(['pending', 'failed', 'paid', 'partially_refunded']);
const maximumReservationOrders = 500_000;
const defaultClientFactory = (uri) => new mongoose.mongo.MongoClient(uri, {
  appName: 'mednexora-production-readonly-preflight',
  readPreference: 'secondaryPreferred',
  serverSelectionTimeoutMS: 15000,
  monitorCommands: false,
});

function failClosed(code) {
  const error = new Error('Production read-only preflight stopped before inspection.');
  error.code = code;
  return error;
}

function parseHostList(authority) {
  const at = authority.lastIndexOf('@');
  const userInfo = at < 0 ? '' : authority.slice(0, at);
  const hostAndPorts = at < 0 ? authority : authority.slice(at + 1);
  if (!hostAndPorts) throw failClosed('MALFORMED_MONGODB_URI');
  const hosts = hostAndPorts.split(',').map((entry) => {
    const value = entry.trim();
    if (!value) throw failClosed('MALFORMED_MONGODB_URI');
    if (value.startsWith('[')) {
      const closing = value.indexOf(']');
      if (closing < 2 || (value.slice(closing + 1) && !/^:\d{1,5}$/u.test(value.slice(closing + 1)))) {
        throw failClosed('MALFORMED_MONGODB_URI');
      }
      return value.slice(1, closing).toLowerCase();
    }
    const colon = value.lastIndexOf(':');
    const hostname = colon > -1 && /^\d{1,5}$/u.test(value.slice(colon + 1))
      ? value.slice(0, colon)
      : value;
    if (!hostname || /[\s/@?#]/u.test(hostname)) throw failClosed('MALFORMED_MONGODB_URI');
    return hostname.toLowerCase().replace(/\.$/u, '');
  });
  let username = '';
  if (userInfo) {
    const separator = userInfo.indexOf(':');
    const encodedUsername = separator < 0 ? userInfo : userInfo.slice(0, separator);
    try { username = decodeURIComponent(encodedUsername); } catch { throw failClosed('MALFORMED_MONGODB_URI'); }
  }
  return { hosts: [...new Set(hosts)].sort(), username };
}

export function parseMongoTarget(uri) {
  if (typeof uri !== 'string' || !/^mongodb(?:\+srv)?:\/\//u.test(uri)) {
    throw failClosed('MALFORMED_MONGODB_URI');
  }
  const schemeEnd = uri.indexOf('://') + 3;
  const remainder = uri.slice(schemeEnd);
  const authorityEndCandidates = [remainder.indexOf('/'), remainder.indexOf('?')].filter((index) => index >= 0);
  const authorityEnd = authorityEndCandidates.length ? Math.min(...authorityEndCandidates) : remainder.length;
  const authority = remainder.slice(0, authorityEnd);
  const suffix = remainder.slice(authorityEnd);
  const path = suffix.startsWith('/') ? suffix.slice(1).split(/[?#]/u, 1)[0] : '';
  let databaseName;
  try { databaseName = decodeURIComponent(path); } catch { throw failClosed('MALFORMED_MONGODB_URI'); }
  if (!databaseName || databaseName.includes('/') || databaseName.includes('\0')) {
    throw failClosed('MALFORMED_MONGODB_URI');
  }
  const parsedAuthority = parseHostList(authority);
  if (!parsedAuthority.username || !parsedAuthority.hosts.length) throw failClosed('MALFORMED_MONGODB_URI');
  return { databaseName, hosts: parsedAuthority.hosts, username: parsedAuthority.username };
}

function sameStrings(left, right) {
  return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort());
}

export function validateProductionPreflightConfig(environment) {
  if (!environment || environment.APP_ENV !== PRODUCTION_PREFLIGHT_TARGET.appEnv
    || environment.RAILWAY_PROJECT_ID !== PRODUCTION_PREFLIGHT_TARGET.projectId
    || environment.RAILWAY_ENVIRONMENT_ID !== PRODUCTION_PREFLIGHT_TARGET.environmentId
    || environment.RAILWAY_SERVICE_ID !== PRODUCTION_PREFLIGHT_TARGET.serviceId) {
    throw failClosed('PRODUCTION_TARGET_IDENTITY_MISMATCH');
  }

  const applicationTarget = parseMongoTarget(environment.MONGODB_URI);
  const auditTarget = parseMongoTarget(environment.CATALOGUE_AUDIT_MONGODB_URI);
  if (applicationTarget.databaseName !== auditTarget.databaseName
    || !sameStrings(applicationTarget.hosts, auditTarget.hosts)
    || applicationTarget.username === auditTarget.username) {
    throw failClosed('AUDIT_DATABASE_TARGET_MISMATCH');
  }
  return {
    databaseName: applicationTarget.databaseName,
    hosts: applicationTarget.hosts,
    auditUsername: auditTarget.username,
    applicationUsername: applicationTarget.username,
  };
}

function exactlyOneReadRole(roles, databaseName) {
  return Array.isArray(roles)
    && roles.length === 1
    && roles[0]?.role === 'read'
    && roles[0]?.db === databaseName;
}

export function assertReadOnlyMongoIdentity(status, { databaseName, username }) {
  const authInfo = status?.authInfo;
  const users = authInfo?.authenticatedUsers;
  const directRoles = authInfo?.authenticatedUserRoles;
  const inheritedRoles = authInfo?.inheritedUserRoles;
  if (!Array.isArray(users) || users.length !== 1 || users[0]?.user !== username
    || !exactlyOneReadRole(directRoles, databaseName)
    || (inheritedRoles !== undefined && !exactlyOneReadRole(inheritedRoles, databaseName))) {
    throw failClosed('READ_ONLY_ROLE_NOT_CONFIRMED');
  }
  return true;
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

function generatedIndexName(key) {
  return Object.entries(key).map(([field, direction]) => `${field}_${direction}`).join('_');
}

const comparableOptionNames = [
  'name', 'unique', 'sparse', 'partialFilterExpression', 'expireAfterSeconds', 'collation', 'hidden',
  'weights', 'default_language', 'language_override', 'textIndexVersion', 'wildcardProjection',
];

function normalizedIndex(index) {
  const result = { key: Object.fromEntries(Object.entries(index.key ?? {})) };
  for (const name of comparableOptionNames) {
    const value = index[name] ?? index.options?.[name];
    if (value !== undefined) result[name] = canonical(value);
  }
  if (result.name === undefined) result.name = generatedIndexName(index.key ?? {});
  if (result.unique === undefined) result.unique = false;
  if (result.sparse === undefined) result.sparse = false;
  return result;
}

function safeIndexDefinition(index) {
  // getIndexes returns index metadata, not document values. Preserve all
  // fields and the original key order for the owner's exact comparison.
  return { ...index };
}

function indexSignature(index) {
  const { key, ...options } = index;
  return JSON.stringify({ key: Object.entries(key ?? {}), options: canonical(options) });
}

function compareModelIndexes(model, existingIndexes, collectionExists, collectionType) {
  const actual = existingIndexes.map(normalizedIndex);
  return model.schema.indexes().map(([key, options]) => {
    const expected = normalizedIndex({ key, ...options });
    if (collectionType === 'view') return { name: expected.name, key, state: 'collection_name_is_view' };
    const expectedKey = JSON.stringify(Object.entries(expected.key));
    const sameKey = actual.filter((index) => JSON.stringify(Object.entries(index.key)) === expectedKey);
    const exact = sameKey.find((index) => indexSignature(index) === indexSignature(expected));
    if (exact) return { name: expected.name, key, state: 'compatible' };
    if (sameKey.length) return { name: expected.name, key, state: 'conflict', actualNames: sameKey.map((index) => index.name) };
    return { name: expected.name, key, state: collectionExists ? 'missing_index' : 'missing_collection_and_index' };
  });
}

function arraySchemaPaths(model, key) {
  return Object.keys(key).filter((path) => model.schema.path(path)?.instance === 'Array');
}

function duplicatePipeline(model, key, options) {
  const fields = Object.keys(key);
  const pipeline = [];
  if (options.partialFilterExpression) pipeline.push({ $match: options.partialFilterExpression });
  if (options.sparse) pipeline.push({
    $match: { $or: fields.map((field) => ({ [field]: { $exists: true } })) },
  });
  for (const field of arraySchemaPaths(model, key)) {
    pipeline.push({ $unwind: { path: `$${field}`, preserveNullAndEmptyArrays: true } });
  }
  const groupedKey = Object.fromEntries(fields.map((field) => [field, { $ifNull: [`$${field}`, null] }]));
  pipeline.push(
    { $group: { _id: { key: groupedKey, document: '$_id' } } },
    { $group: { _id: '$_id.key', documentCount: { $sum: 1 } } },
    { $match: { documentCount: { $gt: 1 } } },
  );
  const accumulators = {
    duplicateKeyGroups: { $sum: 1 },
    duplicateDocuments: { $sum: '$documentCount' },
    duplicateExcessDocuments: { $sum: { $subtract: ['$documentCount', 1] } },
  };
  if (fields.includes('exam') && fields.includes('slug')) {
    accumulators.missingOrNullExamDuplicateKeyGroups = {
      $sum: { $cond: [{ $eq: ['$_id.exam', null] }, 1, 0] },
    };
  }
  pipeline.push({ $group: { _id: null, ...accumulators } });
  return { pipeline, collation: options.collation };
}

async function duplicateCounts(collection, model, [key, options]) {
  const { pipeline, collation } = duplicatePipeline(model, key, options);
  const cursor = collection.aggregate(pipeline, {
    ...(collation ? { collation } : {}),
    readConcern: { level: 'majority' },
    maxTimeMS: 30_000,
  });
  const rows = await cursor.toArray();
  return rows[0] ?? {
    duplicateKeyGroups: 0,
    duplicateDocuments: 0,
    duplicateExcessDocuments: 0,
    ...(Object.hasOwn(key, 'exam') && Object.hasOwn(key, 'slug')
      ? { missingOrNullExamDuplicateKeyGroups: 0 }
      : {}),
  };
}

function isObjectId(value, ObjectId) {
  return value instanceof ObjectId;
}

function deriveReservationStatus(order) {
  if (order.status === 'paid' && order.accessGrantedAt) return 'settled';
  if (['cancelled', 'refunded'].includes(order.status)) return 'released';
  if (order.status === 'failed' && !order.providerOrderId && order.providerOrderStatus === 'not-created') return 'released';
  return 'active';
}

async function analyzeReservationState(db, ObjectId) {
  const ordersCollection = db.collection(Order.collection.collectionName);
  const studyMaterialCollection = db.collection(StudyMaterial.collection.collectionName);
  const startupNeedsBackfill = await ordersCollection.countDocuments({
    status: { $in: [...activePaymentStatuses] },
    $or: [
      { reservationProductIds: { $not: { $type: 'array' } } },
      { reservationProductIds: { $size: 0 } },
    ],
  }, { readConcern: { level: 'majority' }, maxTimeMS: 30_000 });

  const orders = [];
  let activePaymentOrders = 0;
  let activeOrdersWithValidReservationFields = 0;
  let validReservationOrders = 0;
  let malformedReservationFieldOrders = 0;
  let malformedBackfillOrders = 0;
  let emptyProductRootOrders = 0;
  let scannedOrders = 0;
  const projection = {
    _id: 1, student: 1, items: 1, entitledProductIds: 1, reservationProductIds: 1,
    reservationStatus: 1, status: 1, providerOrderId: 1, providerOrderStatus: 1,
    accessGrantedAt: 1, createdAt: 1,
  };
  const orderCursor = ordersCollection.find({}, {
    projection,
    readConcern: { level: 'majority' },
    batchSize: 500,
    maxTimeMS: 30_000,
  });
  for await (const order of orderCursor) {
    scannedOrders += 1;
    if (scannedOrders > maximumReservationOrders) throw failClosed('RESERVATION_SCAN_LIMIT_EXCEEDED');
    const activePayment = activePaymentStatuses.has(order.status);
    if (activePayment) activePaymentOrders += 1;
    const reservationPresent = Object.hasOwn(order, 'reservationProductIds');
    const reservationsAreArray = Array.isArray(order.reservationProductIds);
    const reservationElementsValid = reservationsAreArray && order.reservationProductIds.every((id) => isObjectId(id, ObjectId));
    if (reservationPresent && (!reservationsAreArray || !reservationElementsValid)) malformedReservationFieldOrders += 1;
    if (reservationsAreArray && order.reservationProductIds.length > 0 && reservationElementsValid) validReservationOrders += 1;
    if (activePayment && reservationsAreArray && order.reservationProductIds.length > 0 && reservationElementsValid) {
      activeOrdersWithValidReservationFields += 1;
    }

    const badEntitlements = order.entitledProductIds !== undefined
      && (!Array.isArray(order.entitledProductIds) || !order.entitledProductIds.every((id) => isObjectId(id, ObjectId)));
    const badItems = order.items !== undefined
      && (!Array.isArray(order.items) || !order.items.every((item) => item && isObjectId(item.product, ObjectId)));
    const badStudent = !isObjectId(order.student, ObjectId);
    if (badEntitlements || badItems || badStudent || (reservationPresent && (!reservationsAreArray || !reservationElementsValid))) {
      malformedBackfillOrders += 1;
      continue;
    }
    const roots = [...new Set([
      ...(order.reservationProductIds ?? []),
      ...(order.entitledProductIds ?? []),
      ...(order.items ?? []).map((item) => item.product),
    ].map((id) => id.toHexString()))];
    if (!roots.length && deriveReservationStatus(order) === 'active') emptyProductRootOrders += 1;
    orders.push({
      orderId: order._id.toHexString(),
      student: order.student.toHexString(),
      roots,
      reservationStatus: deriveReservationStatus(order),
    });
  }

  const graph = new Map();
  let malformedBundleProducts = 0;
  let queue = [...new Set(orders.flatMap((row) => row.roots))];
  while (queue.length) {
    const batch = [...new Set(queue.splice(0, 500))].filter((id) => !graph.has(id));
    if (!batch.length) break;
    const ids = batch.map((id) => new ObjectId(id));
    const productCursor = studyMaterialCollection.find({ _id: { $in: ids } }, {
      projection: { _id: 1, bundleItems: 1 },
      readConcern: { level: 'majority' },
      batchSize: 500,
      maxTimeMS: 30_000,
    });
    for await (const product of productCursor) {
      let children = [];
      if (product.bundleItems !== undefined) {
        if (!Array.isArray(product.bundleItems) || !product.bundleItems.every((id) => isObjectId(id, ObjectId))) {
          malformedBundleProducts += 1;
        } else {
          children = product.bundleItems.map((id) => id.toHexString());
        }
      }
      graph.set(product._id.toHexString(), children);
      queue.push(...children);
    }
    for (const id of batch) if (!graph.has(id)) graph.set(id, []);
  }

  const keys = new Map();
  for (const row of orders) {
    if (row.reservationStatus !== 'active') continue;
    const products = new Set(row.roots);
    const pending = [...row.roots];
    while (pending.length) {
      const productId = pending.pop();
      for (const child of graph.get(productId) ?? []) {
        if (products.has(child)) continue;
        products.add(child);
        pending.push(child);
      }
    }
    const student = row.student;
    const orderId = row.orderId;
    for (const productId of products) {
      const key = `${student}:${productId}`;
      const orderIds = keys.get(key) ?? new Set();
      orderIds.add(orderId);
      keys.set(key, orderIds);
    }
  }
  let conflictKeyGroups = 0;
  let conflictExcessOrders = 0;
  for (const orderIds of keys.values()) {
    if (orderIds.size > 1) {
      conflictKeyGroups += 1;
      conflictExcessOrders += orderIds.size - 1;
    }
  }
  return {
    ordersCollectionPresent: true,
    totalOrders: scannedOrders,
    activePaymentOrders,
    activeOrdersWithValidReservationFields,
    validReservationOrders,
    ordersRequiringStartupBackfill: startupNeedsBackfill,
    malformedReservationFieldOrders,
    malformedBackfillOrders,
    malformedBundleProducts,
    activeOrdersWithNoProductRoots: emptyProductRootOrders,
    proposedBackfillConflictAnalysis: {
      complete: malformedBackfillOrders === 0 && malformedBundleProducts === 0,
      conflictKeyGroups,
      excessConflictingOrders: conflictExcessOrders,
    },
  };
}

export async function inspectProductionDatabase({ db, models = PRODUCTION_PREFLIGHT_MODELS }) {
  const collectionInfos = await db.listCollections({}, { nameOnly: false }).toArray();
  const infoByName = new Map(collectionInfos.map((info) => [info.name, info]));
  const existingNames = collectionInfos.map((info) => info.name).sort();
  const existingByName = new Map();
  const collections = [];
  for (const name of existingNames) {
    const collectionInfo = infoByName.get(name);
    if (collectionInfo?.type === 'view') {
      existingByName.set(name, []);
      collections.push({ name, type: 'view', indexes: [] });
      continue;
    }
    let indexes = [];
    try {
      indexes = await db.collection(name).listIndexes().toArray();
    } catch (error) {
      if (error?.code !== 26 && error?.codeName !== 'NamespaceNotFound') throw failClosed('INDEX_INVENTORY_FAILED');
    }
    existingByName.set(name, indexes);
    collections.push({
      name,
      type: collectionInfo?.type ?? 'collection',
      indexes: indexes.map(safeIndexDefinition),
    });
  }

  const modelCompatibility = [];
  const uniqueIndexChecks = [];
  for (const model of models) {
    const collectionName = model.collection.collectionName;
    const present = existingNames.includes(collectionName);
    const collectionType = infoByName.get(collectionName)?.type ?? 'collection';
    const existingIndexes = existingByName.get(collectionName) ?? [];
    const modelIndexes = compareModelIndexes(model, existingIndexes, present, collectionType);
    modelCompatibility.push({
      model: model.modelName,
      collection: collectionName,
      collectionPresent: present,
      indexes: modelIndexes,
    });
    if (collectionType === 'view' && model.modelName === Order.modelName) {
      throw failClosed('EXPECTED_COLLECTION_IS_VIEW');
    }
    const collection = db.collection(collectionName);
    for (const declaration of model.schema.indexes()) {
      const [key, options] = declaration;
      if (options.unique !== true) continue;
      const duplicateCount = !present
        ? {
          duplicateKeyGroups: 0,
          duplicateDocuments: 0,
          duplicateExcessDocuments: 0,
          ...(Object.hasOwn(key, 'exam') && Object.hasOwn(key, 'slug')
            ? { missingOrNullExamDuplicateKeyGroups: 0 }
            : {}),
        }
        : collectionType === 'view'
          ? { duplicateAnalysis: 'unavailable_view' }
          : await duplicateCounts(collection, model, declaration);
      let legacyExamFieldCounts;
      if (present && collectionType !== 'view' && Object.keys(key).length === 2 && Object.hasOwn(key, 'exam') && Object.hasOwn(key, 'slug')) {
        legacyExamFieldCounts = {
          missingExamDocuments: await collection.countDocuments({ exam: { $exists: false } }, { readConcern: { level: 'majority' }, maxTimeMS: 30_000 }),
          explicitNullExamDocuments: await collection.countDocuments({ exam: { $type: 10 } }, { readConcern: { level: 'majority' }, maxTimeMS: 30_000 }),
        };
      }
      uniqueIndexChecks.push({
        model: model.modelName,
        collection: collectionName,
        collectionPresent: present,
        collectionType,
        index: normalizedIndex({ key, ...options }),
        ...duplicateCount,
        ...(legacyExamFieldCounts ? { legacyExamFieldCounts } : {}),
      });
    }
  }

  const reservationState = existingNames.includes(Order.collection.collectionName)
    ? await analyzeReservationState(db, mongoose.mongo.ObjectId)
    : {
      ordersCollectionPresent: false,
      totalOrders: 0,
      activePaymentOrders: 0,
      activeOrdersWithValidReservationFields: 0,
      validReservationOrders: 0,
      ordersRequiringStartupBackfill: 0,
      malformedReservationFieldOrders: 0,
      malformedBackfillOrders: 0,
      malformedBundleProducts: 0,
      activeOrdersWithNoProductRoots: 0,
      proposedBackfillConflictAnalysis: { complete: true, conflictKeyGroups: 0, excessConflictingOrders: 0 },
    };
  return { collections, modelCompatibility, uniqueIndexChecks, reservations: reservationState };
}

export async function runProductionReadonlyPreflight({
  environment = process.env,
  clientFactory = defaultClientFactory,
  models = PRODUCTION_PREFLIGHT_MODELS,
} = {}) {
  const target = validateProductionPreflightConfig(environment);
  const client = clientFactory(environment.CATALOGUE_AUDIT_MONGODB_URI);
  try {
    await client.connect();
    const status = await client.db('admin').command({ connectionStatus: 1, showPrivileges: true });
    assertReadOnlyMongoIdentity(status, { databaseName: target.databaseName, username: target.auditUsername });
    const db = client.db(target.databaseName);
    const diagnostic = await inspectProductionDatabase({ db, models });
    const targetFingerprint = createHash('sha256').update(JSON.stringify({
      appEnv: PRODUCTION_PREFLIGHT_TARGET.appEnv,
      projectId: PRODUCTION_PREFLIGHT_TARGET.projectId,
      environmentId: PRODUCTION_PREFLIGHT_TARGET.environmentId,
      serviceId: PRODUCTION_PREFLIGHT_TARGET.serviceId,
      hosts: target.hosts,
      databaseName: target.databaseName,
    })).digest('hex');
    return {
      target: {
        appEnv: PRODUCTION_PREFLIGHT_TARGET.appEnv,
        railwayProjectId: PRODUCTION_PREFLIGHT_TARGET.projectId,
        railwayEnvironmentId: PRODUCTION_PREFLIGHT_TARGET.environmentId,
        railwayServiceId: PRODUCTION_PREFLIGHT_TARGET.serviceId,
        databaseName: target.databaseName,
        fingerprint: targetFingerprint,
        readOnlyRoleVerified: true,
      },
      ...diagnostic,
    };
  } finally {
    await client.close();
  }
}
