import { z } from "zod";

export const PARENTS_PAGE_SIZE = 25;

export const ParentListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(PARENTS_PAGE_SIZE),
    before: z.string().uuid().optional(),
  })
  .strict();

export type ParentListQuery = z.infer<typeof ParentListQuerySchema>;
