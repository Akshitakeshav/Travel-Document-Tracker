import mongoose from 'mongoose';

const reminderSettingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    offsetsDays: {
      type: [Number],
      default: () => [90, 60, 30],
    },
    emailEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('ReminderSetting', reminderSettingSchema);
