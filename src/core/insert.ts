import type { Node } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";

/** Makes sure text can follow `block`, which `tr` has just inserted. Returns the position after it, or -1. */
export function textAfter(tr: Transaction, block: Node): number {
  let after = -1;
  tr.doc.descendants((node, pos) => {
    if (node === block) after = pos + node.nodeSize;
    return after < 0;
  });
  if (after >= 0) addText(tr, after);
  return after;
}

/** Adds an empty paragraph at `pos` unless there is text. */
export function addText(tr: Transaction, pos: number): void {
  if (!tr.doc.resolve(pos).nodeAfter?.isTextblock) tr.insert(pos, tr.doc.type.schema.nodes.paragraph.create());
}

/** Inserts a block at `pos`: in place of an empty paragraph, or between blocks, splitting text if needed. */
export function insertBlock(tr: Transaction, pos: number, block: Node): number {
  const $pos = tr.doc.resolve(pos);
  const at = $pos.parent.type.spec.code ? $pos.after() : pos;
  tr.replaceRangeWith(at, at, block);
  return textAfter(tr, block);
}
