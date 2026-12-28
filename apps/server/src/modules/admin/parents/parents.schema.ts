import { z } from "zod";

export const PARENTS_PAGE_SIZE = 25;

export type ParentCursor = { createdAt: Date; id: string };

export function encodeParentCursor({ createdAt, id }: ParentCursor): string {
  return `${createdAt.toISOString()}_${id}`;
}

const ParentCursorSchema = z
  .string()
  .transform((value) => value.split("_"))
  .pipe(z.tuple([z.string().datetime(), z.string().uuid()]))
  .transform(
    ([createdAt, id]): ParentCursor => ({ createdAt: new Date(createdAt), id }),
  );

export const ParentListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(PARENTS_PAGE_SIZE),
    before: ParentCursorSchema.optional(),
  })
  .strict();

export type ParentListQuery = z.infer<typeof ParentListQuerySchema>;
