import express from 'express';
import { asyncHandler } from '../utils/errorHandler.js';
import { getSavingsReport, getAuditReport } from '../services/analytics/reportsService.js';

const router = express.Router();

router.get(
  '/savings',
  asyncHandler(async (_req, res) => {
    const savings = await getSavingsReport();
    res.json(savings);
  })
);

router.get(
  '/audit',
  asyncHandler(async (_req, res) => {
    const audit = await getAuditReport();
    res.json(audit);
  })
);

export default router;

