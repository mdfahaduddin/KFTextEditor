import type { ResolvedPos } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { textSelection } from "./selection";

const role = ($pos: ResolvedPos, depth: number): string | undefined => $pos.node(depth).type.spec.tableRole;

/**
 * The state as table commands should see it, or null when the selection is not inside one table. A selection of
 * text from one cell to another, which Ctrl+A makes, becomes a selection of the cells.
 */
export function inTable(state: EditorState): EditorState | null {
  const selection = textSelection(state);
  if (selection instanceof CellSelection) return state;
  const { $from, $to } = selection;
  let depth = $from.sharedDepth($to.pos);
  while (depth > 0 && !role($from, depth)) depth--;
  if (depth === 0) return null;
  if (role($from, depth) !== "table" && role($from, depth) !== "row") return state; // within one cell
  const cellDepth = depth + (role($from, depth) === "table" ? 2 : 1);
  if ($from.depth < cellDepth || $to.depth < cellDepth) return null;
  const cells = CellSelection.create(state.doc, $from.before(cellDepth), $to.before(cellDepth));
  return Object.create(state, { selection: { value: cells } });
}

export const onTable =
  (command: Command): Command =>
  (state, dispatch, view) => {
    const inside = inTable(state);
    return !!inside && command(inside, dispatch, view);
  };
