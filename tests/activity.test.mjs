import assert from "node:assert/strict";
import { test } from "node:test";
import { combine, parseCalendar } from "../src/activity.ts";

function sample() {
  const dates = Array.from({ length: 365 }, (_, i) =>
    new Date(Date.UTC(2026, 0, 4 + i)).toISOString().slice(0, 10),
  );
  const cells = dates.map((date, i) => `<td id="cell-${i}" data-date="${date}"></td>`).reverse();
  const tips = dates.map(
    (_, i) =>
      `<tool-tip for="cell-${i}">${i === 2 ? "1 contribution" : "No contributions"} on a date.</tool-tip>`,
  );
  return ["<h2>1 contribution in the last year</h2>", ...cells, ...tips].join("");
}
test("daily counts follow dates and tooltip IDs, even when cells arrive out of order", () => {
  const result = parseCalendar(sample());
  assert.equal(result.start, "2026-01-04");
  assert.equal(result.counts[2], 1);
  assert.equal(result.counts[0], 0);
  assert.deepEqual(combine(result, result).all.slice(0, 4), [0, 0, 2, 0]);
});
test("missing or inconsistent data cannot replace a saved calendar", () => {
  const html = sample();
  assert.throws(
    () => parseCalendar(html.replace("1 contribution on", "No contributions on")),
    /total/,
  );
  assert.throws(() => parseCalendar(html.replace('for="cell-1"', 'for="bad"')), /count/);
  assert.throws(() => parseCalendar(html.replace("2026-01-04", "2026-01-05")), /date/);
  const calendar = parseCalendar(html);
  assert.throws(() => combine(calendar, { ...calendar, start: "2026-01-05" }), /dates/);
});
