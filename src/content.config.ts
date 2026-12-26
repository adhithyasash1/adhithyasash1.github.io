import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { postSchema } from "./post";

const writing = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/writing" }),
  schema: postSchema,
});

export const collections = { writing };
