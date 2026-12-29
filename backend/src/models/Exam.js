import mongoose from 'mongoose';

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const officialExamDateSchema = new mongoose.Schema({
  date: { type: String, required: true, validate: isCalendarDate },
  sourceUrl: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2048,
    validate(value) {
      try { return new URL(value).protocol === 'https:'; } catch { return false; }
    },
  },
  verifiedAt: { type: Date, required: true },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { _id: false });

const examSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
  slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u },
  region: { type: String, trim: true, maxlength: 100, default: '' },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  eligibility: { type: String, trim: true, maxlength: 4000, default: null },
  syllabus: { type: String, trim: true, maxlength: 12000, default: null },
  pattern: { type: String, trim: true, maxlength: 8000, default: null },
  officialExamDate: { type: officialExamDateSchema, default: null },
  // Legacy fields are retained as hidden, unvalidated metadata so existing
  // documents remain untouched. They no longer affect examination behavior.
  officialSources: { type: mongoose.Schema.Types.Mixed, select: false },
  publishedWithoutVerifiedSource: { type: mongoose.Schema.Types.Mixed, select: false },
  isPrimary: { type: Boolean, default: false },
  publicationStatus: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
}, { timestamps: true });

examSchema.index({ slug: 1 }, { unique: true });
examSchema.index({ publicationStatus: 1, region: 1, name: 1 });
examSchema.index({ isPrimary: 1 }, { unique: true, partialFilterExpression: { isPrimary: true } });

export default mongoose.models.Exam ?? mongoose.model('Exam', examSchema);
