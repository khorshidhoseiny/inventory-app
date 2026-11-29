import { z } from "zod";

const mongoUriSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
    "must be a MongoDB connection URI",
  );

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  MONGODB_URI: mongoUriSchema.default(
    "mongodb://127.0.0.1:27017/inventory_app?replicaSet=rs0",
  ),
  MONGODB_TEST_URI: mongoUriSchema.default(
    "mongodb://127.0.0.1:27017/inventory_app_test?replicaSet=rs0",
  ),
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(60_000)
    .default(5_000),
  SHUTDOWN_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1_000)
    .max(60_000)
    .default(10_000),
});

export type Environment = z.infer<typeof environmentSchema>;

export class EnvironmentConfigurationError extends Error {
  readonly fields: string[];

  constructor(fields: string[]) {
    super(`Invalid server configuration: ${fields.join(", ")}`);
    this.name = "EnvironmentConfigurationError";
    this.fields = fields;
  }
}

export function loadEnvironment(
  input: Record<string, string | undefined> = process.env,
): Environment {
  const result = environmentSchema.safeParse(input);

  if (!result.success) {
    const fields = [
      ...new Set(
        result.error.issues.map((issue) => issue.path.join(".") || "environment"),
      ),
    ];

    throw new EnvironmentConfigurationError(fields);
  }

  return result.data;
}
