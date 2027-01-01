// Keep the original form and previews mounted when the workspace changes size.
export function mountFullscreen(button, workspace = document.querySelector("main"), onResize) {
  if (!button) return;
  const label = button.querySelector("span");
  const enter = label.textContent;
  let previousY;

  function expand(active) {
    if (active) previousY = window.scrollY;
    workspace.classList.toggle("expanded", active);
    button.setAttribute("aria-pressed", String(active));
    label.textContent = active ? button.dataset.exit : enter;
    window.scrollTo(0, active ? 0 : previousY);
    if (!active) button.focus({ preventScroll: true });
    onResize?.();
  }

  button.hidden = false;
  button.addEventListener("click", () => expand(!workspace.classList.contains("expanded")));
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (!workspace.classList.contains("expanded") || document.querySelector("dialog[open], #choice-menu:not([hidden])")) return;
    event.preventDefault();
    expand(false);
  });
}
