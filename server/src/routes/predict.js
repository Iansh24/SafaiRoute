import express from 'express';
import { asyncHandler } from '../utils/errorHandler.js';
import { predictBinFills } from '../services/prediction/predictService.js';

const router = express.Router();

router.post(
  '/',
  asyncHandler(async (_req, res) => {
    const bins = await predictBinFills();
    res.json(bins);
  })
);

export default router;

