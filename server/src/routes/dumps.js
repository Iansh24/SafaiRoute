import express from 'express';
import DumpYard from '../models/DumpYard.js';
import { asyncHandler, createHttpError } from '../utils/errorHandler.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const dumps = await DumpYard.find().sort({ name: 1 }).lean();
    res.json(dumps);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const dump = await DumpYard.findById(req.params.id).lean();
    if (!dump) {
      throw createHttpError(404, 'Dump yard not found');
    }
    res.json(dump);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, lat, lng } = req.body;
    const dump = await DumpYard.create({ name, lat, lng });
    res.status(201).json(dump);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { name, lat, lng } = req.body;
    const dump = await DumpYard.findByIdAndUpdate(
      req.params.id,
      { name, lat, lng },
      { new: true, runValidators: true }
    );
    if (!dump) {
      throw createHttpError(404, 'Dump yard not found');
    }
    res.json(dump);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const dump = await DumpYard.findByIdAndDelete(req.params.id);
    if (!dump) {
      throw createHttpError(404, 'Dump yard not found');
    }
    res.json(dump);
  })
);

export default router;

