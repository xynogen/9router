import { OPENAI_BLOCK } from "../schema/index.js";

// Text-only arrays can use string form; preserve multimodal blocks and metadata.
export function collapseTextParts(parts, { multiline = false } = {}) {
  return (multiline ? parts.length > 0 : parts.length === 1) && parts.every((p) => p.type === OPENAI_BLOCK.TEXT
    && Object.keys(p).every((key) => key === "type" || key === "text"))
    ? parts.map((p) => p.text).join("\n") : parts;
}
