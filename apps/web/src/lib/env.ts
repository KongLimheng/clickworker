/**
 * Web environment loader for apps/web. Parses Vite's import.meta.env once at
 * startup and exposes the validated API base URL to the rest of the app.
 */
import { z } from 'zod';

/**
 * Web environment contract. Vite only exposes variables prefixed with VITE_,
 * and this schema fails fast at startup when the API URL is malformed instead
 * of letting every request fail with a confusing URL later.
 */
const WebEnvSchema = z.object({
  VITE_API_URL: z.url().default('http://localhost:4000/v1'),
});

const parsed = WebEnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid web environment: ${issues}`);
}

/** Validated, typed web environment shared by the API client. */
export const webEnv = {
  apiUrl: parsed.data.VITE_API_URL.replace(/\/+$/, ''),
} as const;
