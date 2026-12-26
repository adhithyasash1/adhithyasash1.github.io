import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const writing = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/writing" }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    date: z.coerce.date(),
    type: z.enum(["Article", "Note", "Essay"]),
    tags: z.array(z.string().min(1)).min(1),
    draft: z.boolean().default(true),
  }),
});

export const collections = { writing };
