const hasPrimaryField = (index) => Object.hasOwn(index.key ?? {}, 'isPrimary');

const exactPrimaryKeyPattern = (index) => {
  const entries = Object.entries(index.key ?? {});
  return entries.length === 1 && entries[0][0] === 'isPrimary' && entries[0][1] === 1;
};

const exactPrimaryPartialFilter = (filter) => {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return false;
  const entries = Object.entries(filter);
  if (entries.length !== 1 || entries[0][0] !== 'isPrimary') return false;
  const value = entries[0][1];
  if (value === true) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const operators = Object.entries(value);
  return operators.length === 1 && operators[0][0] === '$eq' && operators[0][1] === true;
};

const simpleCollationDefaults = {
  locale: 'simple',
  caseLevel: false,
  caseFirst: 'off',
  strength: 3,
  numericOrdering: false,
  alternate: 'non-ignorable',
  maxVariable: 'punct',
  normalization: false,
  backwards: false,
};

const hasSchemaEquivalentCollation = (collation) => {
  if (collation === undefined || collation === null) return true;
  if (!collation || typeof collation !== 'object' || Array.isArray(collation)) return false;
  return collation.locale === 'simple'
    && Object.entries(collation).every(([key, value]) => key === 'version'
      || (Object.hasOwn(simpleCollationDefaults, key) && simpleCollationDefaults[key] === value));
};

const matchesExpectedPrimaryIndex = (index) => exactPrimaryKeyPattern(index)
  && index.unique === true
  && exactPrimaryPartialFilter(index.partialFilterExpression)
  && index.sparse !== true
  && (index.expireAfterSeconds === undefined || index.expireAfterSeconds === null)
  && hasSchemaEquivalentCollation(index.collation);

export async function ensurePrimaryExamIndex(ExamModel) {
  let indexes;
  try {
    indexes = await ExamModel.collection.indexes();
  } catch (error) {
    if (error?.code === 26 || error?.codeName === 'NamespaceNotFound') return [];
    throw error;
  }
  const correctIndex = indexes.some(matchesExpectedPrimaryIndex);

  // Any other index containing this field is reviewed as a conflict. It may
  // have a different key order, direction, compound suffix, or partial filter
  // that does not enforce the model's exact uniqueness invariant.
  const incompatibleIndex = indexes.find((index) => index.name !== '_id_'
    && hasPrimaryField(index)
    && !matchesExpectedPrimaryIndex(index));
  if (incompatibleIndex) {
    const error = new Error(`The existing ${incompatibleIndex.name} index is incompatible with the primary exam constraint. Resolve it with an explicit, reviewed migration before starting the application.`);
    error.code = 'PRIMARY_EXAM_INDEX_INCOMPATIBLE';
    error.indexName = incompatibleIndex.name;
    throw error;
  }
  if (correctIndex) return [];

  // Model initialization runs immediately after this guard in server startup.
  // Leave index creation to that existing initialization path when no conflicting
  // index exists; never silently drop or replace an index here.
  return [];
}

export default ensurePrimaryExamIndex;
