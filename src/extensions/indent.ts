import { liftListItem, sinkListItem } from "prosemirror-schema-list";
import type { Command } from "prosemirror-state";
import { maxIndent } from "../core/block-attrs";
import { commandItem } from "../ui/toolbar";
import type { Extension } from "../core/extension";
import { updateBlocks } from "./blocks";
import { currentList, onItem } from "./lists";

const margin = (by: number) =>
  updateBlocks("indent", (current) => {
    const next = (current as number) + by;
    return next < 0 || next > maxIndent ? undefined : next;
  });

/** Lists nest and lift. Other blocks change their margin. */
const inListOr =
  (list: Command, other: Command): Command =>
  (state, dispatch, view) =>
    (currentList(state) ? list : other)(state, dispatch, view);

export function indent(): Extension {
  return {
    name: "indent",
    commands: () => ({
      indent: () => inListOr(onItem(sinkListItem), margin(1)),
      outdent: () => inListOr(onItem(liftListItem), margin(-1)),
    }),
    toolbar: [commandItem("outdent", "outdent"), commandItem("indent", "indent")],
  };
}
