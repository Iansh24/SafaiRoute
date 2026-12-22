import mongoose from 'mongoose';

const dumpYardSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Dump yard name is required'],
      trim: true,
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
  },
  { timestamps: true }
);

export default mongoose.model('DumpYard', dumpYardSchema);

