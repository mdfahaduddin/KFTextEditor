import { Plugin } from "prosemirror-state";
import type { Extension } from "../core/extension";
import { readSpacesIn } from "../core/html";
import { cleanPastedHTML } from "../paste/clean";

/** Cleans what is pasted or dropped from Word, Excel, Google Docs and web pages. */
export function paste(): Extension {
  return {
    name: "paste",
    plugins: () => [
      new Plugin({
        props: {
          transformPastedHTML: cleanPastedHTML,
          transformPasted: (slice, _view, plain) => (plain ? slice : readSpacesIn(slice)),
        },
      }),
    ],
  };
}
