import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { combine, dateAt, parseCalendar, personal, work } from "../src/activity.ts";

const target = new URL("../src/github.json", import.meta.url);
const today = new Date().toISOString().slice(0, 10);
const last = existsSync(target) && JSON.parse(readFileSync(target, "utf8")).updated;
const optional = process.argv.includes("--if-stale");

/** @param {string} url @returns {Promise<string>} */
async function read(url) {
  const response = await fetch(url, {
    headers: { "Accept-Language": "en", "User-Agent": "Adhithya-Activity" },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

/** @param {string} login */
async function calendar(login) {
  return parseCalendar(await read(`https://github.com/users/${login}/contributions`));
}

async function snapshot() {
  const [a, b] = await Promise.all([calendar(personal), calendar(work)]);
  combine(a, b);
  const end = dateAt(a.start, a.counts.length - 1);
  if (Math.abs(Date.parse(today) - end.getTime()) > 86400000)
    throw new Error("Unexpected calendar end date");
  return {
    updated: today,
    start: a.start,
    personal: a.counts,
    work: b.counts,
  };
}

if (!optional || last !== today) {
  let data;
  try {
    data = await snapshot();
  } catch (error) {
    if (!optional || !last) throw error;
    console.warn(`GitHub refresh failed. Using snapshot from ${last}.`, error);
  }
  if (data) {
    const temp = new URL(`github-${process.pid}.tmp`, target);
    writeFileSync(temp, `${JSON.stringify(data)}\n`);
    renameSync(temp, target);
    console.log("Saved public GitHub counts for", today);
  }
}
