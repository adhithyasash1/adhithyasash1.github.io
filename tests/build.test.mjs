import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

for (const build of ["dist", ".review"]) {
  test(`${build} keeps the CV and activity accessible and shows search with the archive`, () => {
    const home = readFileSync(build + "/index.html", "utf8");
    const cv = readFileSync(build + "/cv/index.html", "utf8");
    for (const html of [home, cv]) {
      assert.ok(html.includes('href="/cv/"'));
      assert.doesNotMatch(html, /Sample writing|href="\/projects\/|apple-pi-inkling/);
    }
    assert.ok(home.includes('id="activity"'));
    const hasPosts = home.includes('id="archive"');
    for (const html of [home, cv]) {
      assert.equal(html.includes('aria-label="Search writing"'), hasPosts);
    }
    if (hasPosts) assert.ok(existsSync(build + "/pagefind/pagefind.js"));
    assert.ok(!home.includes("No published posts"));
    assert.ok(cv.includes("Sashi Adhithya"));
    assert.ok(cv.includes("Trimble"));
    assert.ok(cv.includes("IIT Mandi"));
    assert.ok(cv.includes('id="publications"'));
    const file = "Sashi_Adhithya_Applied_AI_Engineer.pdf";
    assert.ok(cv.includes('href="/' + file + '"'));
    assert.match(cv, /<a [^>]*\bdownload\b/);
    const served = readFileSync(build + "/" + file);
    assert.deepEqual(served, readFileSync("public/" + file));
    if (existsSync(".local/" + file)) {
      assert.ok(!served.equals(readFileSync(".local/" + file)), "Private résumé was copied");
    }
  });
  test(`${build} uses the complete public calendar for both accounts`, () => {
    const snapshot = JSON.parse(readFileSync("src/github.json", "utf8"));
    const total = [...snapshot.personal, ...snapshot.work].reduce((a, b) => a + b, 0);
    const html = readFileSync(build + "/index.html", "utf8");
    assert.equal((html.match(/data-personal="/g) ?? []).length, snapshot.personal.length);
    assert.equal((html.match(/data-work="/g) ?? []).length, snapshot.work.length);
    assert.ok(html.includes(total.toLocaleString("en-US") + " contribution"));
    assert.ok(html.includes("https://github.com/sashiadhithya"));
    assert.ok(html.includes("https://github.com/adhithyasash1"));
  });
}

test("the homepage and CV agree on the role at Trimble", () => {
  const home = readFileSync("dist/index.html", "utf8");
  const cv = readFileSync("dist/cv/index.html", "utf8");
  assert.match(home, /<p[^>]*>Agentic AI Engineer 2 at Trimble<\/p>/);
  assert.match(home, /<meta name="description"[^>]*Agentic AI Engineer 2 at Trimble/);
  assert.ok(cv.includes("Agentic AI Engineer 2, Agentic AI Platform"));
});
