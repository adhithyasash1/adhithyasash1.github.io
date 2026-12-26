import { dayLabel, shade } from "./activity";
import { required } from "./dom";

const root = required("#activity");
const cells = Array.from(root.querySelectorAll<HTMLButtonElement>(".days button"));
const filters = root.querySelectorAll<HTMLButtonElement>("[data-account]");
const scroll = required(".scroll", root);
const day = required("#day", root);
const range = day.textContent;
const total = required("#total", root);
const overlap = required("#overlap", root);
const moves: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
let current = cells.length - 1;

function describe(index: number): void {
  day.textContent = cells[index].getAttribute("aria-label");
}

function select(index: number): void {
  cells[current].tabIndex = -1;
  cells[current].removeAttribute("data-selected");
  current = index;
  cells[current].tabIndex = 0;
  cells[current].setAttribute("data-selected", "");
  describe(index);
}

function navigate(event: KeyboardEvent): void {
  const step = moves[event.key];
  if (!step) return;
  event.preventDefault();
  const index = Math.min(cells.length - 1, Math.max(0, current + step));
  cells[index].focus({ preventScroll: true });
  cells[index].scrollIntoView({ block: "nearest", inline: "nearest" });
}

function count(cell: HTMLButtonElement, account: string | undefined): number {
  const personal = Number(cell.dataset.personal);
  const work = Number(cell.dataset.work);
  return account === "personal" ? personal : account === "work" ? work : personal + work;
}

function filter(button: HTMLButtonElement): void {
  const account = button.dataset.account;
  for (const other of filters) other.setAttribute("aria-pressed", String(other === button));
  let sum = 0;
  for (const cell of cells) {
    const n = count(cell, account);
    sum += n;
    cell.dataset.level = String(shade(n));
    cell.setAttribute("aria-label", dayLabel(cell.dataset.date ?? "", n));
  }
  day.textContent = range;
  cells[current].removeAttribute("data-selected");
  total.textContent = `${sum.toLocaleString("en-US")} contribution${sum === 1 ? "" : "s"}`;
  overlap.hidden = account !== "all";
}

for (const button of filters) button.onclick = () => filter(button);
cells.forEach((cell, i) => {
  cell.onfocus = () => select(i);
  cell.onclick = () => select(i);
  cell.onkeydown = navigate;
  cell.onpointerenter = () => describe(i);
});
required(".days", root).onpointerleave = () => {
  day.textContent = cells[current].hasAttribute("data-selected")
    ? cells[current].getAttribute("aria-label")
    : range;
};
scroll.scrollLeft = scroll.scrollWidth;
