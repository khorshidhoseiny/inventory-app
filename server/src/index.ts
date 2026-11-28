import mongoose from 'mongoose';
import { app } from './app.js';
import { readConfig } from './config/env.js';
import { connectDatabase } from './db/connect.js';

try {
  const config = readConfig(process.env);
  await connectDatabase(config.MONGODB_URI);
  const server = app.listen(config.PORT, (error?: Error) => {
    if (error) {
      console.error('API listener failed.');
      process.exitCode = 1;
      void mongoose.disconnect();
      return;
    }
    console.log('API listening on port', config.PORT);
  });
  const shutdown = () => server.close(() => { void mongoose.disconnect(); });
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
} catch {
  console.error('API startup failed. Check configuration and MongoDB availability.');
  process.exitCode = 1;
  await mongoose.disconnect();
}
