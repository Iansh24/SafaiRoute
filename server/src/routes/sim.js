import express from 'express';
import { asyncHandler } from '../utils/errorHandler.js';
import { tickSimulation, resetSimulation } from '../services/simulation/simService.js';

const router = express.Router();

router.post(
  '/tick',
  asyncHandler(async (req, res) => {
    const { planId } = req.body || {};
    const result = await tickSimulation({ planId });
    res.json(result);
  })
);

router.post(
  '/reset',
  asyncHandler(async (_req, res) => {
    const result = await resetSimulation();
    res.json(result);
  })
);

export default router;

