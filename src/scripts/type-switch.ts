// Prototype typography switcher: toggles html[data-type] across four self-hosted
// December 2026 font pairings and notifies the dithered hero so its sky veil
// and landmark pins recalculate to the active typeface.

const VALID = new Set(["pixel", "editorial", "departure", "atlas"]);
const KEY = "na-alt-type";

function initialType(): string {
  const q = new URLSearchParams(location.search).get("font");
  if (q && VALID.has(q)) return q;
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved && VALID.has(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return document.documentElement.dataset.type || "pixel";
}

function applyType(next: string, syncUrl = false) {
  if (!VALID.has(next)) return;
  document.documentElement.dataset.type = next;
  try {
    sessionStorage.setItem(KEY, next);
  } catch {
    // ignore
  }
  document.querySelectorAll<HTMLButtonElement>(".type-dock button[data-font]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.font === next ? "true" : "false");
  });
  if (syncUrl) {
    const url = new URL(location.href);
    url.searchParams.set("font", next);
    history.replaceState(null, "", url);
  }
  document.fonts.ready.then(() => {
    window.dispatchEvent(new CustomEvent("na:typechange", { detail: next }));
  });
}

const dock = document.getElementById("type-dock");
if (dock) {
  applyType(initialType(), false);
  dock.addEventListener("click", (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("button[data-font]");
    if (!btn?.dataset.font) return;
    applyType(btn.dataset.font, true);
  });
}
