import { maxIndent } from "../core/block-attrs";
import type { Extension } from "../core/extension";
import { updateBlocks } from "./blocks";

export function indent(): Extension {
  const change = (by: number) =>
    updateBlocks("indent", (current) => {
      const next = (current as number) + by;
      return next < 0 || next > maxIndent ? undefined : next;
    });
  return { name: "indent", commands: () => ({ indent: () => change(1), outdent: () => change(-1) }) };
}
