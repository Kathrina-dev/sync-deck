
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().default(3000),

  DATABASE_URL: z.string().min(1),

  REDIS_URL: z.string().optional(),

  JWT_SECRET: z.string().min(32),

  CLIENT_URL: z.string().url().default("http://localhost:5173"),

  JWT_EXPIRES_IN: z.string().default("1d")
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:", result.error.flatten());
  process.exit(1);
}

export const env = result.data;
