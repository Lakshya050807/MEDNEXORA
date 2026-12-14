import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema({
  // Legacy/entrance-exam subjects keep this relationship. Academic subjects
  // use academicSemester and do not need a fictional Exam document.
  exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: function examRequired() { return !this.academicSemester; }, index: true },
  academicSemester: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSemester', default: null, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u },
  programSlug: { type: String, trim: true, lowercase: true, maxlength: 80, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u, default: '' },
  semesterNumber: { type: Number, min: 1, max: 12, default: null, validate: (value) => value === null || Number.isSafeInteger(value) },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  sortOrder: { type: Number, min: 0, max: 10000, default: 0, validate: Number.isSafeInteger },
  publicationStatus: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true },
}, { timestamps: true });

subjectSchema.pre('validate', function validateSemesterScope() {
  if (this.exam && this.academicSemester) {
    this.invalidate('academicSemester', 'Choose either a target examination or an academic semester, not both.');
  }
  if (!this.exam && !this.academicSemester) {
    this.invalidate('academicSemester', 'Choose an academic semester or a genuine target examination.');
  }
  if (this.academicSemester && (this.programSlug || this.semesterNumber !== null && this.semesterNumber !== undefined)) {
    this.invalidate('programSlug', 'Use the academic semester relationship instead of legacy programme tags.');
  }
  const hasProgram = Boolean(this.programSlug);
  const hasSemester = this.semesterNumber !== null && this.semesterNumber !== undefined;
  if (hasProgram !== hasSemester) {
    this.invalidate(hasProgram ? 'semesterNumber' : 'programSlug', 'Set both the program code and semester number, or leave both blank.');
  }
});

subjectSchema.index({ exam: 1, slug: 1 }, { unique: true });
subjectSchema.index({ academicSemester: 1, slug: 1 }, { unique: true, partialFilterExpression: { academicSemester: { $type: 'objectId' } } });
subjectSchema.index({ exam: 1, publicationStatus: 1, sortOrder: 1, name: 1 });
subjectSchema.index({ programSlug: 1, semesterNumber: 1, publicationStatus: 1, sortOrder: 1, name: 1 });

export default mongoose.models.Subject ?? mongoose.model('Subject', subjectSchema);
