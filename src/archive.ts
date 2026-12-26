import { required } from "./dom";
export function initArchive(select: HTMLSelectElement): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-format]");
  const items = document.querySelectorAll<HTMLLIElement>("#archive li");
  function filter(): void {
    const params = new URLSearchParams(location.search);
    const type =
      Array.from(buttons).find((b) => b.dataset.format === params.get("type"))?.dataset.format ||
      "";
    select.value = params.get("topic") || "";
    if (select.selectedIndex < 0) select.selectedIndex = 0;
    required("#chosen").textContent = select.selectedOptions[0].text;
    for (const btn of buttons)
      btn.setAttribute("aria-pressed", String(btn.dataset.format === type));
    let count = 0;
    for (const item of items) {
      item.hidden = !matches(item, type, select.value);
      if (!item.hidden) count++;
    }
    required("#count").textContent = `${count} posts`;
    required<HTMLElement>("#none").hidden = count > 0;
  }
  function change(key: string, value: string): void {
    const url = new URL(location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    history.pushState(null, "", url);
    filter();
  }
  for (const btn of buttons) btn.onclick = () => change("type", btn.dataset.format || "");
  select.onchange = () => change("topic", select.value);
  for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-topic]")) {
    link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      change("topic", select.value === link.dataset.topic ? "" : link.dataset.topic || "");
    };
  }
  window.addEventListener("popstate", filter);
  filter();
}

function matches(item: HTMLLIElement, type: string, topic: string): boolean {
  const tags: string[] = JSON.parse(item.dataset.topics || "[]");
  return (!type || item.dataset.type === type) && (!topic || tags.includes(topic));
}
