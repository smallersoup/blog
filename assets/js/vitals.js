/*! Includes web-vitals 5.1.0, Apache-2.0. See /js/web-vitals.LICENSE.txt. */
import { onCLS, onFCP, onINP, onLCP, onTTFB } from "./web-vitals.js";

// Umami can load after the first paints. Keep only the five rating names in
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

function report({ name, rating, id }) {
  // CLS and INP may change after another visibility transition. Count the
  // first report once. A back/forward-cache restore gets fresh metric IDs.
  if (reported.get(name) === id) return;
  reported.set(name, id);
  pending.add(`vital-${name.toLowerCase()}-${rating}`);
  flush();
}

document.querySelector('script[data-id="umami-script"]')?.addEventListener("load", flush, { once: true });
for (const observe of [onCLS, onFCP, onINP, onLCP, onTTFB]) {
  observe(report);
}
