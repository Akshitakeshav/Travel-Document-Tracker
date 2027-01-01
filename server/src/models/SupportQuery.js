import mongoose from 'mongoose';

export const SUPPORT_CATEGORIES = ['account', 'documents', 'reminders', 'technical', 'other'];
export const SUPPORT_STATUSES = ['open', 'answered'];

const supportQuerySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: SUPPORT_CATEGORIES,
      default: 'other',
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      maxlength: 3000,
    },
    status: {
      type: String,
      enum: SUPPORT_STATUSES,
      default: 'open',
      index: true,
    },
    reply: {
      type: new mongoose.Schema(
        {
          message: { type: String, required: true, trim: true, maxlength: 3000 },
          repliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          repliedAt: { type: Date, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

supportQuerySchema.index({ user: 1, createdAt: -1 });
supportQuerySchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('SupportQuery', supportQuerySchema);
