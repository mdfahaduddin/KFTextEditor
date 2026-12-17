import { history as historyPlugin, redo, undo } from "prosemirror-history";
import { undoInputRule } from "prosemirror-inputrules";
import { chainCommands } from "prosemirror-commands";
import { commandItem } from "../ui/toolbar";
import type { Extension } from "../core/extension";

/** Right after a typing shortcut such as "## ", undo first brings back the typed text. */
const undoTyped = chainCommands(undoInputRule, undo);

export function history(): Extension {
  return {
    name: "history",
    commands: () => ({ undo: () => undoTyped, redo: () => redo }),
    keys: () => ({ "Mod-z": undoTyped, Backspace: undoInputRule, "Mod-y": redo, "Shift-Mod-z": redo }),
    plugins: () => [historyPlugin()],
    toolbar: [commandItem("undo", "undo", { shortcut: "Mod-Z" }), commandItem("redo", "redo", { shortcut: "Mod-Y" })],
  };
}
