import { z } from "zod";

export const createBoardSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).nullable().optional(),
});
export const updateBoardSchema = createBoardSchema.partial()
  .refine((patch) => Object.keys(patch).length > 0, "Provide a board name or description");
