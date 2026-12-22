import mongoose from 'mongoose';

const stopSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      required: true,
      enum: ['bin', 'dump'],
    },
    refId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    loadKg: {
      type: Number,
      required: true,
      default: 0,
    },
    done: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { _id: false }
);

const truckRouteSchema = new mongoose.Schema(
  {
    truckId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Truck',
      required: true,
    },
    distanceKm: {
      type: Number,
      required: true,
      default: 0,
    },
    geometry: {
      type: [[Number]],
      default: [],
    },
    stops: {
      type: [stopSchema],
      default: [],
    },
  },
  { _id: false }
);

const routePlanSchema = new mongoose.Schema({
  createdAt: {
    type: Date,
    default: Date.now,
  },
  type: {
    type: String,
    required: true,
    enum: ['fixed', 'optimized'],
  },
  totalKm: {
    type: Number,
    required: true,
    default: 0,
  },
  unservedBinIds: {
    type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Bin' }],
    default: [],
  },
  routes: {
    type: [truckRouteSchema],
    default: [],
  },
});

export default mongoose.model('RoutePlan', routePlanSchema);

