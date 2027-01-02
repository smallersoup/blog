const install = document.querySelector("#install-app");
window.addEventListener("beforeinstallprompt", (event) => {
  if (!install) return;
  event.preventDefault();
  install.hidden = false;
  install.onclick = async () => {
    install.hidden = true;
    await event.prompt();
  };
});
if (document.documentElement.lang !== "en" && "serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", async () => {
    try {
      const initialController = navigator.serviceWorker.controller;
      const registration = await navigator.serviceWorker.register(
        "/tools/sw.js",
        {
          scope: "/tools/",
          updateViaCache: "none",
        },
      );
      const worker =
        registration.active || registration.waiting || registration.installing;
      if (!worker) return;
      if (worker.state !== "activated") {
        await new Promise((resolve, reject) => {
          function watch() {
            if (worker.state === "activated") resolve();
            else if (worker.state === "redundant") reject();
            else return;
            worker.removeEventListener("statechange", watch);
          }
          worker.addEventListener("statechange", watch);
          watch();
        });
      }
      // The first document and its imports may predate worker activation.
      if (
        !initialController ||
        initialController.scriptURL !== worker.scriptURL
      ) {
        worker.postMessage([
          location.pathname,
          ...Array.from(
            document.querySelectorAll("script[src],link[rel=stylesheet]"),
            (element) => element.src || element.href,
          ).filter((url) => url.startsWith(location.origin + "/tools/")),
          "/tools/",
          ...performance
            .getEntriesByType("resource")
            .filter((entry) =>
              entry.name.startsWith(location.origin + "/tools/"),
            )
            .map((entry) => entry.name),
        ]);
      }
    } catch {
      /* Browsing still works when storage is unavailable. */
    }
  });
}
