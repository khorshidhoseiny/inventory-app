import type { ErrorRequestHandler, RequestHandler } from "express";

interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export const notFoundHandler: RequestHandler = (_request, response) => {
  const body: ApiErrorBody = {
    error: {
      code: "NOT_FOUND",
      message: "The requested resource was not found.",
    },
  };

  response.status(404).json(body);
};

export const safeErrorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  _next,
) => {
  console.error("Unhandled request error", {
    name: error instanceof Error ? error.name : "UnknownError",
  });

  const body: ApiErrorBody = {
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred.",
    },
  };

  response.status(500).json(body);
};
