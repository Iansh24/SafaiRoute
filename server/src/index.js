import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import binsRouter from './routes/bins.js';
import trucksRouter from './routes/trucks.js';
import dumpsRouter from './routes/dumps.js';
import predictRouter from './routes/predict.js';
import routesRouter from './routes/routes.js';
import simRouter from './routes/sim.js';
import reportsRouter from './routes/reports.js';
import { errorHandler, createHttpError } from './utils/errorHandler.js';

const app = express();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/safairoute';

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbState: mongoose.connection.readyState });
});

app.use('/api/bins', binsRouter);
app.use('/api/trucks', trucksRouter);
app.use('/api/dumps', dumpsRouter);
app.use('/api/predict', predictRouter);
app.use('/api/routes', routesRouter);
app.use('/api/sim', simRouter);
app.use('/api/reports', reportsRouter);

app.use((req, _res, next) => {
  next(createHttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
});

app.use(errorHandler);

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`Connected to MongoDB at ${MONGO_URI}`);
    app.listen(PORT, () => {
      console.log(`SafaiRoute API server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
