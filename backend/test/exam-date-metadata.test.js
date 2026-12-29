import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Exam from '../src/models/Exam.js';

const base = { name: 'Example examination', slug: 'example-examination' };
const metadata = {
  date: '2028-02-29',
  sourceUrl: 'https://example.org/examination-notice',
  verifiedAt: new Date('2028-01-15T00:00:00Z'),
  verifiedBy: new mongoose.Types.ObjectId(),
};

async function validationError(exam) {
  return exam.validate().then(() => undefined, (error) => error);
}

test('existing exams may omit official date metadata', async () => {
  const exam = new Exam(base);
  assert.equal(exam.officialExamDate, null);
  assert.equal(await validationError(exam), undefined);
});

test('official date metadata accepts a real calendar date and required provenance fields', async () => {
  assert.equal(await validationError(new Exam({ ...base, officialExamDate: metadata })), undefined);
});

test('official date metadata rejects invalid calendar dates and incomplete provenance', async () => {
  for (const date of ['2027-02-29', '2028-02-30', '2028-13-01', '29/02/2028']) {
    const error = await validationError(new Exam({ ...base, officialExamDate: { ...metadata, date } }));
    assert.ok(error?.errors['officialExamDate.date'], date);
  }
  for (const field of ['sourceUrl', 'verifiedAt', 'verifiedBy']) {
    const incomplete = { ...metadata };
    delete incomplete[field];
    assert.ok((await validationError(new Exam({ ...base, officialExamDate: incomplete })))?.errors[`officialExamDate.${field}`]);
  }
  assert.ok((await validationError(new Exam({ ...base, officialExamDate: { ...metadata, sourceUrl: 'http://example.org/notice' } })))?.errors['officialExamDate.sourceUrl']);
});
