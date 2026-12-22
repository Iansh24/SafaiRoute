import express from 'express';
import Truck from '../models/Truck.js';
import { asyncHandler, createHttpError } from '../utils/errorHandler.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const trucks = await Truck.find().sort({ name: 1 }).lean();
    res.json(trucks);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const truck = await Truck.findById(req.params.id).lean();
    if (!truck) {
      throw createHttpError(404, 'Truck not found');
    }
    res.json(truck);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, capacityKg, loadKg, lat, lng, status, kmPerLitre } = req.body;
    const truck = await Truck.create({
      name,
      capacityKg,
      loadKg: loadKg ?? 0,
      lat,
      lng,
      status: status || 'idle',
      kmPerLitre,
    });
    res.status(201).json(truck);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { name, capacityKg, loadKg, lat, lng, status, kmPerLitre } = req.body;
    const truck = await Truck.findByIdAndUpdate(
      req.params.id,
      { name, capacityKg, loadKg, lat, lng, status, kmPerLitre },
      { new: true, runValidators: true }
    );
    if (!truck) {
      throw createHttpError(404, 'Truck not found');
    }
    res.json(truck);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const truck = await Truck.findByIdAndDelete(req.params.id);
    if (!truck) {
      throw createHttpError(404, 'Truck not found');
    }
    res.json(truck);
  })
);

export default router;

