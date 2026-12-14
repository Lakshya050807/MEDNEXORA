import mongoose from 'mongoose';

const academicSemesterSchema = new mongoose.Schema({
  academicProgram: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicProgram', required: true, index: true },
  semesterNumber: { type: Number, required: true, min: 1, max: 12, validate: Number.isSafeInteger },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  publicationStatus: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  sortOrder: { type: Number, min: 0, max: 10000, default: 0, validate: Number.isSafeInteger },
}, { timestamps: true });

academicSemesterSchema.index({ academicProgram: 1, semesterNumber: 1 }, { unique: true });
academicSemesterSchema.index({ academicProgram: 1, publicationStatus: 1, sortOrder: 1, semesterNumber: 1 });

export default mongoose.models.AcademicSemester ?? mongoose.model('AcademicSemester', academicSemesterSchema);
