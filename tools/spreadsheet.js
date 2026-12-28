import { byId, status, copyText, downloadFile } from "./common.js";

const field = byId("spreadsheet-data");
const file = byId("spreadsheet-file");
const message = byId("spreadsheet-status");
const excel = () => import("./vendor/excel.mjs");
let revision = 0;

field.addEventListener("input", () => { revision++; });
file.addEventListener("change", async () => {
  const item = file.files[0];
  file.value = "";
  if (!item) return;
  const current = ++revision;
  status(message, "正在读取工作表…");
  try {
    if (item.size > 10_000_000) throw new Error("XLSX 文件最多 10 MB。");
    const { readSheet } = await excel();
    const rows = await readSheet(item);
    if (current !== revision) return;
    field.value = JSON.stringify(rows, null, 2);
    window.trackToolEvent?.("tool-convert");
    status(message, `已读取 ${rows.length} 行。`);
  } catch (error) {
    if (current === revision) status(message, error.message, true);
  }
});

byId("spreadsheet-export").addEventListener("click", async () => {
  try {
    const rows = JSON.parse(field.value);
    if (!Array.isArray(rows) || !rows.length) throw new Error("请输入二维数组或对象数组。");
    let table = rows;
    if (!rows.every(Array.isArray)) {
      if (!rows.every((row) => row && typeof row === "object" && !Array.isArray(row))) {
        throw new Error("各行需要统一为数组或对象。");
      }
      const columns = [...new Set(rows.flatMap(Object.keys))];
      table = [columns, ...rows.map((row) => columns.map((name) => Object.hasOwn(row, name) ? row[name] : null))];
    }
    const cells = table.map((row) => row.map((value) => value == null
      ? null : { value: typeof value === "object" ? JSON.stringify(value) : value }));
    const { writeExcelFile } = await excel();
    await writeExcelFile(cells).toFile("表格.xlsx");
    window.trackToolEvent?.("tool-convert");
    window.trackToolEvent?.("tool-download");
    status(message, "已生成 XLSX。");
  } catch (error) {
    status(message, error.message, true);
  }
});

byId("spreadsheet-copy").addEventListener("click", async () => {
  try {
    await copyText(field.value);
    status(message, "已复制 JSON。");
  } catch (error) {
    status(message, error.message, true);
  }
});
byId("spreadsheet-save").addEventListener("click", () => {
  if (field.value) downloadFile(field.value, "表格.json", "application/json");
});
byId("spreadsheet").hidden = false;
