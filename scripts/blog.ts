import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { type Post, prepare } from "./post.ts";

const repo = "adhithyasash1/adhithyasash1.github.io";
const site = "https://adhithyasash1.github.io/";
const host = "127.0.0.1";
process.env.ASTRO_TELEMETRY_DISABLED = "1";
process.env.REVIEW = "false";

function read(command: "git" | "gh", ...args: string[]) {
  return execFileSync(command, args, { encoding: "utf8" }).trimEnd();
}

function checkTarget() {
  const target = `https://github.com/${repo}.git`;
  if (read("git", "remote", "get-url", "--push", "--all", "origin") !== target)
    throw new Error("Expected the blog's HTTPS origin.");
  if (
    read("git", "branch", "--show-current") !== "main" ||
    read("git", "status", "--porcelain", "-uno")
  )
    throw new Error("Start on main with no staged or modified tracked files.");
  if (read("gh", "api", "user", "--jq", ".login") !== "adhithyasash1")
    throw new Error("Expected the adhithyasash1 GitHub account.");
  const head = read("gh", "api", `repos/${repo}/commits/main`, "--jq", ".sha");
  if (head !== read("git", "rev-parse", "HEAD"))
    throw new Error("Local main differs from GitHub. Review the difference before publishing.");
  return head;
}

function writePost(root: string, post: Post) {
  const article = `src/writing/${post.slug}.md`;
  const files = new Map<string, Buffer | string>(post.images);
  files.set(article, post.markdown);
  if (post.images.size) mkdirSync(join(root, "public/images", post.slug), { recursive: true });
  for (const [path, value] of files) writeFileSync(join(root, path), value, { flag: "wx" });
  return [...files.keys()];
}

function build(root: string, post: Post) {
  const tracked = read(
    "git",
    "ls-files",
    "-z",
    "--",
    "src",
    "public",
    "package.json",
    "astro.config.mjs",
    "tsconfig.json",
  );
  for (const path of tracked.split("\0").filter(Boolean)) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(path, target);
  }
  // Give Astro its own disk cache so a private draft never enters another build.
  mkdirSync(join(root, "node_modules"));
  for (const name of readdirSync("node_modules")) {
    if (!name.startsWith("."))
      symlinkSync(resolve("node_modules", name), join(root, "node_modules", name), "dir");
  }
  writePost(root, post);
  const opts = { cwd: root, stdio: "inherit" as const };
  execFileSync(resolve("node_modules/.bin/astro"), ["build"], opts);
  execFileSync(resolve("node_modules/.bin/pagefind"), ["--site", "dist"], opts);
  const home = readFileSync(join(root, "dist/index.html"), "utf8");
  const article = readFileSync(join(root, "dist", post.slug, "index.html"), "utf8");
  if (
    !home.includes(`href="/${post.slug}/"`) ||
    !home.includes('id="search"') ||
    !article.includes("data-pagefind-body") ||
    !existsSync(join(root, "dist/pagefind/pagefind.js"))
  )
    throw new Error("Missing archive entry, search index or article.");
}

async function preview(root: string, slug: string) {
  const { preview } = await import("astro");
  const checkout = process.cwd();
  process.chdir(root);
  const server = await preview({ server: { host, port: 4330 } }).finally(() =>
    process.chdir(checkout),
  );
  const stop = () => {
    void server.stop();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log(`Local preview: http://${host}:${server.port}/${slug}/ (Ctrl+C to stop)`);
  await server.closed();
}

async function verify(commit: string, url: string) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const id = read(
      "gh",
      "run",
      "list",
      "--repo",
      repo,
      "--workflow",
      "pages.yml",
      "--event",
      "push",
      "--commit",
      commit,
      "--json",
      "databaseId",
      "--jq",
      ".[0].databaseId // empty",
    );
    if (id) {
      execFileSync("gh", ["run", "watch", id, "--repo", repo, "--exit-status", "--compact"], {
        stdio: "inherit",
      });
      for (let i = 0; i < 12; i++) {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        if (response.ok && (await response.text()).includes("data-pagefind-body")) {
          console.log("Live:", url);
          return;
        }
        await wait(5000);
      }
      throw new Error(`Deployment finished but the article is not yet verified at ${url}`);
    }
    await wait(3000);
  }
  throw new Error(`No Pages run found for ${commit}. Check GitHub Actions.`);
}

async function publish(post: Post, url: string) {
  const previous = checkTarget();
  const paths = writePost(".", post);
  read("git", "add", "--", ...paths);
  read("git", "commit", "--only", "-m", `Publish ${post.slug}`, "--", ...paths);
  const commit = read("git", "rev-parse", "HEAD");
  if (read("git", "rev-parse", `${commit}^`) !== previous)
    throw new Error("Local branch changed during publication. Review the commit.");
  execFileSync(
    "git",
    [
      "-c",
      "credential.helper=",
      "-c",
      "credential.helper=!gh auth git-credential",
      "push",
      "origin",
      `${commit}:refs/heads/main`,
    ],
    { stdio: "inherit" },
  );
  console.log("Pushed", commit, "to main. Checking deployment.");
  await verify(commit, url);
}

function validate(post: Post, publishing: boolean) {
  if (publishing && post.meta.draft) throw new Error("Remove draft: true when ready to publish.");
  const base = `src/writing/${post.slug}`;
  if (
    [`${base}.md`, `${base}.mdx`, base, `public/${post.slug}`, `public/images/${post.slug}`].some(
      (path) => existsSync(path),
    )
  )
    throw new Error(`A post or asset already uses /${post.slug}/. Choose a new filename.`);
}

async function main() {
  const [mode, file, ...flags] = process.argv.slice(2);
  if (!file || !["preview", "check", "publish"].includes(mode))
    throw new Error("Usage: pnpm blog <check|preview|publish> FILE.md [--confirm]");
  const publishing = mode === "publish";
  if (publishing ? flags.length !== 1 || flags[0] !== "--confirm" : flags.length !== 0)
    throw new Error("Only publish accepts and requires --confirm. This makes the post public.");
  const post = prepare(file);
  validate(post, publishing);
  const url = `${site + post.slug}/`;
  console.log(url, post.meta, [...post.images.keys()]);
  const root = mkdtempSync(join(tmpdir(), "blog-preview-"));
  try {
    build(root, post);
    if (mode === "preview") await preview(root, post.slug);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  if (publishing) await publish(post, url);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
