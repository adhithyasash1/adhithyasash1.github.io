import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { prepare } from "../scripts/post.ts";

function draft(t, text, name = "Test Post.md") {
  const dir = mkdtempSync(join(tmpdir(), "blog-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, name);
  writeFileSync(file, text);
  return file;
}

test("plain Markdown gets metadata without changing the original", (t) => {
  const source = "# Some *ideas*\n\nA **small** experiment.\n\n## Notes\n\nMore.";
  const file = draft(t, source);
  const post = prepare(file);
  assert.equal(post.slug, "test-post");
  assert.equal(post.meta.title, "Some ideas");
  assert.equal(post.meta.description, "A small experiment.");
  assert.equal(post.meta.type, "Article");
  assert.deepEqual(post.meta.tags, ["General"]);
  assert.doesNotMatch(post.markdown, /^# /m);
  assert.match(post.markdown, /## Notes/);
  assert.equal(readFileSync(file, "utf8"), source);
});

test("metadata, draft status and literal code survive import", (t) => {
  const post = prepare(
    draft(
      t,
      '---\ntitle: "A: B"\ndescription: Test\ntype: Note\ntags: [AI]\ndate: 2026-01-02\ndraft: true\n---\n\n```md\n![x](no.png)\n```',
    ),
  );
  assert.equal(post.meta.title, "A: B");
  assert.equal(post.meta.date.toISOString().slice(0, 10), "2026-01-02");
  assert.equal(post.meta.draft, true);
  assert.equal(post.meta.type, "Note");
  assert.deepEqual(post.meta.tags, ["AI"]);
  assert.equal(post.images.size, 0);
  assert.ok(post.markdown.includes("![x](no.png)"));
});

test("invalid, ambiguous or empty posts cannot be published", (t) => {
  assert.throws(() => prepare(draft(t, "# Hi\n\nBody", "CV.md")), /reserved/);
  assert.throws(() => prepare(draft(t, "No title")), /title/);
  assert.throws(() => prepare(draft(t, "# Title")), /body/);
  assert.throws(() => prepare(draft(t, "---\ntags: AI\n---\n# Hi\n\nBody")), /tags/);
  assert.throws(() => prepare(draft(t, "---\nprivate: true\n---\n# Hi\n\nBody")), /private/);
});

test("only referenced, adjacent image files are imported", (t) => {
  const file = draft(t, "# Title\n\nBody\n\n![Chart](./chart.png)");
  const image = join(file, "..", "chart.png");
  assert.throws(() => prepare(file), /chart.png/);
  symlinkSync(file, image);
  assert.throws(() => prepare(file), /regular file/);
  const second = draft(t, readFileSync(file, "utf8"));
  writeFileSync(join(second, "..", "chart.png"), Buffer.from("89504e470d0a1a0a", "hex"));
  assert.equal(prepare(second).images.size, 1);
  assert.match(prepare(second).markdown, /!\[Chart\]\(\/images\/test-post\/chart.png\)/);
  assert.throws(() => prepare(draft(t, "# Hi\n\nBody\n\n![x](../secret.png)")), /adjacent/);
});

test("publishing requires confirmation and respects explicit drafts", (t) => {
  const file = draft(t, "---\ndraft: true\n---\n# Title\n\nBody");
  for (const args of [[], ["--confirm"]]) {
    const run = spawnSync(process.execPath, ["scripts/blog.ts", "publish", file, ...args], {
      encoding: "utf8",
    });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, args.length ? /draft: true/ : /--confirm/);
  }
});

test("check builds a searchable post in isolation", (t) => {
  const file = draft(t, "# Example\n\nFirst post.", "isolated-blog-fixture.md");
  const run = spawnSync(process.execPath, ["scripts/blog.ts", "check", file], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  assert.ok(run.stdout.includes("/isolated-blog-fixture/"));
  assert.ok(!existsSync("src/writing/isolated-blog-fixture.md"));
  assert.ok(!existsSync("dist/isolated-blog-fixture"));
});
