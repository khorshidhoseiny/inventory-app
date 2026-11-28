import { healthPath, healthyResponse } from "@inventory/shared";
import express, { type ErrorRequestHandler } from "express";
import mongoose from "mongoose";

export const app = express();
app.disable("x-powered-by");
app.use(express.json());
app.get(healthPath, (_request, response) => {
	const ready = mongoose.connection.readyState === 1;
	response
		.status(ready ? 200 : 503)
		.json(ready ? healthyResponse : { error: { code: "SERVICE_UNAVAILABLE" } });
});
app.use((_request, response) => {
	response.status(404).json({ error: { code: "NOT_FOUND" } });
});
const handleError: ErrorRequestHandler = (error, _request, response, next) => {
	if (response.headersSent) return next(error);
	const status = error.status === 400 ? 400 : 500;
	response.status(status).json({
		error: { code: status === 400 ? "INVALID_REQUEST" : "INTERNAL_ERROR" },
	});
};
app.use(handleError);
