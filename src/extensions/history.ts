import { history as historyPlugin, redo, undo } from "prosemirror-history";
import type { Extension } from "../core/extension";

export function history(): Extension {
  return {
    name: "history",
    commands: () => ({ undo: () => undo, redo: () => redo }),
    keys: () => ({ "Mod-z": undo, "Mod-y": redo, "Shift-Mod-z": redo }),
    plugins: () => [historyPlugin()],
  };
}
