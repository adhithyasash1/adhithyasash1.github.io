import { z } from "astro/zod";

export const postSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  date: z.coerce.date(),
  type: z.enum(["Article", "Note", "Essay"]),
  tags: z.array(z.string().min(1)).min(1),
  draft: z.boolean().default(true),
});
