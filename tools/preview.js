import { t } from "./locale.js";
import { byId, downloadFile } from "./common.js";
import { framedHtml } from "./conversions.js";

const form = byId("web-preview");
function code() {
  const html = byId("preview-html").value;
  const css = byId("preview-css").value.replace(/<\/style/gi, "<\\/style");
  const script = byId("preview-script").value.replace(/<\/script/gi, "<\\/script");
  return `<style>${css}</style>\n${html}\n<script>${script}</script>`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  byId("web-preview-result").replaceChildren(framedHtml(code(), true));
});
byId("preview-download").addEventListener("click", () => {
  downloadFile('<!doctype html><meta charset="utf-8">\n' + code(), t("预览.html", "preview.html"), "text/html");
});
form.hidden = false;
