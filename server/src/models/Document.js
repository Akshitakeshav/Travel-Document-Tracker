import mongoose from 'mongoose';

export const DOCUMENT_TYPES = ['passport', 'visa', 'insurance', 'vaccination'];
export const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const renewalSchema = new mongoose.Schema(
  {
    previousExpiryDate: { type: Date, required: true },
    newExpiryDate: { type: Date, required: true },
    previousEntryDate: { type: Date, default: null },
    newEntryDate: { type: Date, default: null },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    renewedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const documentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: DOCUMENT_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 100,
    },
    // AES-256-GCM ciphertext. Never returned by the API.
    documentNumberEncrypted: {
      type: String,
      required: true,
      select: false,
    },
    documentNumberLast4: {
      type: String,
      required: true,
      maxlength: 4,
    },
    country: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    issueDate: {
      type: Date,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    // Visa-only fields used for the overstay warning.
    entryDate: {
      type: Date,
      default: null,
    },
    permittedStayDays: {
      type: Number,
      min: 1,
      max: 3650,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    renewalLog: {
      type: [renewalSchema],
      default: [],
    },
    file: {
      type: new mongoose.Schema(
        {
          fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
          filename: { type: String, required: true },
          contentType: { type: String, enum: ALLOWED_FILE_TYPES, required: true },
          size: { type: Number, required: true, min: 1 },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

documentSchema.index({ user: 1, expiryDate: 1 });
documentSchema.index({ user: 1, type: 1 });

export default mongoose.model('Document', documentSchema);
