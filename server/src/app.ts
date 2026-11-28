import express, { type ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';

export const app = express();
app.disable('x-powered-by');
app.use(express.json());
app.get('/api/v1/health', (_request, response) => {
  const ready = mongoose.connection.readyState === 1;
  response.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
});
app.use((_request, response) => {
  response.status(404).json({ error: 'Route not found' });
});
const handleError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  const status = error.status === 400 ? 400 : 500;
  response.status(status).json({ error: status === 400 ? 'Invalid request' : 'Internal server error' });
};
app.use(handleError);
