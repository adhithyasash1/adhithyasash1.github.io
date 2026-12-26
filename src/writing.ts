import { type CollectionEntry, getCollection } from "astro:content";

export type Post = CollectionEntry<"writing">;
export const reviewing = import.meta.env.DEV || import.meta.env.REVIEW === "true";

export async function posts(): Promise<Post[]> {
  const entries = await getCollection("writing", ({ data }) => !data.draft);
  return entries.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function displayDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
