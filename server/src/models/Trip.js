import mongoose from 'mongoose';

export const TRIP_PURPOSES = ['tourism', 'business', 'study', 'family', 'medical', 'other'];

const tripSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    destinationCountry: {
      type: String,
      required: [true, 'Destination country is required'],
      trim: true,
      maxlength: 80,
    },
    city: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    entryDate: {
      type: Date,
      required: true,
    },
    exitDate: {
      type: Date,
      default: null,
    },
    purpose: {
      type: String,
      enum: TRIP_PURPOSES,
      default: 'tourism',
    },
    visaDocument: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true }
);

tripSchema.index({ user: 1, entryDate: -1 });

export default mongoose.model('Trip', tripSchema);
