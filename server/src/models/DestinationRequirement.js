import mongoose from 'mongoose';

const requirementItemSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    details: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    required: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

const destinationRequirementSchema = new mongoose.Schema(
  {
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
      maxlength: 80,
    },
    countryKey: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    items: {
      type: [requirementItemSchema],
      default: [],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0 && items.length <= 30,
        message: 'A destination needs between 1 and 30 checklist items.',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('DestinationRequirement', destinationRequirementSchema);
