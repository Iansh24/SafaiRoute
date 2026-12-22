import mongoose from 'mongoose';

const truckSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Truck name is required'],
      trim: true,
    },
    capacityKg: {
      type: Number,
      required: [true, 'Capacity (kg) is required'],
      min: [1, 'Capacity must be at least 1 kg'],
      default: 3000,
    },
    loadKg: {
      type: Number,
      required: true,
      min: [0, 'Load cannot be negative'],
      default: 0,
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
    status: {
      type: String,
      required: true,
      enum: {
        values: ['idle', 'active', 'full'],
        message: 'Status must be idle, active, or full',
      },
      default: 'idle',
    },
    kmPerLitre: {
      type: Number,
      required: [true, 'Fuel efficiency (km/L) is required'],
      min: [0.1, 'kmPerLitre must be greater than 0'],
      default: 4,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Truck', truckSchema);

