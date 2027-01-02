import { t } from "./locale.js";
import { diffArrays, diffChars, createTwoFilesPatch } from "./vendor/compare.mjs";

const maxLength = 1_500_000;
const maxLines = 30_000;
const budget = { timeout: 1200 };

const normalizeNewlines = (text) => text.replace(/\r\n?|\n/g, "\n");
const split = (text) => normalizeNewlines(text).match(/[^\n]*\n|[^\n]+$/g) || [];
export const inlineChanges = (left, right) => left.length + right.length <= 2400
  ? diffChars(left, right, { timeout: 50 }) : null;

function assertSize(text) {
  if (text.length > maxLength || split(text).length > maxLines) {
    throw new Error(t("每侧最多 150 万字符或 3 万行，可缩小文件范围后重试。", "Limit each side to 1.5 million characters or 30,000 lines."));
  }
}

function compareLines(left, right, comparator) {
  const changes = diffArrays(left, right, { ...budget, comparator });
  if (!changes) throw new Error(t("差异过多，已停止本次对比。请缩小对比范围。", "Too many differences to compare. Try smaller sections."));
  return changes;
}

function displayBlocks(leftLines, rightLines, comparator) {
  let leftAt = 0;
  let rightAt = 0;
  const blocks = [];
  for (const chunk of compareLines(leftLines, rightLines, comparator)) {
    const different = Boolean(chunk.added || chunk.removed);
    const last = blocks.at(-1);
    const block = different && last?.different ? last : {
      different, left: [], right: [], leftNumber: leftLines[leftAt]?.number || 1, rightNumber: rightLines[rightAt]?.number || 1,
    };
    if (block !== last) blocks.push(block);
    if (!chunk.added) {
      block.left.push(...leftLines.slice(leftAt, leftAt + chunk.count));
      leftAt += chunk.count;
    }
    if (!chunk.removed) {
      block.right.push(...rightLines.slice(rightAt, rightAt + chunk.count));
      rightAt += chunk.count;
    }
  }
  return blocks;
}

async function normalizeData(text, kind) {
  if (kind === "json") {
    const parsed = JSON.parse(text);
    return JSON.stringify(parsed, (_, value) => value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]])) : value, 2);
  }
  if (kind === "csv") {
    const { Papa } = await import("./vendor/documents.mjs");
    const delimiter = text.includes("\t") && !text.split("\n", 1)[0].includes(",") ? "\t" : ",";
    const result = Papa.parse(text, { delimiter, skipEmptyLines: "greedy" });
    if (result.errors.length) throw new Error(result.errors[0].message);
    return result.data.map((row) => JSON.stringify(row)).join("\n");
  }
  return text;
}

export async function twoWay(left, right, settings) {
  assertSize(left);
  assertSize(right);
  const [normalizedLeft, normalizedRight] = await Promise.all([
    normalizeData(left, settings.kind),
    normalizeData(right, settings.kind),
  ]);
  assertSize(normalizedLeft);
  assertSize(normalizedRight);
  function prepare(text) {
    const records = [];
    let leading = "";
    for (const [index, line] of split(text).entries()) {
      if (settings.empty && !line.trim()) {
        leading += line;
      } else {
        records.push({ line, raw: leading + line, number: index + 1 });
        leading = "";
      }
    }
    return { records, trailing: leading };
  }
  const leftInput = prepare(normalizedLeft);
  const rightInput = prepare(normalizedRight);
  function key(value) {
    const adjusted = settings.space ? value.replace(/[^\S\n]+/g, "") : value;
    return settings.ignoreCase ? adjusted.toLowerCase() : adjusted;
  }
  const blocks = displayBlocks(leftInput.records, rightInput.records, (a, b) => key(a.line) === key(b.line));
  if (leftInput.trailing || rightInput.trailing) {
    blocks.push({ different: false, left: [], right: [], trailing: leftInput.trailing, context: false });
  }
  return blocks;
}

function edits(base, side) {
  const changes = compareLines(base, side);
  let index = 0;
  let pending;
  const spans = [];
  for (const change of changes) {
    if (!change.added && !change.removed) {
      index += change.count;
      pending = undefined;
      continue;
    }
    if (!pending) {
      pending = { start: index, end: index, lines: [] };
      spans.push(pending);
    }
    if (change.added) pending.lines.push(...change.value);
    else {
      index += change.count;
      pending.end = index;
    }
  }
  return spans.flatMap((span) => {
    const removed = span.end - span.start;
    if (removed < 2 || removed !== span.lines.length) return [span];
    return span.lines.map((line, index) => ({
      start: span.start + index,
      end: span.start + index + 1,
      lines: [line],
    }));
  });
}

function applyEdits(base, spans, start, end) {
  let last = start;
  const parts = [];
  for (const span of spans) {
    parts.push(base.slice(last, span.start).join(""), span.lines.join(""));
    last = span.end;
  }
  parts.push(base.slice(last, end).join(""));
  return parts.join("");
}

export function threeWay(baseText, leftText, rightText) {
  for (const text of [baseText, leftText, rightText]) assertSize(text);
  const base = split(baseText);
  const all = [
    ...edits(base, split(leftText)).map((span) => ({ ...span, side: "left" })),
    ...edits(base, split(rightText)).map((span) => ({ ...span, side: "right" })),
  ].sort((a, b) => a.start - b.start || a.end - b.end);
  const groups = [];
  for (const span of all) {
    const last = groups.at(-1);
    const bothInsert = last && last.start === last.end && span.start === span.end && last.start === span.start;
    if (last && (span.start < last.end || bothInsert)) {
      last.end = Math.max(last.end, span.end);
      last[span.side].push(span);
    } else {
      const group = { start: span.start, end: span.end, left: [], right: [] };
      group[span.side].push(span);
      groups.push(group);
    }
  }
  const output = [];
  let previous = 0;
  for (const group of groups) {
    const { start, end } = group;
    if (start > previous) output.push({ text: base.slice(previous, start).join("") });
    const common = base.slice(start, end).join("");
    const left = applyEdits(base, group.left, start, end);
    const right = applyEdits(base, group.right, start, end);
    if (left === right || right === common) output.push({ text: left });
    else if (left === common) output.push({ text: right });
    else output.push({ conflict: true, left, right, common, line: start + 1 });
    previous = end;
  }
  if (previous < base.length) output.push({ text: base.slice(previous).join("") });
  return output;
}

export function patch(left, right, leftName, rightName) {
  assertSize(left);
  assertSize(right);
  const name = (value) => value.replace(/[\t\r\n]/g, "_");
  const result = createTwoFilesPatch(name(leftName), name(rightName),
    normalizeNewlines(left), normalizeNewlines(right), "", "", budget);
  if (result === undefined) throw new Error(t("差异过多，无法生成补丁。", "Too many differences to create a patch."));
  return result;
}
