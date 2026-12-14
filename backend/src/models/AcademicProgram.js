import mongoose from 'mongoose';

const academicProgramSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/u },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  programType: { type: String, required: true, trim: true, maxlength: 80 },
  publicationStatus: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
  sortOrder: { type: Number, min: 0, max: 10000, default: 0, validate: Number.isSafeInteger },
}, { timestamps: true });

academicProgramSchema.index({ slug: 1 }, { unique: true });
academicProgramSchema.index({ publicationStatus: 1, sortOrder: 1, name: 1 });

export default mongoose.models.AcademicProgram ?? mongoose.model('AcademicProgram', academicProgramSchema);
