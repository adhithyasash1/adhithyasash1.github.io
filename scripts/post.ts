import { lstatSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseFrontmatter } from "@astrojs/markdown-remark";
import { fromMarkdown } from "mdast-util-from-markdown";
import { postSchema } from "../src/post.ts";

type Tree = ReturnType<typeof fromMarkdown>;
type Node = Tree | Tree["children"][number];

function slugFor(file: string) {
  if (!/\.md$/i.test(file)) throw new Error("Choose a Markdown (.md) file.");
  const slug = basename(file)
    .slice(0, -3)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!slug || ["about", "cv", "projects", "index", "pagefind", "images", "404"].includes(slug))
    throw new Error("Empty or reserved URL. Rename the Markdown file.");
  return slug;
}

function plain(node: Node): string {
  if ("children" in node) return node.children.map(plain).join("");
  return "value" in node && node.type !== "html" ? node.value : "";
}

function metadata(content: string, fields: Record<string, unknown>) {
  const tree = fromMarkdown(content);
  const first = tree.children[0];
  const heading = first?.type === "heading" && first.depth === 1 ? first : undefined;
  const body = content.slice(heading?.position?.end.offset ?? 0).replace(/^(?:[ \t]*\r?\n)+/, "");
  if (!body.trim()) throw new Error("The post needs a body.");
  const paragraph = tree.children.find((n) => n.type === "paragraph");
  const title = heading && plain(heading).trim();
  const description = paragraph && plain(paragraph).replace(/\s+/g, " ").trim().slice(0, 180);
  const meta = postSchema.strict().parse({
    title,
    description,
    date: new Date().toLocaleDateString("sv-SE"),
    type: "Article",
    tags: ["General"],
    draft: false,
    ...fields,
  });
  if (heading && title !== meta.title) throw new Error("The first heading and title disagree.");
  if (meta.date.toISOString().slice(0, 10) > new Date().toLocaleDateString("sv-SE"))
    throw new Error("Future dates do not schedule posts. Use today or an earlier date.");
  return { body, meta };
}

function* imagesIn(node: Node): Generator<Extract<Node, { type: "image" }>> {
  if (node.type === "imageReference") throw new Error("Use inline Markdown images.");
  if (node.type === "image") yield node;
  if ("children" in node) for (const child of node.children) yield* imagesIn(child);
}

function importImages(body: string, file: string, slug: string) {
  const images = new Map<string, Buffer>();
  // Work backwards so an edit never shifts the next source range.
  for (const image of [...imagesIn(fromMarkdown(body))].reverse()) {
    if (image.url.startsWith("https://")) continue;
    const name = image.url.replace(/^\.\//, "");
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(png|jpe?g|webp|gif|avif)$/i.test(name))
      throw new Error(`Use HTTPS or an adjacent raster image with a simple filename: ${image.url}`);
    const path = join(dirname(file), name);
    if (!lstatSync(path).isFile()) throw new Error(`Expected a regular file: ${name}`);
    const target = `images/${slug}/${name}`;
    images.set(`public/${target}`, readFileSync(path));
    const start = image.position?.start.offset;
    const end = image.position?.end.offset;
    const original = body.slice(start, end);
    const marker = `](${image.url}`;
    if (start === undefined || end === undefined || !original.includes(marker))
      throw new Error(`Use simple inline Markdown image syntax for ${name}`);
    body = body.slice(0, start) + original.replace(marker, `](/${target}`) + body.slice(end);
  }
  return { body, images };
}

export function prepare(file: string) {
  const slug = slugFor(file);
  const { content, frontmatter } = parseFrontmatter(readFileSync(file, "utf8"));
  const { body, meta } = metadata(content, frontmatter);
  const imported = importImages(body, file, slug);
  // The generated preview renders the post. Publishing separately checks the original draft flag.
  const fields = { ...meta, date: meta.date.toISOString().slice(0, 10), draft: false };
  const yaml = Object.entries(fields)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  const markdown = `---\n${yaml}\n---\n\n${imported.body.trimEnd()}\n`;
  return { slug, meta, markdown, images: imported.images };
}

export type Post = ReturnType<typeof prepare>;
