import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import math from "remark-math";
import katex from "rehype-katex";

const review = process.env.REVIEW === "true";

export default defineConfig({
  site: "https://adhithyasash1.github.io",
  outDir: review ? "./.review" : "./dist",
  integrations: [mdx()],
  devToolbar: { enabled: false },
  markdown: {
    processor: unified({ remarkPlugins: [math], rehypePlugins: [katex] }),
    shikiConfig: { themes: { light: "github-light", dark: "github-dark" } },
  },
});
