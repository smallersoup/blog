/*! Includes web-vitals 5.1.0, Apache-2.0. See /js/web-vitals.LICENSE.txt. */
import { onCLS, onFCP, onINP, onLCP, onTTFB } from "./web-vitals.js";

// Umami can load after the first paints. Keep only the rating names in
// memory while waiting. Its existing tracker excludes URL queries and fragments.
const pending = new Set();
const reported = new Map();

function flush() {
  if (typeof window.umami?.track !== "function") return;
  for (const event of pending) {
    pending.delete(event);
    try {
      Promise.resolve(window.umami.track(event)).catch(() => {});
    } catch {
      // A blocked tracker must never break interactions or navigation.
    }
  }
}

function report({ name, rating, id }, kind = "vital") {
  // CLS and INP may change after another visibility transition. Count the
  // first report once. A back/forward-cache restore gets fresh metric IDs.
  const key = `${kind}-${name.toLowerCase()}`;
  if (reported.get(key) === id) return;
  reported.set(key, id);
  pending.add(`${key}-${rating}`);
  flush();
}

// A navigation may interrupt requests issued on hide. Separate in-page
// snapshots from the normal ratings; never infer a grade from missing entries.
const latest = new Map();
let timer;
let waitingForInput = false;

function observeChange({ name, rating, id }) {
  latest.set(name, { name, rating, id });
  if (name === "INP" && waitingForInput) {
    waitingForInput = false;
    timer = setTimeout(() => snapshot("INP"), 1000);
  }
}

function snapshot(name) {
  if (document.visibilityState === "visible" && latest.has(name))
    report(latest.get(name), "snapshot");
}

document.querySelector('script[data-id="umami-script"]')?.addEventListener("load", flush, { once: true });
onCLS(observeChange, { reportAllChanges: true });
onINP(observeChange, { reportAllChanges: true });
onFCP((metric) => {
  report(metric);
  if (document.visibilityState !== "visible") return;
  timer = setTimeout(() => {
    snapshot("CLS");
    snapshot("INP");
    waitingForInput = !latest.has("INP");
  }, 10000);
});
onLCP(report);
onTTFB(report);

// web-vitals drains pending entries in the window capture phase. Read them
// on document afterwards, including interactions still awaiting idle time.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") return;
  clearTimeout(timer);
  waitingForInput = false;
  for (const metric of latest.values()) report(metric);
  latest.clear();
}, true);
