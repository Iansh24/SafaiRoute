import mongoose from 'mongoose';

const binSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Bin name is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'Bin type is required'],
      enum: {
        values: ['market', 'hospital', 'residential', 'commercial'],
        message: 'Type must be market, hospital, residential, or commercial',
      },
    },
    lat: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: [-90, 'Latitude must be >= -90'],
      max: [90, 'Latitude must be <= 90'],
    },
    lng: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: [-180, 'Longitude must be >= -180'],
      max: [180, 'Longitude must be <= 180'],
    },
    capacityKg: {
      type: Number,
      required: [true, 'Capacity (kg) is required'],
      min: [1, 'Capacity must be at least 1 kg'],
      default: 500,
    },
    fillPct: {
      type: Number,
      required: [true, 'Fill percentage is required'],
      min: [0, 'Fill percentage cannot be negative'],
      max: [100, 'Fill percentage cannot exceed 100'],
      default: 0,
    },
    lastCollectedAt: {
      type: Date,
      required: [true, 'Last collected date is required'],
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Bin', binSchema);

