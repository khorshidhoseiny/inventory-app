import { z } from 'zod';

const optionalString = z.preprocess(
  value => value === '' ? undefined : value,
  z.string().min(1).optional(),
);
const optionalEmail = z.preprocess(
  value => value === '' ? undefined : value,
  z.string().email().optional(),
);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  APP_BASE_URL: z.string().url().default('http://localhost:5173'),
  RATE_LIMIT_SECRET: z.string().min(32),
  SESSION_SECRET: z.string().min(32),
  EMAIL_TRANSPORT: z.enum(['smtp', 'memory']).default('memory'),
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  SMTP_USER: optionalString,
  SMTP_PASSWORD: optionalString,
  MAIL_FROM: optionalEmail,
}).superRefine((value, context) => {
  if (value.NODE_ENV === 'production' && value.EMAIL_TRANSPORT !== 'smtp') {
    context.addIssue({ code: 'custom', path: ['EMAIL_TRANSPORT'], message: 'SMTP is required in production' });
  }
  if (value.EMAIL_TRANSPORT !== 'smtp') return;
  for (const field of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM'] as const) {
    if (!value[field]) context.addIssue({ code: 'custom', path: [field], message: 'Required for SMTP transport' });
  }
});

export function readConfig(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env);
  if (!result.success) throw new Error('Invalid server configuration.');
  return result.data;
}
