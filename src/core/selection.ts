import { GapCursor } from "prosemirror-gapcursor";
import type { Node } from "prosemirror-model";
import {
  AllSelection, NodeSelection, TextSelection, type Command, type EditorState, type Selection,
} from "prosemirror-state";

/** The selection, but Ctrl+A, which selects the document itself, becomes a selection of all its text. */
export function textSelection({ selection, doc }: EditorState): Selection {
  if (!(selection instanceof AllSelection)) return selection;
  return TextSelection.between(doc.resolve(0), doc.resolve(doc.content.size));
}

/** Makes a command work after Ctrl+A the way it does on selected text. */
export const onText =
  (command: Command): Command =>
  (state, dispatch, view) => {
    const selection = textSelection(state);
    const same = selection === state.selection;
    return command(same ? state : state.apply(state.tr.setSelection(selection)), dispatch, view);
  };

/** The selected node, if it is of this type. */
export function selectedNode({ selection }: EditorState, type: string): Node | null {
  return selection instanceof NodeSelection && selection.node.type.name === type ? selection.node : null;
}

/**
 * A cursor at the first text, or at the end of a document without any. ProseMirror's own default may select an
 * image at the top, and then the first typed letter replaces it.
 */
export const startCursor = (doc: Node): Selection =>
  TextSelection.findFrom(doc.resolve(0), 1, true) ?? new GapCursor(doc.resolve(doc.content.size));
