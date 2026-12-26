import { required } from "./dom";
interface Hit {
  url: string;
  meta: { title: string };
  excerpt: string;
}
interface Index {
  search(
    term: string | null,
    options: { filters: Record<string, string> },
  ): Promise<{
    results: { data: () => Promise<Hit> }[];
  }>;
}

function result(hit: Hit): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = hit.url;
  link.textContent = hit.meta.title;
  const excerpt = document.createElement("small");
  for (const [i, text] of hit.excerpt.split(/<\/?mark>/).entries()) {
    const part = document.createElement(i % 2 ? "mark" : "span");
    part.textContent = text
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&amp;", "&");
    excerpt.append(part);
  }
  link.append(excerpt);
  return link;
}

function navigate(e: KeyboardEvent, dialog: HTMLDialogElement, input: HTMLInputElement): void {
  if (e.target instanceof HTMLSelectElement) return;
  const rows = Array.from(dialog.querySelectorAll("a"));
  if (e.key === "Enter" && e.target === input) rows[0]?.click();
  if (!["ArrowUp", "ArrowDown"].includes(e.key) || !rows.length) return;
  e.preventDefault();
  const current =
    document.activeElement instanceof HTMLAnchorElement ? rows.indexOf(document.activeElement) : -1;
  const next = current + (e.key === "ArrowDown" ? 1 : -1);
  (rows[next] || input).focus();
}

export function initSearch(dialog: HTMLDialogElement): void {
  const input = required<HTMLInputElement>("input", dialog);
  const [format, topic] = dialog.querySelectorAll("select");
  const status = required("p", dialog);
  const results = required(".results", dialog);
  let request = 0;
  async function search(): Promise<void> {
    const id = ++request;
    const term = input.value.trim();
    const filters: Record<string, string> = {};
    if (format.value) filters.format = format.value;
    if (topic.value) filters.topic = topic.value;
    results.replaceChildren();
    if (!term && !Object.keys(filters).length) {
      status.textContent = "Search by keyword or choose a filter.";
      return;
    }
    status.textContent = "Searching…";
    try {
      const path = "/pagefind/pagefind.js";
      const index: Index = await import(/* @vite-ignore */ path);
      const { results: matches } = await index.search(term || null, { filters });
      const hits = await Promise.all(matches.map((match) => match.data()));
      if (request !== id) return;
      status.textContent = hits.length
        ? hits.length + (hits.length === 1 ? " result" : " results")
        : "No matches found.";
      results.replaceChildren(...hits.map(result));
    } catch (error) {
      if (request === id)
        status.textContent = "Search index unavailable. Run pnpm review to build it locally.";
      console.error("Pagefind search failed", error);
    }
  }
  function open(): void {
    dialog.showModal();
    input.focus();
    input.select();
    void search();
  }
  input.oninput = search;
  format.onchange = topic.onchange = search;
  dialog.onkeydown = (e) => navigate(e, dialog, input);
  required<HTMLButtonElement>("button", dialog).onclick = () => dialog.close();
  required<HTMLButtonElement>("#search").onclick = open;
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dialog.open) dialog.close();
      else open();
    }
  });
}
