import mongoose from 'mongoose';

export const NOTIFICATION_STATUSES = ['pending', 'sent', 'failed', 'skipped'];

const notificationLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    offsetDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    // Unique per user + document + offset + expiry date. Prevents duplicate sends.
    dedupeKey: {
      type: String,
      required: true,
      unique: true,
    },
    channel: {
      type: String,
      enum: ['email'],
      default: 'email',
    },
    recipientEmail: {
      type: String,
      required: true,
    },
    subject: {
      type: String,
      required: true,
      maxlength: 300,
    },
    status: {
      type: String,
      enum: NOTIFICATION_STATUSES,
      default: 'pending',
      index: true,
    },
    providerMessageId: {
      type: String,
      default: '',
    },
    error: {
      type: String,
      default: '',
      maxlength: 500,
    },
    attemptedAt: {
      type: Date,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationLogSchema.index({ user: 1, createdAt: -1 });
notificationLogSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('NotificationLog', notificationLogSchema);
