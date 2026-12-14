import test from 'node:test';
import assert from 'node:assert/strict';
import AcademicProgram from '../src/models/AcademicProgram.js';
import AcademicSemester from '../src/models/AcademicSemester.js';
import Subject from '../src/models/Subject.js';
import Course from '../src/models/Course.js';
import StudyMaterial from '../src/models/StudyMaterial.js';

const programId = '507f1f77bcf86cd799439501';
const semesterId = '507f1f77bcf86cd799439502';
const examId = '507f1f77bcf86cd799439503';
const subjectId = '507f1f77bcf86cd799439504';
const productId = '507f1f77bcf86cd799439505';

test('academic programme and semester schemas define the required fields, timestamps, and unique keys', () => {
  const program = new AcademicProgram({ name: 'Nursing degree', slug: 'NURSING-DEGREE', programType: 'Bachelor degree' });
  assert.equal(program.slug, 'nursing-degree');
  assert.equal(program.publicationStatus, 'draft');
  assert.equal(program.schema.options.timestamps, true);
  assert.ok(AcademicProgram.schema.indexes().some(([keys, options]) => keys.slug === 1 && options.unique === true));

  const semester = new AcademicSemester({ academicProgram: programId, semesterNumber: 1, name: '1st Semester' });
  assert.equal(semester.publicationStatus, 'draft');
  assert.equal(AcademicSemester.schema.options.timestamps, true);
  assert.ok(AcademicSemester.schema.indexes().some(([keys, options]) => keys.academicProgram === 1 && keys.semesterNumber === 1 && options.unique === true));
});

test('academic subjects and courses can use semester relationships without a fictional exam while legacy exam records remain valid', async () => {
  const academicSubject = new Subject({ academicSemester: semesterId, name: 'Verified subject name', slug: 'verified-subject-name' });
  await academicSubject.validate();
  await assert.rejects(new Subject({ name: 'Missing parent', slug: 'missing-parent' }).validate(), /Choose an academic semester or a genuine target examination/u);
  await assert.rejects(new Subject({ academicSemester: semesterId, exam: examId, name: 'Two parents', slug: 'two-parents' }).validate(), /not both/u);
  const legacySubject = new Subject({ exam: examId, name: 'Entrance biology', slug: 'entrance-biology' });
  await legacySubject.validate();

  const academicCourse = new Course({ product: productId, academicSemester: semesterId, subjects: [subjectId], courseType: 'video-course' });
  await academicCourse.validate();
  await assert.rejects(new Course({ product: productId, courseType: 'video-course' }).validate(), /Choose an academic semester or a genuine target examination/u);
  const legacyCourse = new Course({ product: productId, exam: examId, courseType: 'video-course' });
  await legacyCourse.validate();
});

test('study resources accept either a real examination or a semester and preserve paid-resource validations', async () => {
  const base = { title: 'Academic course notes', slug: 'academic-course-notes', description: 'Administrator supplied resource description.', resourceType: 'notes', subject: subjectId, pricePaise: 0 };
  await new StudyMaterial({ ...base, academicSemester: semesterId }).validate();
  await new StudyMaterial({ ...base, exam: examId }).validate();
  await assert.rejects(new StudyMaterial({ ...base, exam: examId, academicSemester: semesterId }).validate(), /not both/u);
  await assert.rejects(new StudyMaterial({ ...base, publicationStatus: 'published', pricePaise: null }).validate(), /listed price/u);
});
