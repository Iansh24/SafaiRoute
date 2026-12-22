import express from 'express';
import Bin from '../models/Bin.js';
import { asyncHandler, createHttpError } from '../utils/errorHandler.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const bins = await Bin.find().sort({ area: 1, name: 1 }).lean();
    res.json(bins);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const bin = await Bin.findById(req.params.id).lean();
    if (!bin) {
      throw createHttpError(404, 'Bin not found');
    }
    res.json(bin);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, area, type, lat, lng, capacityKg, fillPct, lastCollectedAt } = req.body;
    const bin = await Bin.create({
      name,
      area,
      type,
      lat,
      lng,
      capacityKg,
      fillPct,
      lastCollectedAt: lastCollectedAt || new Date(),
    });
    res.status(201).json(bin);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { name, area, type, lat, lng, capacityKg, fillPct, lastCollectedAt } = req.body;
    const bin = await Bin.findByIdAndUpdate(
      req.params.id,
      { name, area, type, lat, lng, capacityKg, fillPct, lastCollectedAt },
      { new: true, runValidators: true }
    );
    if (!bin) {
      throw createHttpError(404, 'Bin not found');
    }
    res.json(bin);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const bin = await Bin.findByIdAndDelete(req.params.id);
    if (!bin) {
      throw createHttpError(404, 'Bin not found');
    }
    res.json(bin);
  })
);

export default router;

