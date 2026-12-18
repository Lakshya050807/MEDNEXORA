const primaryKeyPattern = (index) => {
  const entries = Object.entries(index.key ?? {});
  return entries.length === 1 && entries[0][0] === 'isPrimary' && entries[0][1] === 1;
};

const requiredPrimaryIndex = (index) => {
  const partialFilter = index.partialFilterExpression;
  return index.name === 'isPrimary_1'
    && index.unique === true
    && partialFilter?.isPrimary === true
    && Object.keys(partialFilter).length === 1
    && index.sparse !== true
    && index.hidden !== true
    && index.expireAfterSeconds === undefined
    && index.collation === undefined;
};

export async function ensurePrimaryExamIndex(ExamModel) {
  let indexes;
  try {
    indexes = await ExamModel.collection.indexes();
  } catch (error) {
    if (error?.code === 26 || error?.codeName === 'NamespaceNotFound') return [];
    throw error;
  }
  const primaryIndexes = indexes.filter((index) => index.name !== '_id_' && primaryKeyPattern(index));
  const hasConflictingIndex = primaryIndexes.length > 1
    || primaryIndexes.some((index) => !requiredPrimaryIndex(index));

  if (hasConflictingIndex) {
    throw new Error('Existing primary-exam index does not match the required unique partial index; manual review is required.');
  }

  // Model.init() creates the declared index when it is absent. Never drop an
  // existing index automatically during application startup; mismatches need
  // an explicit, reviewed migration.
  return [];
}

export default ensurePrimaryExamIndex;
