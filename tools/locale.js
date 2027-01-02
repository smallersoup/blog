// Match the page language even when the browser prefers another locale.
// Module workers get the same language through WorkerOptions.name.
export const en = (globalThis.document?.documentElement.lang ?? globalThis.name) === "en";

// Numbered slots allow each language to place values in its own order.
// Only interpolate the message itself, never the contents of user input.
export function t(zh, english, ...values) {
  const message = en ? english : zh;
  return values.length ? message.replace(/\{(\d+)\}/g, (_, i) => values[i - 1]) : message;
}
