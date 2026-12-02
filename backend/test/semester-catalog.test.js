import test from 'node:test';
import assert from 'node:assert/strict';
import Subject from '../src/models/Subject.js';
import { createCourseController } from '../src/controllers/course.controller.js';
import { createPracticeController } from '../src/controllers/practice.controller.js';
import { isCurrentlyAvailableAcademicSemester } from '../src/controllers/catalog.controller.js';

const examId = '507f1f77bcf86cd799439401';
const unpublishedExamId = '507f1f77bcf86cd799439402';
const programId = '507f1f77bcf86cd799439400';
const semesterId = '507f1f77bcf86cd799439411';
const subjectId = '507f1f77bcf86cd799439403';
const otherSemesterSubjectId = '507f1f77bcf86cd799439404';
const courseId = '507f1f77bcf86cd799439405';

class Query {
  constructor(value) { this.value = value; this.max = Infinity; }
  select() { return this; }
  populate() { return this; }
  sort() { return this; }
  skip() { return this; }
  limit(value) { this.max = value; return this; }
  async lean() { return Array.isArray(this.value) ? this.value.slice(0, this.max) : this.value; }
}

function makeResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    set(name, value) { this.headers[name] = value; return this; },
    status(value) { this.statusCode = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

function fixtures() {
  const program = { _id: programId, name: 'B.Sc. Nursing', slug: 'bsc-nursing', description: 'Programme description from an administrator.', programType: 'Bachelor degree', publicationStatus: 'published' };
  const semester = { _id: semesterId, academicProgram: programId, semesterNumber: 1, name: '1st Semester', description: 'Semester description from an administrator.', publicationStatus: 'published' };
  const semesterSubject = {
    _id: subjectId,
    exam: null,
    academicSemester: semesterId,
    name: 'Configured Subject',
    slug: 'configured-subject',
    description: 'Administrator-provided subject description.',
    sortOrder: 0,
    publicationStatus: 'published',
  };
  const otherSemesterSubject = {
    _id: otherSemesterSubjectId,
    exam: null,
    academicSemester: '507f1f77bcf86cd799439412',
    name: 'Unfinished Semester Subject',
    publicationStatus: 'published',
  };
  const product = {
    _id: '507f1f77bcf86cd799439406',
    exam: null,
    academicSemester: semesterId,
    title: 'Configured course',
    description: 'Configured course description.',
    resourceType: 'video-course',
    publicationStatus: 'published',
    pricePaise: 25000,
    discountPaise: 0,
    currentPricePaise: 25000,
  };
  const validCourse = {
    _id: courseId,
    product,
    exam: null,
    academicSemester: { ...semester, academicProgram: program },
    subjects: [semesterSubject],
    courseType: 'video-course',
    publicationStatus: 'published',
    modules: [],
    outline: [],
  };
  const mixedSemesterCourse = {
    ...validCourse,
    _id: '507f1f77bcf86cd799439407',
    subjects: [semesterSubject, otherSemesterSubject],
  };
  const unavailableProductCourse = { ...validCourse, _id: '507f1f77bcf86cd799439408', product: null };
  const draftSubject = { ...semesterSubject, _id: '507f1f77bcf86cd799439409', publicationStatus: 'draft' };
  return { program, semester, semesterSubject, otherSemesterSubject, draftSubject, validCourse, mixedSemesterCourse, unavailableProductCourse };
}

test('Subject semester metadata remains optional but must be configured as a valid pair', async () => {
  const base = { exam: examId, name: 'Configured Subject', slug: 'configured-subject' };
  const ordinary = new Subject(base);
  await ordinary.validate();
  assert.equal(ordinary.programSlug, '');
  assert.equal(ordinary.semesterNumber, null);

  const configured = new Subject({ ...base, programSlug: 'BSC-Nursing', semesterNumber: 1 });
  await configured.validate();
  assert.equal(configured.programSlug, 'bsc-nursing');

  await assert.rejects(new Subject({ ...base, programSlug: 'bsc-nursing' }).validate(), /Set both the program code and semester number/u);
  await assert.rejects(new Subject({ ...base, semesterNumber: 1 }).validate(), /Set both the program code and semester number/u);
  await assert.rejects(new Subject({ ...base, programSlug: 'bsc nursing', semesterNumber: 1 }).validate());
  await assert.rejects(new Subject({ ...base, programSlug: 'bsc-nursing', semesterNumber: 1.5 }).validate());
});

test('only the configured launch semester is eligible for publication', () => {
  assert.equal(isCurrentlyAvailableAcademicSemester('', null), true, 'legacy subjects remain unaffected');
  assert.equal(isCurrentlyAvailableAcademicSemester('bsc-nursing', 1), true);
  assert.equal(isCurrentlyAvailableAcademicSemester('bsc-nursing', 2), false);
  assert.equal(isCurrentlyAvailableAcademicSemester('another-program', 1), false);
  assert.equal(isCurrentlyAvailableAcademicSemester('bsc-nursing', 1.5), false);
  assert.equal(isCurrentlyAvailableAcademicSemester('', 2), false);
});

test('semester catalogue returns only published academic records linked through programme and semester models', async () => {
  const data = fixtures();
  const AcademicProgramModel = { findOne: (filter) => new Query(filter.slug === data.program.slug && filter.publicationStatus === 'published' ? data.program : null) };
  const AcademicSemesterModel = { findOne: (filter) => new Query(String(filter.academicProgram) === String(programId) && filter.semesterNumber === 1 && filter.publicationStatus === 'published' ? data.semester : null) };
  const SubjectModel = {
    find(filter) {
      return new Query([data.semesterSubject, data.otherSemesterSubject, data.draftSubject].filter((subject) => (
        String(subject.academicSemester) === String(filter.academicSemester)
        && subject.publicationStatus === filter.publicationStatus
      )));
    },
  };
  const ExamModel = { find: () => new Query([]) };
  const CourseModel = {
    find(filter) {
      return new Query([data.validCourse, data.mixedSemesterCourse, data.unavailableProductCourse].filter((course) => (
        course.publicationStatus === filter.publicationStatus
        && String(course.academicSemester?._id) === String(filter.academicSemester)
      )));
    },
  };
  const controller = createCourseController({ CourseModel, ExamModel, SubjectModel, AcademicProgramModel, AcademicSemesterModel });
  const response = makeResponse();
  let nextError;
  await controller.getSemesterCatalog({ params: { programSlug: 'bsc-nursing', semesterNumber: '1' } }, response, (error) => { nextError = error; });

  assert.equal(nextError, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.deepEqual(response.body.subjects.map(({ id, name, examId }) => ({ id, name, examId })), [{ id: subjectId, name: 'Configured Subject', examId: null }]);
  assert.deepEqual(response.body.courses.map(({ id }) => id), [courseId]);
  assert.equal(response.body.courses[0].product.currentPricePaise, 25000);
  assert.equal(JSON.stringify(response.body).includes('Unfinished Semester Subject'), false);
});

test('semester catalogue does not expose unfinished semesters or other program slugs', async () => {
  const data = fixtures();
  const controller = createCourseController({
    AcademicProgramModel: { findOne: (filter) => new Query(filter.slug === 'bsc-nursing' ? data.program : null) },
    AcademicSemesterModel: { findOne: (filter) => new Query(filter.semesterNumber === 1 ? data.semester : null) },
    SubjectModel: { find() { throw new Error('No subject query expected when the parent semester is unavailable.'); } },
    ExamModel: {}, CourseModel: {},
  });
  for (const params of [
    { programSlug: 'bsc-nursing', semesterNumber: '2' },
    { programSlug: 'another-program', semesterNumber: '1' },
    { programSlug: 'bsc-nursing', semesterNumber: '01' },
  ]) {
    const response = makeResponse();
    await controller.getSemesterCatalog({ params }, response, (error) => { throw error; });
    assert.equal(response.statusCode, 404);
    assert.equal(response.headers['Cache-Control'], 'no-store');
    assert.deepEqual(response.body, { message: 'The semester catalogue was not found.' });
  }
});

test('legacy exam-based course catalogue remains available independently of academic records', async () => {
  const legacyCourse = {
    _id: courseId, exam: { _id: examId, name: 'Published entrance examination' },
    product: { _id: '507f1f77bcf86cd799439406', exam: { _id: examId }, title: 'Entrance course', slug: 'entrance-course', resourceType: 'video-course', publicationStatus: 'published', currentPricePaise: 0 },
    subjects: [], courseType: 'video-course', publicationStatus: 'published', modules: [], outline: [],
  };
  const response = makeResponse();
  const controller = createCourseController({
    ExamModel: { find: () => new Query([{ _id: examId }]) },
    ProductModel: { find: () => new Query([{ _id: legacyCourse.product._id }]) },
    CourseModel: { countDocuments: async () => 1, find: () => new Query([legacyCourse]) },
  });
  await controller.listCourses({ query: { page: '1', limit: '12', sort: 'newest' } }, response, (error) => { throw error; });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.items.map((item) => item.id), [courseId]);
  assert.equal(response.body.items[0].exam.name, 'Published entrance examination');
});

test('general course catalogue includes published academic courses without adding them to the exam catalogue', async () => {
  const data = fixtures();
  const product = { ...data.validCourse.product, academicSemester: semesterId, exam: null };
  const course = { ...data.validCourse, product, academicSemester: { ...data.semester, academicProgram: data.program }, subjects: [data.semesterSubject] };
  const response = makeResponse();
  const controller = createCourseController({
    ExamModel: { find: () => new Query([]) },
    AcademicProgramModel: { find: () => new Query([data.program]) },
    AcademicSemesterModel: { find: () => new Query([data.semester]) },
    ProductModel: { find: () => new Query([product]) },
    CourseModel: { countDocuments: async () => 1, find: () => new Query([course]) },
  });
  await controller.listCourses({ query: { page: '1', limit: '12', sort: 'newest' } }, response, (error) => { throw error; });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.items.map((item) => item.id), [courseId]);
  assert.equal(response.body.items[0].academicSemester.academicProgram.slug, 'bsc-nursing');
  assert.equal(response.body.items[0].exam, null);
});

test('subject-filtered mock tests are limited to published question banks for that exam and subject', async () => {
  const filters = [];
  const controller = createPracticeController({
    ExamModel: { findOne: (filter) => new Query(filter._id === examId && filter.publicationStatus === 'published' ? { _id: examId } : null) },
    SubjectModel: { findOne: (filter) => new Query(filter._id === subjectId && filter.publicationStatus === 'published' ? { _id: subjectId, exam: examId } : null), find: () => new Query([]) },
    QuestionBankModel: {
      find: (filter) => {
        assert.deepEqual(filter, { exam: examId, subject: subjectId, publicationStatus: 'published' });
        return new Query([{ _id: '507f1f77bcf86cd799439410' }, { _id: '507f1f77bcf86cd799439411' }]);
      },
    },
    MockTestModel: { find: (filter) => { filters.push(filter); return new Query([]); } },
  });
  const response = makeResponse();
  await controller.listMockTests({ query: { examId, subjectId }, user: { _id: 'student-id' } }, response, (error) => { throw error; });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { items: [] });
  assert.deepEqual(filters, [{
    publicationStatus: 'published',
    exam: examId,
    questionBanks: { $in: ['507f1f77bcf86cd799439410', '507f1f77bcf86cd799439411'] },
  }]);

  const inferredExamResponse = makeResponse();
  await controller.listMockTests({ query: { subjectId }, user: { _id: 'student-id' } }, inferredExamResponse, (error) => { throw error; });
  assert.equal(inferredExamResponse.statusCode, 400);
  assert.deepEqual(inferredExamResponse.body, { message: 'Choose an examination or academic semester for this subject filter.' });
  assert.equal(filters.length, 1);
});

test('academic question banks and mock tests require a published programme, semester, subject and matching bank', async () => {
  const data = fixtures();
  let programStatus = 'published';
  const bankId = '507f1f77bcf86cd799439420';
  const mockTestId = '507f1f77bcf86cd799439421';
  const bank = { _id: bankId, title: 'Configured MCQ bank', exam: null, subject: subjectId, publicationStatus: 'published', questions: [{ _id: '507f1f77bcf86cd799439422', prompt: 'Configured question?', options: ['A', 'B'], correctAnswerIndex: 0 }] };
  const mockTest = { _id: mockTestId, product: '507f1f77bcf86cd799439423', exam: null, academicSemester: semesterId, title: 'Configured semester test', questionBanks: [bankId], publicationStatus: 'published', durationMinutes: 10, questionCount: 1, marksPerQuestion: 1, totalMarks: 1 };
  const AcademicProgramModel = { findById: () => new Query({ _id: programId, publicationStatus: programStatus }) };
  const AcademicSemesterModel = { findById: () => new Query(data.semester) };
  const SubjectModel = {
    findOne: (filter) => new Query(filter._id === subjectId && filter.publicationStatus === 'published' ? data.semesterSubject : null),
  };
  const QuestionBankModel = {
    find(filter) {
      if (filter.$or) assert.ok(filter.$or.some((clause) => clause.subject === subjectId && clause.exam === null));
      return new Query([bank]);
    },
    findOne: (filter) => new Query(filter._id === bankId ? bank : null),
    countDocuments: async () => 1,
  };
  const MockTestModel = { find: (filter) => new Query(filter.academicSemester === semesterId && filter.exam === null ? [mockTest] : []) };
  const ProductModel = {
    findById: () => new Query({ _id: mockTest.product, publicationStatus: 'published', resourceType: 'mock-test', academicSemester: semesterId, currentPricePaise: 0 }),
  };
  const TopicModel = { find: () => new Query([]) };
  const ChapterModel = { find: () => new Query([]) };
  const controller = createPracticeController({ AcademicProgramModel, AcademicSemesterModel, SubjectModel, QuestionBankModel, MockTestModel, ProductModel, TopicModel, ChapterModel });

  const banksResponse = makeResponse();
  await controller.listQuestionBanks({ query: { academicSemesterId: semesterId, subjectId }, user: { _id: 'student-id' } }, banksResponse, (error) => { throw error; });
  assert.equal(banksResponse.statusCode, 200);
  assert.deepEqual(banksResponse.body.items.map((item) => item.id), [bankId]);

  const testsResponse = makeResponse();
  await controller.listMockTests({ query: { academicSemesterId: semesterId, subjectId }, user: { _id: 'student-id' } }, testsResponse, (error) => { throw error; });
  assert.deepEqual(testsResponse.body.items.map((item) => item.id), [mockTestId]);
  assert.equal(testsResponse.body.items[0].academicSemester, semesterId);

  programStatus = 'draft';
  const hiddenResponse = makeResponse();
  await controller.listQuestionBanks({ query: { academicSemesterId: semesterId, subjectId }, user: { _id: 'student-id' } }, hiddenResponse, (error) => { throw error; });
  assert.deepEqual(hiddenResponse.body.items, []);
});
