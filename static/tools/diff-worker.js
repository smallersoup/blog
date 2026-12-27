import { patch, threeWay, twoWay } from "./diff-engine.js";

self.onmessage = async ({ data }) => {
  try {
    const { kind, left, right, base, settings, names } = data;
    let result;
    if (kind === "merge") result = threeWay(base, left, right);
    else if (kind === "patch") result = patch(left, right, ...names);
    else result = await twoWay(left, right, settings);
    postMessage({ result });
  } catch (error) {
    postMessage({ error: error.message });
  }
};
