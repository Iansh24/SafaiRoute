import express from 'express';
import { asyncHandler, createHttpError } from '../utils/errorHandler.js';
import {
  optimizeRoutes,
  reoptimizeRoutes,
  getLatestPlan,
} from '../services/routing/routingService.js';

const router = express.Router();

router.post(
  '/optimize',
  asyncHandler(async (_req, res) => {
    const plan = await optimizeRoutes();
    res.json(plan);
  })
);

router.post(
  '/reoptimize',
  asyncHandler(async (req, res) => {
    const { planId, event, binId, truckId } = req.body || {};
    if (event && !['overflow', 'truckFull'].includes(event)) {
      throw createHttpError(400, 'event must be overflow or truckFull');
    }
    const plan = await reoptimizeRoutes({ planId, event, binId, truckId });
    res.json(plan);
  })
);

router.get(
  '/latest',
  asyncHandler(async (req, res) => {
    const { type } = req.query;
    if (type && !['fixed', 'optimized'].includes(type)) {
      throw createHttpError(400, 'type must be fixed or optimized');
    }
    const plan = await getLatestPlan(type);
    res.json(plan);
  })
);

export default router;

