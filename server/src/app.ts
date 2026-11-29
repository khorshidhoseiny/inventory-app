import express, { type Express } from "express";

import { notFoundHandler, safeErrorHandler } from "./http/errors.js";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_request, response) => {
    response.status(200).json({
      data: {
        status: "ok",
      },
    });
  });

  app.use(notFoundHandler);
  app.use(safeErrorHandler);

  return app;
}
