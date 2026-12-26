import { required } from "./dom";
const progress = required<HTMLElement>(".progress");
const article = required<HTMLElement>(".prose");
const read = document.querySelector(".read");
const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".toc a"));
const headings = links.map((a) => required(`#${CSS.escape(decodeURIComponent(a.hash.slice(1)))}`));
const contents = document.querySelector("aside details");
const narrow = matchMedia("(max-width: 900px)");

function responsive(): void {
  contents?.toggleAttribute("open", !narrow.matches);
}
responsive();
narrow.addEventListener("change", responsive);
for (const link of links) {
  link.addEventListener("click", () => {
    if (narrow.matches) contents?.removeAttribute("open");
  });
}

function updateProgress(): void {
  const distance = article.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
  const fraction = distance <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / distance));
  progress.style.transform = `scaleX(${fraction})`;
  if (!read) return;
  read.textContent = `${Math.round(fraction * 100)}% read`;
  const active = headings.filter((h) => h.getBoundingClientRect().top < 95).length - 1;
  links.forEach((link, i) => {
    if (i === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);
new ResizeObserver(updateProgress).observe(article);
updateProgress();

function copyAction(button: HTMLButtonElement, value: string): void {
  const label = button.textContent;
  button.setAttribute("aria-live", "polite");
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = "Copied!";
    } catch {
      button.textContent = "Copy failed";
    }
    window.setTimeout(() => {
      button.textContent = label;
    }, 2000);
  };
}
copyAction(required<HTMLButtonElement>("#copy-link"), location.origin + location.pathname);
for (const block of article.querySelectorAll("pre")) {
  const button = document.createElement("button");
  button.textContent = "Copy code";
  button.dataset.pagefindIgnore = "";
  button.className = "copy-code";
  copyAction(button, block.textContent || "");
  block.before(button);
}
