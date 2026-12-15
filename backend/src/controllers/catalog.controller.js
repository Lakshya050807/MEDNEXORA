import mongoose from 'mongoose';
import { materialCategories, resourceTypes } from '../models/StudyMaterial.js';
import { publishedExamFilter } from '../services/examPublication.js';

const resourceLabels = Object.freeze({
  notes: 'Notes',
  'practice-paper': 'Practice paper',
  'previous-year-paper': 'Previous-year paper',
  'mock-test': 'Mock test',
  'video-course': 'Video course',
  'crash-course': 'Crash course',
  bundle: 'Preparation bundle',
});

function validObjectId(value) {
  return mongoose.isValidObjectId(value);
}

function parseInteger(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    const error = new Error(`${name} must be an integer between ${min} and ${max}.`);
    error.status = 400;
    throw error;
  }
  return number;
}

function normalizedReference(value) {
  if (!value) return null;
  const reference = typeof value.toObject === 'function' ? value.toObject() : value;
  if (typeof reference !== 'object') return String(reference);
  if (typeof reference.toHexString === 'function') return reference.toHexString();
  if (!reference._id && !reference.id) return String(reference);
  return {
    id: String(reference._id ?? reference.id),
    name: reference.name ?? reference.title ?? '',
    slug: reference.slug ?? '',
    ...(reference.isPrimary !== undefined ? { isPrimary: reference.isPrimary } : {}),
    ...(reference.courseType ? { courseType: reference.courseType } : {}),
    ...(reference.category ? { category: reference.category } : {}),
    ...(reference.targetAudience ? { targetAudience: reference.targetAudience } : {}),
    ...(reference.resourceType ? { resourceType: reference.resourceType } : {}),
    ...(reference.durationMinutes ? { durationMinutes: reference.durationMinutes } : {}),
    ...(reference.lessonCount !== undefined ? { lessonCount: reference.lessonCount } : {}),
    ...(Array.isArray(reference.outline) ? { outline: reference.outline } : {}),
    ...(reference.course && !['draft', 'archived'].includes(reference.course.publicationStatus)
      ? { courseId: String(reference.course._id ?? reference.course.id) }
      : {}),
  };
}

export function serializeProduct(document, { includeAdminMetadata = false } = {}) {
  const product = typeof document?.toObject === 'function' ? document.toObject() : { ...document };
  if (!product) return null;
  delete product.__v;
  delete product.contentUrl;
  const isVerified = product.contentVerificationStatus === 'verified'
    && product.contentVerifiedAt instanceof Date
    && product.contentVerifiedBy != null;
  const contentVerificationStatus = isVerified ? 'verified' : 'unverified';
  const contentVerifiedAt = isVerified ? product.contentVerifiedAt : null;
  delete product.contentVerifiedBy;
  delete product.contentVerificationNote;
  delete product.contentVerificationHistory;
  delete product.publicationHistory;
  const topics = (product.topics ?? []).map(normalizedReference).filter(Boolean);
  const bundleItems = (product.bundleItems ?? []).map(normalizedReference).filter(Boolean);
  const resourceType = product.resourceType;
  const paperLabel = resourceType === 'previous-year-paper'
    ? (product.paperClassification === 'verified-previous-year' ? 'Verified previous-year paper' : 'Unverified previous-year paper')
    : resourceType === 'practice-paper'
      ? 'Original practice paper'
      : resourceType === 'mock-test'
        ? 'Original mock test'
        : null;
  const pricePaise = Number.isSafeInteger(product.pricePaise) ? product.pricePaise : null;
  const discountPaise = Number.isSafeInteger(product.discountPaise) ? product.discountPaise : 0;
  const currentPricePaise = Number.isSafeInteger(product.currentPricePaise)
    ? product.currentPricePaise
    : pricePaise === null ? null : pricePaise - discountPaise;
  const course = ['draft', 'archived'].includes(product.course?.publicationStatus) ? null : normalizedReference(product.course);
  return {
    ...product,
    id: String(product._id ?? product.id),
    contentVerificationStatus,
    contentVerifiedAt,
    exam: normalizedReference(product.exam),
    academicSemester: normalizedReference(product.academicSemester),
    subject: normalizedReference(product.subject),
    chapter: normalizedReference(product.chapter),
    topic: normalizedReference(product.topic),
    topics,
    bundleItems,
    course,
    resourceTypeLabel: resourceLabels[resourceType] ?? 'Study resource',
    paperLabel,
    pricePaise,
    discountPaise,
    currentPricePaise,
    isFree: currentPricePaise === 0,
    ...(includeAdminMetadata ? {
      contentVerifiedBy: isVerified ? String(document.contentVerifiedBy?._id ?? document.contentVerifiedBy) : null,
      contentVerificationNote: document.contentVerificationNote ?? '',
      contentVerificationHistory: document.contentVerificationHistory ?? [],
      publicationHistory: document.publicationHistory ?? [],
    } : {}),
  };
}

function populateProduct(query) {
  return query
    .populate({ path: 'exam', select: 'name slug region publicationStatus', match: publishedExamFilter() })
    .populate({ path: 'academicSemester', select: 'name semesterNumber publicationStatus academicProgram', populate: { path: 'academicProgram', select: 'name slug programType publicationStatus' } })
    .populate({ path: 'subject', select: 'name slug publicationStatus academicSemester', match: { publicationStatus: 'published' }, populate: { path: 'academicSemester', select: 'name semesterNumber publicationStatus academicProgram', populate: { path: 'academicProgram', select: 'name slug publicationStatus' } } })
    .populate({ path: 'chapter', select: 'name slug publicationStatus', match: { publicationStatus: 'published' } })
    .populate({ path: 'topic', select: 'name slug', match: { publicationStatus: 'published' } })
    .populate({ path: 'topics', select: 'name slug', match: { publicationStatus: 'published' } })
    .populate('course', 'courseType category targetAudience durationMinutes lessonCount outline publicationStatus')
    .populate({ path: 'bundleItems', select: 'title slug resourceType publicationStatus course', match: { publicationStatus: 'published' } })
    .populate({ path: 'bundleItems.course', select: 'publicationStatus' });
}

function serializePublicExam(exam) {
  const {
    officialSources: _legacyOfficialSources,
    publishedWithoutVerifiedSource: _legacyPublicationMarker,
    ...publicExam
  } = exam;
  return publicExam;
}

async function publishedHierarchyClauses({ ProductModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, ChapterModel, TopicModel, CourseModel }) {
  const exams = await ExamModel.find(publishedExamFilter()).select('_id').lean();
  const programs = AcademicProgramModel?.find ? await AcademicProgramModel.find({ publicationStatus: 'published' }).select('_id').lean() : [];
  const programIds = programs.map((program) => program._id);
  const semesters = programIds.length && AcademicSemesterModel?.find
    ? await AcademicSemesterModel.find({ academicProgram: { $in: programIds }, publicationStatus: 'published' }).select('_id academicProgram').lean()
    : [];
  const contexts = [
    ...(exams ?? []).map((exam) => ({ examId: exam._id, semesterId: null })),
    ...(semesters ?? []).map((semester) => ({ examId: null, semesterId: semester._id })),
  ];
  const visibleParents = [];
  for (const context of contexts) {
    const subjectFilter = context.examId
      ? { exam: context.examId, publicationStatus: 'published' }
      : { academicSemester: context.semesterId, exam: null, publicationStatus: 'published' };
    const subjects = await SubjectModel.find(subjectFilter).select('_id').lean();
    const subjectIds = (subjects ?? []).map((subject) => subject._id);
    if (!subjectIds.length) continue;
    const childParent = context.examId ? { exam: context.examId } : { exam: null };
    const chapters = await ChapterModel.find({ subject: { $in: subjectIds }, ...childParent, publicationStatus: 'published' }).select('_id').lean();
    const chapterIds = (chapters ?? []).map((chapter) => chapter._id);
    const topics = await TopicModel.find({ subject: { $in: subjectIds }, ...childParent }).select('_id publicationStatus chapter').lean();
    const visibleChapterIds = new Set(chapterIds.map(String));
    const visibleTopicIds = (topics ?? [])
      .filter((topic) => topic.publicationStatus === 'published' && (!topic.chapter || visibleChapterIds.has(String(topic.chapter))))
      .map((topic) => topic._id);
    const childFilters = [
      { $or: [{ chapter: null }, { chapter: { $in: chapterIds } }] },
      { $or: [{ topic: null }, { topic: { $in: visibleTopicIds } }] },
      ...(visibleTopicIds.length
        ? [{ topics: { $not: { $elemMatch: { $nin: visibleTopicIds } } } }]
        : [{ topics: { $size: 0 } }]),
    ];
    const parentFilter = context.examId
      ? { exam: context.examId, academicSemester: null }
      : { exam: null, academicSemester: context.semesterId };
    const directSubjectClause = { ...parentFilter, subject: { $in: subjectIds }, $and: childFilters };
    const courses = CourseModel?.find
      ? await CourseModel.find({ ...parentFilter, publicationStatus: 'published' }).select('product subjects').lean()
      : [];
    const configuredProducts = (courses ?? [])
      .filter((course) => Array.isArray(course.subjects) && course.subjects.length > 0
        && (context.examId
          ? course.subjects.every((subject) => subjectIds.some((id) => String(id) === String(subject?._id ?? subject)))
          : course.subjects.every((subject) => subjectIds.some((id) => String(id) === String(subject?._id ?? subject)))))
      .map((course) => course.product?._id ?? course.product).filter(Boolean);
    const courseProducts = configuredProducts.length && ProductModel?.find
      ? await ProductModel.find({ _id: { $in: configuredProducts }, ...parentFilter, publicationStatus: 'published', resourceType: { $in: ['video-course', 'crash-course'] } }).select('_id').lean()
      : [];
    const courseProductIds = (courseProducts ?? []).map((product) => product._id);
    visibleParents.push({ $or: [
      directSubjectClause,
      ...(courseProductIds.length ? [{ ...parentFilter, resourceType: { $in: ['video-course', 'crash-course'] }, _id: { $in: courseProductIds }, $and: childFilters }] : []),
    ] });
  }
  return visibleParents.length ? [{ $or: visibleParents }] : [{ _id: { $in: [] } }];
}

function badRequest(response, message) {
  return response.status(400).json({ message });
}

function safeValidationMessage(error) {
  if (error?.name === 'ValidationError') {
    return Object.values(error.errors ?? {}).map((item) => item.message).filter(Boolean).join(' ') || 'The submitted catalogue data is invalid.';
  }
  if (error?.name === 'CastError') return 'One or more catalogue references are invalid.';
  return null;
}

function duplicateMessage(kind, error) {
  if (kind === 'exam' && error?.keyPattern?.isPrimary) {
    return 'Only one examination can be primary. Clear the current primary selection first.';
  }
  if (kind === 'academicProgram') return 'An academic programme with this slug already exists.';
  if (kind === 'academicSemester') return 'This programme already has a semester with that number.';
  if (kind === 'subject') return 'A subject with these identifiers already exists.';
  return 'A catalogue item with those identifiers already exists.';
}

function logStudyMaterialMongoError(error, operation, Model) {
  if (error?.name !== 'MongoServerError') return;
  const diagnostics = {
    name: error.name,
    model: 'StudyMaterial',
    collection: error.collectionName ?? error.ns ?? Model.collection?.collectionName ?? 'studymaterials',
    operation,
    code: error.code ?? null,
    codeName: error.codeName ?? null,
    message: error.message ?? 'MongoDB operation failed.',
    keyPattern: error.keyPattern ?? null,
    keyValue: error.keyValue ?? null,
    stack: error.stack ?? null,
  };
  // These diagnostics stay in backend logs. The API response continues to use
  // the generic safe error message from the app error handler.
  console.error('MongoDB StudyMaterial operation failed:', JSON.stringify(diagnostics));
}

function toAdminBody(body, fields) {
  const result = {};
  const optionalReferences = new Set(['exam', 'subject', 'chapter', 'topic', 'product', 'course', 'academicProgram', 'academicSemester']);
  for (const field of fields) {
    if (Object.hasOwn(body ?? {}, field)) result[field] = (optionalReferences.has(field) || ['category', 'difficultyLevel', 'semesterNumber'].includes(field)) && body[field] === '' ? null : body[field];
  }
  return result;
}

export function isCurrentlyAvailableAcademicSemester(programSlug, semesterNumber) {
  if (!programSlug) return semesterNumber === null || semesterNumber === undefined || semesterNumber === '';
  const number = Number(semesterNumber);
  return programSlug === 'bsc-nursing' && number === 1 && Number.isSafeInteger(number);
}

function relationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

const referenceId = (value) => value?._id ?? value;

function plainSubdocument(value) {
  return value && typeof value.toObject === 'function' ? value.toObject() : { ...(value ?? {}) };
}

function idString(value) {
  const id = value?._id ?? value?.id ?? value;
  return id == null ? '' : String(id);
}

function preserveCourseModules(existingModules = [], incomingModules = [], { allowNewIds = false } = {}) {
  const existing = existingModules.map(plainSubdocument);
  const existingById = new Map(existing.filter((module) => module._id).map((module) => [idString(module._id), module]));
  const seenModuleIds = new Set();
  const merged = incomingModules.map((value) => {
    const module = plainSubdocument(value);
    const moduleId = idString(module._id);
    const oldModule = moduleId ? existingById.get(moduleId) : null;
    if (moduleId && !oldModule && !allowNewIds) throw relationError('A course module ID must belong to this course.');
    if (oldModule) seenModuleIds.add(moduleId);

    const result = oldModule ? { ...oldModule, ...module, _id: oldModule._id } : module;
    if (Array.isArray(module.lessons)) {
      const oldLessons = oldModule?.lessons ?? [];
      const oldLessonsById = new Map(oldLessons.filter((lesson) => lesson._id).map((lesson) => [idString(lesson._id), lesson]));
      const seenLessonIds = new Set();
      const lessons = module.lessons.map((lessonValue) => {
        const lesson = plainSubdocument(lessonValue);
        const lessonId = idString(lesson._id);
        const oldLesson = lessonId ? oldLessonsById.get(lessonId) : null;
        if (lessonId && !oldLesson && !allowNewIds) throw relationError('A lesson ID must belong to its existing course module.');
        if (oldLesson) seenLessonIds.add(lessonId);
        const normalized = oldLesson ? { ...oldLesson, ...lesson, _id: oldLesson._id } : { ...lesson };
        // New lessons start in draft. Existing legacy lessons with no status keep
        // that state when edited, preserving their existing student visibility.
        if (!oldLesson && !normalized.publicationStatus) normalized.publicationStatus = 'draft';
        return normalized;
      });
      result.lessons = [...lessons, ...oldLessons.filter((lesson) => !seenLessonIds.has(idString(lesson._id)))];
    } else if (oldModule) {
      result.lessons = oldModule.lessons ?? [];
    } else {
      result.lessons = [];
    }
    return result;
  });

  return [...merged, ...existing.filter((module) => !seenModuleIds.has(idString(module._id)))];
}

const adminFields = {
  academicProgram: ['name', 'slug', 'description', 'programType', 'publicationStatus', 'sortOrder'],
  academicSemester: ['academicProgram', 'semesterNumber', 'name', 'description', 'publicationStatus', 'sortOrder'],
  exam: ['name', 'slug', 'region', 'description', 'eligibility', 'syllabus', 'pattern', 'isPrimary', 'publicationStatus'],
  subject: ['exam', 'academicSemester', 'name', 'slug', 'programSlug', 'semesterNumber', 'description', 'sortOrder', 'publicationStatus'],
  chapter: ['exam', 'subject', 'name', 'slug', 'description', 'sortOrder', 'publicationStatus'],
  topic: ['exam', 'subject', 'chapter', 'name', 'slug', 'description', 'sortOrder', 'publicationStatus'],
  product: ['exam', 'academicSemester', 'title', 'slug', 'description', 'detailedDescription', 'contentSource', 'category', 'difficultyLevel', 'language', 'pricePaise', 'discountPaise', 'thumbnailUrl', 'subject', 'chapter', 'topic', 'topics', 'bundleItems', 'resourceType', 'publicationStatus', 'paperClassification', 'previousYearSource', 'format', 'fileSizeBytes', 'durationMinutes', 'course', 'keywords', 'learningOutcomes', 'preview', 'contentUrl'],
  course: ['product', 'exam', 'academicSemester', 'category', 'targetAudience', 'subjects', 'courseType', 'durationMinutes', 'lessonCount', 'outline', 'modules', 'publicationStatus'],
  questionBank: ['exam', 'subject', 'product', 'title', 'questions', 'publicationStatus'],
  mockTest: ['product', 'exam', 'academicSemester', 'title', 'description', 'instructions', 'questionBanks', 'durationMinutes', 'questionCount', 'marksPerQuestion', 'totalMarks', 'negativeMarkingEnabled', 'negativeMarksPerQuestion', 'patternVerified', 'allowAnswerReview', 'revealExplanations', 'publicationStatus'],
};

function adminHandlers(Model, kind, validate = async () => {}) {
  const fields = adminFields[kind];
  const addHistoryEvent = (document, field, event) => {
    const history = Array.isArray(document[field]) ? document[field] : [];
    document[field] = [...history, event].slice(-50);
  };
  return {
    create: async (request, response, next) => {
      let operation = `${Model.modelName ?? kind}.validate`;
      try {
        const data = toAdminBody(request.body, fields);
        if (kind === 'product') {
          const now = new Date();
          data.contentVerificationStatus = 'unverified';
          data.contentVerifiedAt = null;
          data.contentVerifiedBy = null;
          data.contentVerificationNote = '';
          data.contentVerificationHistory = [];
          data.publicationHistory = data.publicationStatus === 'published'
            ? [{ status: 'published', changedAt: now, changedBy: request.admin?._id }]
            : [];
          data.contentUploadedAt = data.contentUrl ? now : null;
        }
        if (kind === 'course' && Array.isArray(data.modules)) {
          data.modules = preserveCourseModules([], data.modules, { allowNewIds: true });
          data.lessonCount = data.modules.reduce((count, module) => count + (module.lessons?.length ?? 0), 0);
        }
        await validate(data);
        operation = `${Model.modelName ?? kind}.create`;
        const document = await Model.create(data);
        return response.status(201).json({ [kind]: kind === 'product' ? serializeProduct(document, { includeAdminMetadata: true }) : document.toJSON() });
      } catch (error) {
        if (kind === 'product') logStudyMaterialMongoError(error, operation, Model);
        const validationMessage = safeValidationMessage(error);
        if (validationMessage) return badRequest(response, validationMessage);
        if (error?.code === 11000) return response.status(409).json({ message: duplicateMessage(kind, error) });
        return next(error);
      }
    },
    update: async (request, response, next) => {
      if (!validObjectId(request.params.id)) return badRequest(response, 'Enter a valid catalogue item ID.');
      let operation = `${Model.modelName ?? kind}.findById`;
      try {
        const document = await Model.findById(request.params.id);
        if (!document) return response.status(404).json({ message: 'The catalogue item was not found.' });
        const data = toAdminBody(request.body, fields);
        const previousPublicationStatus = document.publicationStatus;
        const previousVerificationStatus = document.contentVerificationStatus ?? 'unverified';
        const productContentFields = ['title', 'slug', 'description', 'detailedDescription', 'contentSource', 'contentUrl', 'resourceType', 'category', 'format', 'thumbnailUrl', 'fileSizeBytes', 'durationMinutes', 'subject', 'academicSemester', 'chapter', 'topic', 'topics', 'keywords', 'learningOutcomes', 'preview', 'paperClassification', 'previousYearSource'];
        const contentChanged = kind === 'product' && productContentFields.some((field) => Object.hasOwn(data, field));
        if (kind === 'course' && Array.isArray(data.modules)) {
          data.modules = preserveCourseModules(document.modules ?? [], data.modules);
          data.lessonCount = data.modules.reduce((count, module) => count + (module.lessons?.length ?? 0), 0);
        }
        document.set(data);
        if (kind === 'product') {
          const actor = request.admin?._id;
          const now = new Date();
          if (document.publicationStatus !== previousPublicationStatus) {
            const history = Array.isArray(document.publicationHistory) ? document.publicationHistory : [];
            document.publicationHistory = [...history, { status: document.publicationStatus, changedAt: now, changedBy: actor }].slice(-50);
          }
          if (Object.hasOwn(data, 'contentUrl')) document.contentUploadedAt = data.contentUrl ? now : null;
          if (contentChanged && previousVerificationStatus === 'verified') {
            document.contentVerificationStatus = 'unverified';
            document.contentVerifiedAt = null;
            document.contentVerifiedBy = null;
            document.contentVerificationNote = '';
            addHistoryEvent(document, 'contentVerificationHistory', {
              action: 'reset-after-content-update', changedAt: now, changedBy: actor,
              note: 'Content changed; administrator review is required again.',
            });
          }
        }
        operation = `${Model.modelName ?? kind}.validate`;
        await validate(document);
        operation = `${Model.modelName ?? kind}.save`;
        await document.save();
        return response.status(200).json({ [kind]: kind === 'product' ? serializeProduct(document, { includeAdminMetadata: true }) : document.toJSON() });
      } catch (error) {
        if (kind === 'product') logStudyMaterialMongoError(error, operation, Model);
        const validationMessage = safeValidationMessage(error);
        if (validationMessage) return badRequest(response, validationMessage);
        if (error?.code === 11000) return response.status(409).json({ message: duplicateMessage(kind, error) });
        return next(error);
      }
    },
  };
}

export function createCatalogController({ AcademicProgramModel, AcademicSemesterModel, ProductModel, ExamModel, SubjectModel, ChapterModel, TopicModel, CourseModel, QuestionBankModel, MockTestModel, TestAttemptModel, OrderModel, PurchasedAccessModel }) {
  const setProductVerification = async (request, response, next) => {
    try {
      if (!validObjectId(request.params.id)) return badRequest(response, 'Enter a valid catalogue item ID.');
      const status = request.body?.status;
      if (!['verified', 'unverified'].includes(status)) return badRequest(response, 'Choose verified or unverified as the content review status.');
      const note = typeof request.body?.note === 'string' ? request.body.note.trim() : '';
      if (note.length > 1000) return badRequest(response, 'The review note must be 1,000 characters or fewer.');
      const document = await ProductModel.findById(request.params.id);
      if (!document) return response.status(404).json({ message: 'The catalogue item was not found.' });
      const previous = document.contentVerificationStatus === 'verified' && document.contentVerifiedAt && document.contentVerifiedBy
        ? 'verified'
        : 'unverified';
      if (previous === status) return response.status(200).json({ product: serializeProduct(document, { includeAdminMetadata: true }) });
      const actor = request.admin?._id;
      if (!validObjectId(actor)) return response.status(403).json({ message: 'Administrator identity could not be verified.' });
      const now = new Date();
      document.contentVerificationStatus = status;
      document.contentVerifiedAt = status === 'verified' ? now : null;
      document.contentVerifiedBy = status === 'verified' ? actor : null;
      document.contentVerificationNote = status === 'verified' ? note : '';
      const history = Array.isArray(document.contentVerificationHistory) ? document.contentVerificationHistory : [];
      document.contentVerificationHistory = [...history, {
        action: status === 'verified' ? 'verified' : 'marked-unverified',
        changedAt: now,
        changedBy: actor,
        note,
      }].slice(-50);
      await document.save();
      return response.status(200).json({ product: serializeProduct(document, { includeAdminMetadata: true }) });
    } catch (error) {
      const validationMessage = safeValidationMessage(error);
      if (validationMessage) return badRequest(response, validationMessage);
      return next(error);
    }
  };
  const validateAcademicProgram = async (data) => {
    const slug = String(data.slug ?? '').trim().toLowerCase();
    if (slug && AcademicProgramModel?.findOne) {
      const duplicate = await AcademicProgramModel.findOne({ slug }).select('_id').lean();
      if (duplicate && String(duplicate._id) !== String(data._id ?? '')) throw relationError('An academic programme with this slug already exists.');
    }
  };
  const academicProgramAdmin = adminHandlers(AcademicProgramModel, 'academicProgram', validateAcademicProgram);
  const validateAcademicSemester = async (data) => {
    if (!validObjectId(referenceId(data.academicProgram))) throw relationError('Choose an existing academic programme.');
    const program = await AcademicProgramModel.findById(referenceId(data.academicProgram)).select('publicationStatus');
    if (!program) throw relationError('The selected academic programme was not found.');
    if (data.publicationStatus === 'published' && program.publicationStatus !== 'published') {
      throw relationError('Publish the academic programme before publishing its semesters.');
    }
  };
  const academicSemesterAdmin = adminHandlers(AcademicSemesterModel, 'academicSemester', validateAcademicSemester);
  const examAdmin = adminHandlers(ExamModel, 'exam');
  const validateSubject = async (data) => {
    if (data.academicSemester) {
      if (data.exam || data.programSlug || data.semesterNumber !== null && data.semesterNumber !== undefined) {
        throw relationError('Use either the academic semester relationship or the legacy examination/programme fields, not both.');
      }
      const semester = await AcademicSemesterModel.findById(referenceId(data.academicSemester)).select('publicationStatus academicProgram');
      if (!semester) throw relationError('Choose an existing academic semester.');
      const program = await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus');
      if (!program) throw relationError('The academic programme for this semester could not be found.');
      if (data.publicationStatus === 'published' && (semester.publicationStatus !== 'published' || program.publicationStatus !== 'published')) {
        throw relationError('Publish the academic programme and semester before publishing its subjects.');
      }
      const slug = String(data.slug ?? '').trim().toLowerCase();
      if (slug && SubjectModel?.findOne) {
        const duplicate = await SubjectModel.findOne({ academicSemester: referenceId(data.academicSemester), slug }).select('_id').lean();
        if (duplicate && String(duplicate._id) !== String(data._id ?? '')) throw relationError('A subject with this slug already exists in the selected semester.');
      }
      return;
    }
    if (data.publicationStatus === 'published' && (data.programSlug || data.semesterNumber !== null && data.semesterNumber !== undefined) && !isCurrentlyAvailableAcademicSemester(data.programSlug, data.semesterNumber)) {
      throw relationError('Only B.Sc. Nursing 1st Semester is currently available for publication.');
    }
    const programSlug = String(data.programSlug ?? '').trim().toLowerCase();
    const semesterNumber = Number(data.semesterNumber);
    const slug = String(data.slug ?? '').trim().toLowerCase();
    if (programSlug && Number.isSafeInteger(semesterNumber) && slug && SubjectModel?.findOne) {
      const duplicate = await SubjectModel.findOne({ programSlug, semesterNumber, slug }).select('_id').lean();
      if (duplicate && String(duplicate._id) !== String(data._id ?? '')) {
        throw relationError('A subject with this slug is already configured for this programme semester.');
      }
    }
    if (!data.exam) return;
    const exam = await ExamModel.findById(referenceId(data.exam)).select('publicationStatus');
    if (!exam) throw relationError('Choose an existing examination for this subject.');
    if (data.publicationStatus === 'published' && exam.publicationStatus !== 'published') throw relationError('Publish the examination before publishing its subjects.');
  };
  const subjectAdmin = adminHandlers(SubjectModel, 'subject', validateSubject);
  const validateChapter = async (data) => {
    if (!data.subject) throw relationError('Choose a subject for this chapter.');
    const subject = await SubjectModel.findById(referenceId(data.subject)).select('exam academicSemester publicationStatus');
    if (!subject) throw relationError('Choose an existing subject for this chapter.');
    if (subject.academicSemester) {
      if (data.exam) throw relationError('Academic chapters inherit their semester from the subject and must not reference an examination.');
      const semester = await AcademicSemesterModel.findById(referenceId(subject.academicSemester)).select('publicationStatus academicProgram');
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!semester || !program) throw relationError('The academic programme or semester for this subject could not be found.');
      if (data.publicationStatus === 'published' && (subject.publicationStatus !== 'published' || semester.publicationStatus !== 'published' || program.publicationStatus !== 'published')) throw relationError('Publish the programme, semester and subject before publishing this chapter.');
      return;
    }
    const examId = referenceId(data.exam ?? subject.exam);
    const exam = examId ? await ExamModel.findById(examId).select('publicationStatus') : null;
    if (!exam || String(referenceId(subject.exam)) !== String(examId)) throw relationError('Choose a subject that belongs to the selected examination.');
    data.exam = examId;
    if (data.publicationStatus === 'published' && (exam.publicationStatus !== 'published' || subject.publicationStatus !== 'published')) throw relationError('Publish the examination and subject before publishing this chapter.');
  };
  const chapterAdmin = adminHandlers(ChapterModel, 'chapter', validateChapter);
  const validateTopic = async (data) => {
    if (!data.subject) throw relationError('Choose a subject for this topic.');
    const subject = await SubjectModel.findById(referenceId(data.subject)).select('exam academicSemester publicationStatus');
    if (!subject) throw relationError('Choose an existing subject for this topic.');
    let exam = null;
    if (subject.academicSemester) {
      if (data.exam) throw relationError('Academic topics inherit their semester from the subject and must not reference an examination.');
      const semester = await AcademicSemesterModel.findById(referenceId(subject.academicSemester)).select('publicationStatus academicProgram');
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!semester || !program) throw relationError('The academic programme or semester for this subject could not be found.');
      if (data.publicationStatus === 'published' && (subject.publicationStatus !== 'published' || semester.publicationStatus !== 'published' || program.publicationStatus !== 'published')) throw relationError('Publish the programme, semester and subject before publishing its topics.');
    } else {
      const examId = referenceId(data.exam ?? subject.exam);
      exam = examId ? await ExamModel.findById(examId).select('publicationStatus') : null;
      if (!exam || String(referenceId(subject.exam)) !== String(examId)) throw relationError('Choose a subject that belongs to the selected examination.');
      data.exam = examId;
      if (data.publicationStatus === 'published' && (exam.publicationStatus !== 'published' || subject.publicationStatus !== 'published')) throw relationError('Publish the examination and subject before publishing its topics.');
    }
    if (data.chapter) {
      const chapter = await ChapterModel.findById(referenceId(data.chapter)).select('exam subject publicationStatus');
      if (!chapter || String(referenceId(chapter.subject)) !== String(referenceId(data.subject)) || (exam && String(referenceId(chapter.exam)) !== String(referenceId(data.exam))) || (!exam && chapter.exam)) throw relationError('Choose a chapter that belongs to the selected subject and its parent catalogue.');
      if (data.publicationStatus === 'published' && chapter.publicationStatus !== 'published') throw relationError('Publish the chapter before publishing its topics.');
    }
  };
  const topicAdmin = adminHandlers(TopicModel, 'topic', validateTopic);
  const validateProductPublication = async (data) => {
    const examId = data.exam?._id ?? data.exam;
    const subjectId = data.subject?._id ?? data.subject;
    const isCourseProduct = ['video-course', 'crash-course'].includes(data.resourceType);
    if (data.academicSemester) {
      if (data.exam) throw relationError('Choose either an academic semester or a target examination for this resource.');
      const semesterId = referenceId(data.academicSemester);
      if (!validObjectId(semesterId)) throw relationError('Choose an existing academic semester.');
      const semester = await AcademicSemesterModel.findById(semesterId).select('publicationStatus academicProgram');
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!semester || !program) throw relationError('The selected academic programme or semester was not found.');
      if (subjectId && !validObjectId(subjectId)) throw relationError('Select a subject record from the subject list.');
      const subject = subjectId ? await SubjectModel.findById(subjectId).select('academicSemester exam publicationStatus') : null;
      if (subjectId && (!subject || !subject.academicSemester || String(referenceId(subject.academicSemester)) !== String(semesterId) || subject.exam)) {
        throw relationError('The selected subject does not belong to this academic semester.');
      }
      if (!subject && !isCourseProduct) throw relationError('Choose a subject for this academic resource.');
      if (data.publicationStatus === 'published'
        && (semester.publicationStatus !== 'published' || program.publicationStatus !== 'published' || (subject && subject.publicationStatus !== 'published'))) {
        throw relationError('Publish the academic programme, semester and matching subject before publishing this resource.');
      }
      if (data.chapter) {
        const chapter = await ChapterModel.findById(referenceId(data.chapter)).select('exam subject publicationStatus');
        if (!chapter || chapter.exam || String(referenceId(chapter.subject)) !== String(subjectId)) throw relationError('Choose a chapter under the selected academic subject.');
        if (data.publicationStatus === 'published' && chapter.publicationStatus !== 'published') throw relationError('Publish the selected chapter before publishing this resource.');
      }
      const topicIds = [data.topic?._id ?? data.topic, ...(data.topics ?? []).map((topic) => topic?._id ?? topic)].filter(Boolean);
      if (topicIds.length) {
        const topicFilter = { _id: { $in: topicIds }, subject: subjectId, exam: null };
        if (data.publicationStatus === 'published') topicFilter.publicationStatus = 'published';
        if (await TopicModel.countDocuments(topicFilter) !== new Set(topicIds.map(String)).size) throw relationError('Every selected topic must belong to the academic subject and be published with this resource.');
      }
      if (data.publicationStatus === 'published' && isCourseProduct) {
        const productId = data._id ? referenceId(data._id) : null;
        const configuredCourse = productId && CourseModel?.findOne
          ? await CourseModel.findOne({ product: productId, academicSemester: semesterId, courseType: data.resourceType, publicationStatus: 'published' }).select('_id')
          : null;
        if (!configuredCourse) throw relationError('Publish the configured academic course before publishing its catalogue product.');
      }
      if (data.publicationStatus === 'published' && data.resourceType === 'bundle') {
        const bundleIds = (data.bundleItems ?? []).map((item) => String(item?._id ?? item)).filter(Boolean);
        if (!bundleIds.length || (data._id && bundleIds.includes(String(data._id)))) throw relationError('Choose at least one different resource for this bundle.');
        if (await ProductModel.countDocuments({ _id: { $in: bundleIds }, publicationStatus: 'published' }) !== new Set(bundleIds).size) throw relationError('Every bundle item must be published before publishing this bundle.');
      }
      return;
    }
    if (!mongoose.isValidObjectId(examId)) throw relationError('Select an existing target examination from the examination list.');
    if (subjectId && !mongoose.isValidObjectId(subjectId)) throw relationError('Select a subject record from the subject list; subject names and slugs are not valid references.');
    const examQuery = ExamModel.findById(examId);
    const subjectQuery = subjectId ? SubjectModel.findById(subjectId) : null;
    const [exam, subject] = await Promise.all([
      examQuery?.select ? examQuery.select('publicationStatus region') : examQuery,
      subjectQuery?.select ? subjectQuery.select('exam publicationStatus programSlug semesterNumber') : subjectQuery,
    ]);
    if (!exam) throw relationError('The selected target examination was not found. Refresh the examination list and select an existing record.');
    if (subjectId && !subject) throw relationError('The selected subject was not found. Refresh the subject list and select an existing record.');
    if (!subject && !isCourseProduct) throw relationError('Choose an existing subject for this resource. Multi-subject courses can use their configured course subjects.');
    if (subject) {
      const subjectExamId = String(subject.exam?._id ?? subject.exam);
      if (subjectExamId !== String(examId)) throw relationError('The selected subject does not belong to the selected examination.');
      if (data.publicationStatus === 'published' && (subject.programSlug || subject.semesterNumber !== null && subject.semesterNumber !== undefined) && !isCurrentlyAvailableAcademicSemester(subject.programSlug, subject.semesterNumber)) {
        throw relationError('Study materials for this programme semester are not available for publication yet.');
      }
    }
    // Draft resources may be mapped to draft exams and subjects. Parent publication
    // is required only when the resource itself is being published.
    if (data.publicationStatus === 'published' && (exam.publicationStatus !== 'published' || (subject && subject.publicationStatus !== 'published'))) {
      throw relationError('Publish the target examination and matching subject before publishing this resource.');
    }
    if (data.publicationStatus === 'published' && isCourseProduct) {
      const productId = data._id ? referenceId(data._id) : null;
      const configuredCourse = productId && CourseModel?.findOne
        ? await CourseModel.findOne({ product: productId, exam: referenceId(examId), courseType: data.resourceType, publicationStatus: 'published' }).select('_id')
        : null;
      if (!configuredCourse) throw relationError('Publish the configured course details and subjects before publishing its catalogue resource.');
    }
    if (data.chapter) {
      const chapter = await ChapterModel.findById(data.chapter?._id ?? data.chapter).select('exam subject publicationStatus');
      if (!chapter || String(referenceId(chapter.exam)) !== String(examId) || String(referenceId(chapter.subject)) !== String(subjectId)) throw relationError('Choose a chapter that belongs to the selected examination and subject.');
      if (data.publicationStatus === 'published' && chapter.publicationStatus !== 'published') throw relationError('Publish the selected chapter before publishing this resource.');
    }
    const topicIds = [data.topic?._id ?? data.topic, ...(data.topics ?? []).map((topic) => topic?._id ?? topic)].filter(Boolean);
    if (topicIds.length) {
      const topicFilter = { _id: { $in: topicIds }, exam: examId, subject: subjectId };
      if (data.publicationStatus === 'published') topicFilter.publicationStatus = 'published';
      const mappedCount = await TopicModel.countDocuments(topicFilter);
      if (mappedCount !== new Set(topicIds.map(String)).size) {
        throw relationError(data.publicationStatus === 'published'
          ? 'Every selected topic must be published under the selected exam and subject.'
          : 'Every selected topic must belong to the selected exam and subject.');
      }
    }
    if (data.publicationStatus === 'published' && data.resourceType === 'bundle') {
      const bundleIds = (data.bundleItems ?? []).map((item) => String(item?._id ?? item)).filter(Boolean);
      if (!bundleIds.length || (data._id && bundleIds.includes(String(data._id)))) {
        const error = new Error('Choose at least one different resource for this preparation bundle.');
        error.status = 400;
        throw error;
      }
      const publishedBundleItems = await ProductModel.countDocuments({ _id: { $in: bundleIds }, publicationStatus: 'published' });
      if (publishedBundleItems !== new Set(bundleIds).size) {
        const error = new Error('Every bundle item must be a published resource.');
        error.status = 400;
        throw error;
      }
    }
  };
  const productAdmin = adminHandlers(ProductModel, 'product', validateProductPublication);
  const validateQuestionBank = async (data) => {
    if (data.product === '') data.product = null;
    if (!data.subject) throw relationError('Choose a subject for this question bank.');
    const subjectId = referenceId(data.subject);
    const subject = await SubjectModel.findById(subjectId).select('exam academicSemester publicationStatus');
    if (!subject) throw relationError('Choose an existing subject for this question bank.');
    if (subject.academicSemester) {
      if (data.exam) throw relationError('Academic question banks inherit their semester from the subject and must not reference an examination.');
      const semester = await AcademicSemesterModel.findById(referenceId(subject.academicSemester)).select('publicationStatus academicProgram');
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!semester || !program) throw relationError('The academic programme or semester for this subject could not be found.');
      if (data.publicationStatus === 'published' && (subject.publicationStatus !== 'published' || semester.publicationStatus !== 'published' || program.publicationStatus !== 'published')) throw relationError('Publish the programme, semester and subject before publishing this question bank.');
      if (data.product) {
        const product = await ProductModel.findById(referenceId(data.product)).select('academicSemester publicationStatus');
        if (!product || String(referenceId(product.academicSemester)) !== String(referenceId(subject.academicSemester))) throw relationError('Choose an access product from this academic semester.');
        if (data.publicationStatus === 'published' && product.publicationStatus !== 'published') throw relationError('Publish the access product before publishing this question bank.');
      }
      const topicIds = [...new Set((data.questions ?? []).map((question) => question.topic?._id ?? question.topic).filter(Boolean).map(String))];
      if (topicIds.length) {
        const topicFilter = { _id: { $in: topicIds }, subject: subjectId, exam: null };
        if (data.publicationStatus === 'published') topicFilter.publicationStatus = 'published';
        if (await TopicModel.countDocuments(topicFilter) !== topicIds.length) throw relationError('Every question topic must belong to the academic subject and be published with this question bank.');
      }
      return;
    }
    if (!data.exam) throw relationError('Choose an examination for this entrance-preparation question bank.');
    const [exam, examSubject] = await Promise.all([
      ExamModel.findById(referenceId(data.exam)).select('publicationStatus'),
      SubjectModel.findById(referenceId(data.subject)).select('exam publicationStatus'),
    ]);
    if (!exam || !examSubject || String(referenceId(examSubject.exam)) !== String(referenceId(data.exam))) throw relationError('Choose a subject that belongs to the selected examination.');
    if (data.publicationStatus === 'published' && (exam.publicationStatus !== 'published' || examSubject.publicationStatus !== 'published')) throw relationError('Publish the examination and subject before publishing this question bank.');
    if (data.product) {
      const product = await ProductModel.findById(referenceId(data.product)).select('exam publicationStatus');
      if (!product || String(referenceId(product.exam)) !== String(referenceId(data.exam))) throw relationError('Choose an access product for this question bank from the same examination.');
      if (data.publicationStatus === 'published' && product.publicationStatus !== 'published') throw relationError('Publish the access product before publishing this question bank.');
    }
    const topicIds = [...new Set((data.questions ?? []).map((question) => question.topic?._id ?? question.topic).filter(Boolean).map(String))];
    if (topicIds.length) {
      const topicFilter = { _id: { $in: topicIds }, exam: referenceId(data.exam), subject: referenceId(data.subject) };
      if (data.publicationStatus === 'published') topicFilter.publicationStatus = 'published';
      if (await TopicModel.countDocuments(topicFilter) !== topicIds.length) throw relationError('Every question topic must belong to the examination and subject and be published with this question bank.');
    }
  };
  const questionBankAdmin = adminHandlers(QuestionBankModel, 'questionBank', validateQuestionBank);
  const validateCourse = async (data) => {
    if (data.academicSemester) {
      if (data.exam) throw relationError('Choose either an academic semester or a target examination for this course.');
      const semesterId = referenceId(data.academicSemester);
      const [product, semester] = await Promise.all([
        data.product ? ProductModel.findById(referenceId(data.product)).select('resourceType academicSemester publicationStatus slug') : null,
        AcademicSemesterModel.findById(semesterId).select('publicationStatus academicProgram'),
      ]);
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!product || !semester || !program) throw relationError('Choose an existing catalogue product, academic programme and semester for this course.');
      if (product.resourceType !== data.courseType || String(referenceId(product.academicSemester)) !== String(semesterId)) throw relationError('The selected course product must match its course type and academic semester.');
      if (data.publicationStatus === 'published' && (semester.publicationStatus !== 'published' || program.publicationStatus !== 'published')) throw relationError('Publish the academic programme and semester before publishing course metadata.');
      const subjectIds = [...new Set((data.subjects ?? []).map(referenceId).filter(Boolean).map(String))];
      if (subjectIds.length !== (data.subjects ?? []).length) throw relationError('A course cannot include the same subject more than once.');
      if (!subjectIds.length) throw relationError('Choose at least one subject for an academic course.');
      const subjectFilter = { _id: { $in: subjectIds }, academicSemester: semesterId, exam: null };
      const mappedSubjects = await SubjectModel.find(subjectFilter).select('_id publicationStatus').lean();
      if (mappedSubjects.length !== subjectIds.length) throw relationError('Every course subject must belong to the selected academic semester.');
      if (data.publicationStatus === 'published' && mappedSubjects.some((subject) => subject.publicationStatus !== 'published')) {
        throw relationError('Publish every mapped subject before publishing the course.');
      }
      const moduleSubjectIds = [...new Set((data.modules ?? []).map((module) => referenceId(module.subject)).filter(Boolean).map(String))];
      if (moduleSubjectIds.some((subjectId) => !subjectIds.includes(subjectId))) throw relationError('Each module subject must also be selected in the course subjects.');
      for (const module of data.modules ?? []) {
        if (module.chapter) {
          const chapter = await ChapterModel.findById(referenceId(module.chapter)).select('exam subject publicationStatus');
          if (!chapter || chapter.exam || String(referenceId(chapter.subject)) !== String(referenceId(module.subject))) throw relationError('Each course chapter must belong to its selected academic module subject.');
          if (data.publicationStatus === 'published' && chapter.publicationStatus !== 'published') throw relationError('Publish each course chapter before publishing the course.');
        }
        for (const lesson of module.lessons ?? []) {
          if (lesson.topic) {
            const topic = await TopicModel.findById(referenceId(lesson.topic)).select('exam subject chapter publicationStatus');
            if (!topic || topic.exam || String(referenceId(topic.subject)) !== String(referenceId(module.subject))) throw relationError('A lesson topic must belong to its selected academic module subject.');
            if (module.chapter && String(referenceId(topic.chapter)) !== String(referenceId(module.chapter))) throw relationError('A lesson topic must belong to its selected academic module chapter.');
            if (data.publicationStatus === 'published' && lesson.publicationStatus === 'published' && topic.publicationStatus !== 'published') throw relationError('Publish a lesson topic before publishing its mapped lesson.');
          }
        }
      }
      const lessonMaterials = [];
      for (const module of data.modules ?? []) for (const lesson of module.lessons ?? []) {
        for (const value of lesson.studyMaterials ?? []) lessonMaterials.push({ materialId: String(referenceId(value)), lessonStatus: lesson.publicationStatus });
      }
      if (lessonMaterials.length) {
        if (!validObjectId(data._id)) throw relationError('Save the course before linking study materials to its lessons.');
        const materialIds = [...new Set(lessonMaterials.map(({ materialId }) => materialId))];
        if (materialIds.length !== lessonMaterials.length) throw relationError('A course lesson cannot link the same study material more than once.');
        const materials = await ProductModel.find({ _id: { $in: materialIds }, course: referenceId(data._id), academicSemester: semesterId, resourceType: { $in: ['notes', 'practice-paper', 'previous-year-paper'] } }).select('_id publicationStatus').lean();
        const byId = new Map(materials.map((material) => [String(material._id), material]));
        if (byId.size !== materialIds.length) throw relationError('Every lesson resource must be linked to this course and academic semester.');
        if (data.publicationStatus === 'published' && lessonMaterials.some(({ materialId, lessonStatus }) => lessonStatus === 'published' && byId.get(materialId)?.publicationStatus !== 'published')) throw relationError('Publish each linked study material before publishing its course lesson.');
      }
      return;
    }
    if (!data.product || !data.exam) return;
    const [product, exam] = await Promise.all([
      ProductModel.findById(referenceId(data.product)).select('resourceType exam publicationStatus slug'),
      ExamModel.findById(referenceId(data.exam)).select('publicationStatus'),
    ]);
    if (!product || !exam) throw relationError('Choose an existing catalogue product and examination for this course.');
    if (product.resourceType !== data.courseType || String(referenceId(product.exam)) !== String(referenceId(data.exam))) throw relationError('The selected course product must match its course type and examination.');
    if (data.publicationStatus === 'published' && exam.publicationStatus !== 'published') throw relationError('Publish the examination before publishing course metadata.');
    const subjectIds = [...new Set((data.subjects ?? []).map(referenceId).filter(Boolean).map(String))];
    if (subjectIds.length !== (data.subjects ?? []).length) throw relationError('A course cannot include the same subject more than once.');
    if (subjectIds.length) {
      const mappedSubjects = await SubjectModel.countDocuments({ _id: { $in: subjectIds }, exam: referenceId(data.exam) });
      if (mappedSubjects !== subjectIds.length) throw relationError('Every course subject must belong to the selected examination.');
      if (data.publicationStatus === 'published') {
        const publishedSubjects = await SubjectModel.countDocuments({ _id: { $in: subjectIds }, exam: referenceId(data.exam), publicationStatus: 'published' });
        if (publishedSubjects !== subjectIds.length) throw relationError('Publish every course subject under the selected examination before publishing the course.');
        const mappedSubjects = await SubjectModel.find({ _id: { $in: subjectIds }, exam: referenceId(data.exam), publicationStatus: 'published' }).select('_id programSlug semesterNumber').lean();
        if (mappedSubjects.some((subject) => (subject.programSlug || subject.semesterNumber !== null && subject.semesterNumber !== undefined) && !isCurrentlyAvailableAcademicSemester(subject.programSlug, subject.semesterNumber))) {
          throw relationError('Courses for this programme semester are not available for publication yet.');
        }
      }
    }
    if (product.slug === 'bsc-nursing-entrance-preparation') {
      const flagshipSubjects = await SubjectModel.find({ exam: referenceId(data.exam), slug: { $in: ['physics', 'chemistry', 'biology'] } }).select('_id slug').lean();
      const expected = new Set(flagshipSubjects.map((subject) => String(subject._id)));
      const actual = new Set(subjectIds);
      if (flagshipSubjects.length !== 3 || actual.size !== 3 || [...expected].some((id) => !actual.has(id))) {
        throw relationError('The B.Sc. Nursing Entrance Preparation course must include exactly Physics, Chemistry, and Biology.');
      }
    }
    const moduleSubjectIds = [...new Set((data.modules ?? []).map((module) => module.subject?._id ?? module.subject).filter(Boolean).map(String))];
    if (moduleSubjectIds.some((subjectId) => !subjectIds.includes(subjectId))) throw relationError('Each module subject must also be selected in the course subjects.');
    const moduleChapters = (data.modules ?? []).filter((module) => module.chapter).map((module) => ({
      chapterId: referenceId(module.chapter),
      subjectId: referenceId(module.subject),
    }));
    if (moduleChapters.some(({ subjectId }) => !subjectId || !subjectIds.includes(String(subjectId)))) {
      throw relationError('A course module with a chapter must also map to one of the selected course subjects.');
    }
    if (moduleChapters.length) {
      const chapterIds = [...new Set(moduleChapters.map(({ chapterId }) => String(chapterId)))];
      const chapterFilter = { _id: { $in: chapterIds }, exam: referenceId(data.exam), subject: { $in: moduleSubjectIds } };
      if (data.publicationStatus === 'published') chapterFilter.publicationStatus = 'published';
      const matchedChapters = await ChapterModel.find(chapterFilter).select('_id exam subject publicationStatus').lean();
      const chaptersById = new Map(matchedChapters.map((chapter) => [String(chapter._id), chapter]));
      if (moduleChapters.some(({ chapterId, subjectId }) => String(chaptersById.get(String(chapterId))?.subject) !== String(subjectId))) {
        throw relationError(data.publicationStatus === 'published'
          ? 'Publish each course chapter and map it to the selected module subject before publishing the course.'
          : 'Each course chapter must belong to the selected examination and its module subject.');
      }
    }
    if (data.publicationStatus === 'published' && moduleSubjectIds.length) {
      const publishedSubjects = await SubjectModel.countDocuments({ _id: { $in: moduleSubjectIds }, exam: referenceId(data.exam), publicationStatus: 'published' });
      if (publishedSubjects !== moduleSubjectIds.length) throw relationError('Publish every module subject under the selected examination before publishing the course.');
    }
    const topicMappings = [];
    for (const module of data.modules ?? []) {
      const moduleSubjectId = referenceId(module.subject);
      const moduleChapterId = referenceId(module.chapter);
      for (const lesson of module.lessons ?? []) {
        if (!lesson.topic) continue;
        const topicId = referenceId(lesson.topic);
        if (!validObjectId(topicId)) throw relationError('Choose a valid topic for each mapped lesson.');
        if (!moduleSubjectId || !subjectIds.includes(String(moduleSubjectId))) {
          throw relationError('A lesson topic must be mapped through a subject configured for this course.');
        }
        if (!moduleChapterId) throw relationError('A lesson with a topic must belong to a course module with a chapter.');
        topicMappings.push({ topicId: String(topicId), subjectId: String(moduleSubjectId), chapterId: String(moduleChapterId), lessonStatus: lesson.publicationStatus });
      }
    }
    if (topicMappings.length) {
      const topicIds = [...new Set(topicMappings.map((mapping) => mapping.topicId))];
      const topics = await TopicModel.find({ _id: { $in: topicIds } }).select('_id exam subject chapter publicationStatus').lean();
      const topicsById = new Map(topics.map((topic) => [String(topic._id), topic]));
      if (topicsById.size !== topicIds.length) throw relationError('Every mapped lesson topic must reference an existing topic.');
      for (const mapping of topicMappings) {
        const topic = topicsById.get(mapping.topicId);
        if (String(referenceId(topic.exam)) !== String(referenceId(data.exam))) {
          throw relationError('A lesson topic must belong to the course examination.');
        }
        if (String(referenceId(topic.subject)) !== mapping.subjectId) {
          throw relationError('A lesson topic must belong to the module subject.');
        }
        if (!topic.chapter || String(referenceId(topic.chapter)) !== mapping.chapterId) {
          throw relationError('A lesson topic must belong to the module chapter.');
        }
        if (data.publicationStatus === 'published' && mapping.lessonStatus === 'published' && topic.publicationStatus !== 'published') {
          throw relationError('Publish a lesson topic before publishing its mapped lesson.');
        }
      }
    }

    const lessonMaterials = [];
    for (const module of data.modules ?? []) {
      for (const lesson of module.lessons ?? []) {
        const seen = new Set();
        for (const value of lesson.studyMaterials ?? []) {
          const materialId = referenceId(value);
          if (!validObjectId(materialId)) throw relationError('Choose a valid study material for each lesson resource link.');
          if (seen.has(String(materialId))) throw relationError('A lesson cannot link the same study material more than once.');
          seen.add(String(materialId));
          lessonMaterials.push({ materialId: String(materialId), lessonStatus: lesson.publicationStatus });
        }
      }
    }
    if (lessonMaterials.length) {
      if (!validObjectId(data._id)) throw relationError('Save the course before linking study materials to its lessons.');
      const materialIds = [...new Set(lessonMaterials.map(({ materialId }) => materialId))];
      const materials = await ProductModel.find({
        _id: { $in: materialIds },
        course: referenceId(data._id),
        exam: referenceId(data.exam),
        resourceType: { $in: ['notes', 'practice-paper', 'previous-year-paper'] },
      }).select('_id publicationStatus').lean();
      const materialById = new Map(materials.map((material) => [String(material._id), material]));
      if (materialById.size !== materialIds.length) throw relationError('Every lesson resource must be a notes or practice PDF linked to this exact course and examination.');
      if (data.publicationStatus === 'published'
        && lessonMaterials.some(({ materialId, lessonStatus }) => lessonStatus === 'published' && materialById.get(materialId)?.publicationStatus !== 'published')) {
        throw relationError('Publish each linked study material before publishing its course lesson.');
      }
    }
  };
  const courseAdmin = adminHandlers(CourseModel, 'course', validateCourse);
  const validateMockTest = async (data) => {
    if (data.academicSemester) {
      if (data.exam) throw relationError('Choose either an academic semester or a target examination for this mock test.');
      const semesterId = referenceId(data.academicSemester);
      const [product, semester] = await Promise.all([
        data.product ? ProductModel.findById(referenceId(data.product)).select('resourceType academicSemester exam publicationStatus') : null,
        AcademicSemesterModel.findById(semesterId).select('publicationStatus academicProgram'),
      ]);
      const program = semester ? await AcademicProgramModel.findById(referenceId(semester.academicProgram)).select('publicationStatus') : null;
      if (!product || !semester || !program || product.resourceType !== 'mock-test' || product.exam || String(referenceId(product.academicSemester)) !== String(semesterId)) throw relationError('Choose a mock-test product from the selected academic semester.');
      const bankIds = [...new Set((data.questionBanks ?? []).map(referenceId).filter(Boolean).map(String))];
      if (bankIds.length !== (data.questionBanks ?? []).length) throw relationError('A mock test cannot include the same question bank more than once.');
      const banks = bankIds.length ? await QuestionBankModel.find({ _id: { $in: bankIds } }).select('subject exam publicationStatus').lean() : [];
      if (banks.length !== bankIds.length) throw relationError('Every question bank must exist.');
      const subjects = banks.length ? await SubjectModel.find({ _id: { $in: banks.map((bank) => bank.subject) } }).select('academicSemester exam publicationStatus').lean() : [];
      if (subjects.length !== banks.length || banks.some((bank) => bank.exam) || subjects.some((subject) => String(referenceId(subject.academicSemester)) !== String(semesterId) || subject.exam)) throw relationError('Every question bank must belong to the selected academic semester.');
      if (data.publicationStatus === 'published' && (semester.publicationStatus !== 'published' || program.publicationStatus !== 'published' || product.publicationStatus !== 'published' || banks.some((bank) => bank.publicationStatus !== 'published') || subjects.some((subject) => subject.publicationStatus !== 'published'))) throw relationError('Publish the programme, semester, product, subjects and question banks before publishing the mock test.');
      return;
    }
    if (!data.product || !data.exam) return;
    const [product, exam] = await Promise.all([
      ProductModel.findById(referenceId(data.product)).select('resourceType exam publicationStatus'),
      ExamModel.findById(referenceId(data.exam)).select('publicationStatus'),
    ]);
    if (!product || !exam) throw relationError('Choose an existing mock-test product and examination.');
    if (product.resourceType !== 'mock-test' || String(referenceId(product.exam)) !== String(referenceId(data.exam))) throw relationError('The selected catalogue product must be a mock test for the selected examination.');
    const bankIds = [...new Set((data.questionBanks ?? []).map(referenceId).filter(Boolean).map(String))];
    if (bankIds.length) {
      const filter = { _id: { $in: bankIds }, exam: referenceId(data.exam) };
      if (data.publicationStatus === 'published') filter.publicationStatus = 'published';
      if (await QuestionBankModel.countDocuments(filter) !== bankIds.length) throw relationError('Every mock-test question bank must be mapped to this examination and published before publishing the test.');
    }
    if (data.publicationStatus === 'published' && (product.publicationStatus !== 'published' || exam.publicationStatus !== 'published')) throw relationError('Publish the mock-test product and examination before publishing the test.');
  };
  const mockTestAdmin = adminHandlers(MockTestModel, 'mockTest', validateMockTest);

  const deleteConfiguredRecord = (Model, dependencies) => async (request, response, next) => {
    if (!validObjectId(request.params.id)) return badRequest(response, 'Enter a valid catalogue item ID.');
    try {
      const record = await Model.findById(request.params.id);
      if (!record) return response.status(404).json({ message: 'The catalogue item was not found.' });
      const references = await Promise.all(dependencies.map(async ({ Model: ReferenceModel, filter, label }) => {
        const count = await ReferenceModel.countDocuments(filter(request.params.id));
        return count ? `${count} ${label}${count === 1 ? '' : 's'}` : null;
      }));
      const inUse = references.filter(Boolean);
      if (inUse.length) {
        const recordLabel = ({ Subject: 'subject', Chapter: 'chapter', Topic: 'topic', StudyMaterial: 'study material' })[Model.modelName] ?? 'catalogue record';
        return response.status(409).json({
          message: `This ${recordLabel} is still used by ${inUse.join(', ')}. Remove or remap those records before deleting it.`,
        });
      }
      await Model.deleteOne({ _id: request.params.id });
      return response.status(200).json({ message: 'The catalogue item was deleted.' });
    } catch (error) {
      return next(error);
    }
  };

  const deleteSubject = deleteConfiguredRecord(SubjectModel, [
    { Model: ChapterModel, filter: (id) => ({ subject: id }), label: 'chapter' },
    { Model: TopicModel, filter: (id) => ({ subject: id }), label: 'topic' },
    { Model: ProductModel, filter: (id) => ({ subject: id }), label: 'study resource' },
    { Model: QuestionBankModel, filter: (id) => ({ subject: id }), label: 'question bank' },
    { Model: CourseModel, filter: (id) => ({ $or: [{ subjects: id }, { 'modules.subject': id }] }), label: 'course reference' },
  ]);
  const topicDependencies = [
    { Model: ProductModel, filter: (id) => ({ $or: [{ topic: id }, { topics: id }] }), label: 'study resource' },
    { Model: QuestionBankModel, filter: (id) => ({ 'questions.topic': id }), label: 'question bank' },
    { Model: CourseModel, filter: (id) => ({ 'modules.lessons.topic': id }), label: 'course lesson' },
  ];
  if (TestAttemptModel) topicDependencies.push({ Model: TestAttemptModel, filter: (id) => ({ 'questions.topic': id }), label: 'saved practice attempt' });
  const deleteTopic = deleteConfiguredRecord(TopicModel, topicDependencies);
  const deleteChapter = deleteConfiguredRecord(ChapterModel, [
    { Model: TopicModel, filter: (id) => ({ chapter: id }), label: 'topic' },
    { Model: ProductModel, filter: (id) => ({ chapter: id }), label: 'study resource' },
    { Model: CourseModel, filter: (id) => ({ 'modules.chapter': id }), label: 'course module' },
  ]);
  const deleteProduct = deleteConfiguredRecord(ProductModel, [
    ...(OrderModel ? [{ Model: OrderModel, filter: (id) => ({ 'items.product': id }), label: 'order history reference' }] : []),
    ...(PurchasedAccessModel ? [{ Model: PurchasedAccessModel, filter: (id) => ({ product: id }), label: 'student access record' }] : []),
    { Model: QuestionBankModel, filter: (id) => ({ product: id }), label: 'question bank' },
    { Model: MockTestModel, filter: (id) => ({ product: id }), label: 'mock test' },
    { Model: CourseModel, filter: (id) => ({ product: id }), label: 'course' },
    { Model: ProductModel, filter: (id) => ({ bundleItems: id }), label: 'bundle reference' },
  ]);

  return {
    listProducts: async (request, response, next) => {
      try {
        const page = parseInteger(request.query.page, 'page', { min: 1, max: 1000 }) ?? 1;
        const limit = parseInteger(request.query.limit, 'limit', { min: 1, max: 50 }) ?? 12;
        const minPrice = parseInteger(request.query.minPricePaise, 'minPricePaise') ?? null;
        const maxPrice = parseInteger(request.query.maxPricePaise, 'maxPricePaise') ?? null;
        if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) return badRequest(response, 'Minimum price cannot exceed maximum price.');
        const queryText = typeof request.query.q === 'string' ? request.query.q.trim() : '';
        if (queryText.length > 100) return badRequest(response, 'Search text must be 100 characters or fewer.');
        const filter = { publicationStatus: 'published' };
        if (request.query.examId && request.query.academicSemesterId) return badRequest(response, 'Choose either an examination or academic semester filter.');
        for (const [parameter, field] of [['examId', 'exam'], ['subjectId', 'subject'], ['excludeId', '_id']]) {
          const value = request.query[parameter];
          if (value === undefined || value === '') continue;
          if (!validObjectId(value)) return badRequest(response, `${parameter} must be a valid ID.`);
          if (parameter === 'excludeId') filter[field] = { $ne: value };
          else filter[field] = value;
        }
        if (request.query.academicSemesterId) {
          if (!validObjectId(request.query.academicSemesterId)) return badRequest(response, 'academicSemesterId must be a valid ID.');
          filter.academicSemester = request.query.academicSemesterId;
          filter.exam = null;
        }
        if (request.query.chapterId) {
          if (!validObjectId(request.query.chapterId)) return badRequest(response, 'chapterId must be a valid ID.');
          filter.chapter = request.query.chapterId;
        }
        if (request.query.topicId) {
          if (!validObjectId(request.query.topicId)) return badRequest(response, 'topicId must be a valid ID.');
          filter.$and = [{ $or: [{ topic: request.query.topicId }, { topics: request.query.topicId }] }];
        }
        if (request.query.resourceType) {
          if (!resourceTypes.includes(request.query.resourceType)) return badRequest(response, 'Choose a supported resource type.');
          filter.resourceType = request.query.resourceType;
        }
        if (request.query.category) {
          if (!materialCategories.includes(request.query.category)) return badRequest(response, 'Choose a supported study material category.');
          filter.category = request.query.category;
        }
        if (request.query.free !== undefined && !['true', 'false'].includes(request.query.free)) {
          return badRequest(response, 'free must be true or false when provided.');
        }
        if (queryText) {
          const escapedQuery = queryText.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
          const namePattern = new RegExp(escapedQuery, 'iu');
          const [matchingSubjects, matchingChapters, matchingTopics] = await Promise.all([
            SubjectModel.find({ name: namePattern, publicationStatus: 'published' }).select('_id').lean(),
            ChapterModel.find({ name: namePattern, publicationStatus: 'published' }).select('_id').lean(),
            TopicModel.find({ name: namePattern, publicationStatus: 'published' }).select('_id').lean(),
          ]);
          const matchingChapterIds = matchingChapters.map((chapter) => chapter._id);
          const matchingTopicIds = matchingTopics.map((topic) => topic._id);
          const searchClauses = [
            { $text: { $search: queryText } },
            { subject: { $in: matchingSubjects.map((subject) => subject._id) } },
            { chapter: { $in: matchingChapterIds } },
            { topic: { $in: matchingTopicIds } },
            { topics: { $in: matchingTopicIds } },
          ];
          if (filter.$and) filter.$and.push({ $or: searchClauses });
          else filter.$or = searchClauses;
        }
        if (request.query.free === 'true') filter.currentPricePaise = { $eq: 0 };
        else if (request.query.free === 'false') filter.currentPricePaise = { $gt: 0 };
        if (minPrice !== null || maxPrice !== null) {
          const priceFilter = typeof filter.currentPricePaise === 'object' ? filter.currentPricePaise : {};
          if (minPrice !== null) priceFilter.$gte = minPrice;
          if (maxPrice !== null) priceFilter.$lte = maxPrice;
          filter.currentPricePaise = priceFilter;
        }

        filter.$and = [...(filter.$and ?? []), ...await publishedHierarchyClauses({ ProductModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, ChapterModel, TopicModel, CourseModel })];

        const sortOptions = {
          newest: { createdAt: -1, _id: -1 },
          'price-asc': { currentPricePaise: 1, createdAt: -1 },
          'price-desc': { currentPricePaise: -1, createdAt: -1 },
        };
        const sortKey = request.query.sort ?? 'newest';
        if (!Object.hasOwn(sortOptions, sortKey)) return badRequest(response, 'Choose a supported sort order.');
        const skip = (page - 1) * limit;
        const [total, results] = await Promise.all([
          ProductModel.countDocuments(filter),
          populateProduct(ProductModel.find(filter)).sort(sortOptions[sortKey]).skip(skip).limit(limit).lean(),
        ]);
        return response.status(200).json({
          items: results.map(serializeProduct),
          pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        });
      } catch (error) {
        const validationMessage = safeValidationMessage(error);
        if (validationMessage) return badRequest(response, validationMessage);
        return next(error);
      }
    },

    getProduct: async (request, response, next) => {
      try {
        const { id } = request.params;
        const filter = validObjectId(id)
          ? { _id: id, publicationStatus: 'published' }
          : { slug: id, publicationStatus: 'published' };
        filter.$and = await publishedHierarchyClauses({ ProductModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, ChapterModel, TopicModel, CourseModel });
        const query = ProductModel.findOne(filter);
        const product = await populateProduct(query).lean();
        if (!product) return response.status(404).json({ message: 'The study resource was not found.' });
        return response.status(200).json({ product: serializeProduct(product) });
      } catch (error) {
        return next(error);
      }
    },

    listExams: async (_request, response, next) => {
      try {
        const exams = await ExamModel.find(publishedExamFilter()).sort({ isPrimary: -1, name: 1 }).lean();
        return response.status(200).json({ items: exams.map(serializePublicExam) });
      } catch (error) { return next(error); }
    },

    getExam: async (request, response, next) => {
      try {
        const examFilter = publishedExamFilter();
        if (validObjectId(request.params.id)) examFilter._id = request.params.id;
        else examFilter.slug = request.params.id;
        const exam = await ExamModel.findOne(examFilter).lean();
        if (!exam) return response.status(404).json({ message: 'The published examination was not found.' });
        const [subjects, chapters, topics] = await Promise.all([
          SubjectModel.find({ exam: exam._id, publicationStatus: 'published' }).sort({ sortOrder: 1, name: 1 }).lean(),
          ChapterModel.find({ exam: exam._id, publicationStatus: 'published' }).sort({ sortOrder: 1, name: 1 }).lean(),
          TopicModel.find({ exam: exam._id, publicationStatus: 'published' }).sort({ sortOrder: 1, name: 1 }).lean(),
        ]);
        const chapterMap = new Map(chapters.map((chapter) => [String(chapter._id), { ...chapter, topics: [] }]));
        const subjectMap = new Map(subjects.map((subject) => [String(subject._id), { ...subject, chapters: [], topics: [] }]));
        for (const chapter of chapterMap.values()) subjectMap.get(String(chapter.subject))?.chapters.push(chapter);
        for (const topic of topics) {
          const subject = subjectMap.get(String(topic.subject));
          if (!subject) continue;
          if (topic.chapter) chapterMap.get(String(topic.chapter))?.topics.push(topic);
          else subject.topics.push(topic);
        }
        return response.status(200).json({ exam: serializePublicExam(exam), subjects: [...subjectMap.values()] });
      } catch (error) { return next(error); }
    },

    listSubjects: async (request, response, next) => {
      try {
        const filter = { publicationStatus: 'published' };
        if (request.query.academicSemesterId) {
          if (!validObjectId(request.query.academicSemesterId)) return badRequest(response, 'academicSemesterId must be a valid ID.');
          const semester = await AcademicSemesterModel.findById(request.query.academicSemesterId).select('academicProgram publicationStatus').lean();
          const program = semester ? await AcademicProgramModel.findOne({ _id: semester.academicProgram, publicationStatus: 'published' }).select('_id').lean() : null;
          if (!semester || semester.publicationStatus !== 'published' || !program) return response.status(200).json({ items: [] });
          filter.academicSemester = semester._id;
          filter.exam = null;
        } else if (request.query.examId) {
          if (!validObjectId(request.query.examId)) return badRequest(response, 'examId must be a valid ID.');
          const exam = await ExamModel.findOne(publishedExamFilter({ _id: request.query.examId })).select('_id').lean();
          if (!exam) return response.status(200).json({ items: [] });
          filter.exam = exam._id;
        } else {
          const exams = await ExamModel.find(publishedExamFilter()).select('_id').lean();
          filter.exam = { $in: exams.map((exam) => exam._id) };
        }
        const subjects = await SubjectModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
        return response.status(200).json({ items: subjects });
      } catch (error) { return next(error); }
    },

    listTopics: async (request, response, next) => {
      try {
        if (!request.query.subjectId || !validObjectId(request.query.subjectId)) return badRequest(response, 'A valid subjectId is required.');
        const subject = await SubjectModel.findOne({ _id: request.query.subjectId, publicationStatus: 'published' }).select('exam academicSemester').lean();
        if (!subject) return response.status(200).json({ items: [] });
        if (subject.academicSemester) {
          const semester = await AcademicSemesterModel.findById(subject.academicSemester).select('publicationStatus academicProgram').lean();
          const program = semester ? await AcademicProgramModel.findOne({ _id: semester.academicProgram, publicationStatus: 'published' }).select('_id').lean() : null;
          if (!semester || semester.publicationStatus !== 'published' || !program) return response.status(200).json({ items: [] });
          const visibleChapters = await ChapterModel.find({ subject: request.query.subjectId, exam: null, publicationStatus: 'published' }).select('_id').lean();
          const visibleChapterIds = visibleChapters.map((chapter) => chapter._id);
          const filter = { subject: request.query.subjectId, exam: null, publicationStatus: 'published', $or: [{ chapter: null }, { chapter: { $in: visibleChapterIds } }] };
          if (request.query.chapterId) {
            if (!validObjectId(request.query.chapterId)) return badRequest(response, 'chapterId must be a valid ID.');
            if (!visibleChapterIds.some((id) => String(id) === String(request.query.chapterId))) return response.status(200).json({ items: [] });
            filter.chapter = request.query.chapterId;
            delete filter.$or;
          }
          const topics = await TopicModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
          return response.status(200).json({ items: topics });
        }
        const exam = await ExamModel.findOne(publishedExamFilter({ _id: subject.exam })).select('_id').lean();
        if (!exam) return response.status(200).json({ items: [] });
        const visibleChapters = await ChapterModel.find({ subject: request.query.subjectId, exam: exam._id, publicationStatus: 'published' }).select('_id').lean();
        const visibleChapterIds = visibleChapters.map((chapter) => chapter._id);
        const filter = {
          subject: request.query.subjectId,
          exam: exam._id,
          publicationStatus: 'published',
          $or: [{ chapter: null }, { chapter: { $in: visibleChapterIds } }],
        };
        if (request.query.chapterId) {
          if (!validObjectId(request.query.chapterId)) return badRequest(response, 'chapterId must be a valid ID.');
          if (!visibleChapterIds.some((chapterId) => String(chapterId) === String(request.query.chapterId))) return response.status(200).json({ items: [] });
          filter.chapter = request.query.chapterId;
          delete filter.$or;
        }
        const topics = await TopicModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
        return response.status(200).json({ items: topics });
      } catch (error) { return next(error); }
    },

    listChapters: async (request, response, next) => {
      try {
        if (!request.query.subjectId || !validObjectId(request.query.subjectId)) return badRequest(response, 'A valid subjectId is required.');
        const subject = await SubjectModel.findOne({ _id: request.query.subjectId, publicationStatus: 'published' }).select('exam academicSemester').lean();
        if (!subject) return response.status(200).json({ items: [] });
        if (subject.academicSemester) {
          const semester = await AcademicSemesterModel.findById(subject.academicSemester).select('publicationStatus academicProgram').lean();
          const program = semester ? await AcademicProgramModel.findOne({ _id: semester.academicProgram, publicationStatus: 'published' }).select('_id').lean() : null;
          if (!semester || semester.publicationStatus !== 'published' || !program) return response.status(200).json({ items: [] });
          const chapters = await ChapterModel.find({ subject: request.query.subjectId, exam: null, publicationStatus: 'published' }).sort({ sortOrder: 1, name: 1 }).lean();
          return response.status(200).json({ items: chapters });
        }
        const exam = await ExamModel.findOne(publishedExamFilter({ _id: subject.exam })).select('_id').lean();
        if (!exam) return response.status(200).json({ items: [] });
        const chapters = await ChapterModel.find({ subject: request.query.subjectId, exam: exam._id, publicationStatus: 'published' }).sort({ sortOrder: 1, name: 1 }).lean();
        return response.status(200).json({ items: chapters });
      } catch (error) { return next(error); }
    },

    admin: {
      createAcademicProgramme: academicProgramAdmin.create,
      updateAcademicProgramme: academicProgramAdmin.update,
      createAcademicSemester: academicSemesterAdmin.create,
      updateAcademicSemester: academicSemesterAdmin.update,
      createExam: examAdmin.create,
      updateExam: examAdmin.update,
      createSubject: subjectAdmin.create,
      updateSubject: subjectAdmin.update,
      deleteSubject,
      createChapter: chapterAdmin.create,
      updateChapter: chapterAdmin.update,
      deleteChapter,
      createTopic: topicAdmin.create,
      updateTopic: topicAdmin.update,
      deleteTopic,
      createProduct: productAdmin.create,
      updateProduct: productAdmin.update,
      setProductVerification,
      deleteProduct,
      createCourse: courseAdmin.create,
      updateCourse: courseAdmin.update,
      createQuestionBank: questionBankAdmin.create,
      updateQuestionBank: questionBankAdmin.update,
      createMockTest: mockTestAdmin.create,
      updateMockTest: mockTestAdmin.update,
    },
  };
}
