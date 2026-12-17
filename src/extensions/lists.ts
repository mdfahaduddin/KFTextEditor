import { wrappingInputRule } from "prosemirror-inputrules";
import type { Node, NodeType } from "prosemirror-model";
import { liftListItem, sinkListItem, splitListItem, wrapInList } from "prosemirror-schema-list";
import { TextSelection, type Command, type EditorState } from "prosemirror-state";
import { commandItem } from "../ui/toolbar";
import type { Extension } from "../core/extension";

const isItem = (node: Node) => node.type.name === "list_item" || node.type.name === "check_item";

/** The innermost list around the selection, with its position. */
export function currentList({ selection: { $from, $to } }: EditorState): { list: Node; pos: number } | null {
  for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
    const list = $from.node(depth);
    if (list.firstChild && isItem(list.firstChild)) return { list, pos: $from.before(depth) };
  }
  return null;
}

/** Runs a command made for the type of list item around the selection. False outside lists. */
export function onItem(make: (itemType: NodeType) => Command): Command {
  return (state, dispatch, view) => {
    const found = currentList(state);
    return !!found && make(found.list.firstChild!.type)(state, dispatch, view);
  };
}

/** Turns a list on or off, or changes the type of the list around the selection. */
export function toggleList(listType: NodeType, itemType: NodeType): Command {
  return (state, dispatch, view) => {
    const found = currentList(state);
    if (!found) return wrapInList(listType)(state, dispatch, view);
    const { list, pos } = found;
    if (list.type === listType) return liftListItem(itemType)(state, dispatch, view);

    const items: Node[] = [];
    list.forEach((item) => items.push(itemType.create(null, item.content)));
    const { anchor, head } = state.selection;
    const tr = state.tr.replaceWith(pos, pos + list.nodeSize, listType.create(null, items));
    // The new list has the same size, so positions inside it still hold.
    dispatch?.(tr.setSelection(TextSelection.create(tr.doc, anchor, head)).scrollIntoView());
    return true;
  };
}

/** Nests or lifts list items. Inside a list it always handles the key, so Tab does not jump out of the text. */
const tab = (make: (itemType: NodeType) => Command): Command =>
  onItem((itemType) => (state, dispatch, view) => {
    make(itemType)(state, dispatch, view);
    return true;
  });

export function lists(): Extension {
  return {
    name: "lists",
    nodes: {
      bullet_list: {
        content: "list_item+",
        group: "block",
        parseDOM: [{ tag: "ul" }],
        toDOM: () => ["ul", 0],
      },
      ordered_list: {
        attrs: { start: { default: 1, validate: "number" } },
        content: "list_item+",
        group: "block",
        parseDOM: [{ tag: "ol", getAttrs: (dom) => ({ start: (dom as HTMLOListElement).start || 1 }) }],
        toDOM: ({ attrs }) => ["ol", attrs.start === 1 ? {} : { start: attrs.start }, 0],
      },
      list_item: {
        content: "(paragraph | heading) block*",
        defining: true,
        parseDOM: [{ tag: "li" }],
        toDOM: () => ["li", 0],
      },
    },
    commands: ({ schema: { nodes } }) => ({
      toggleBulletList: () => toggleList(nodes.bullet_list, nodes.list_item),
      toggleOrderedList: () => toggleList(nodes.ordered_list, nodes.list_item),
    }),
    keys: ({ schema: { nodes } }) => ({
      "Mod-Shift-8": toggleList(nodes.bullet_list, nodes.list_item),
      "Mod-Shift-7": toggleList(nodes.ordered_list, nodes.list_item),
      Enter: onItem((type) => splitListItem(type, type.name === "check_item" ? { checked: false } : undefined)),
      Tab: tab(sinkListItem),
      "Shift-Tab": tab(liftListItem),
    }),
    toolbar: [
      commandItem("bulletList", "toggleBulletList", {
        shortcut: "Mod-Shift-8",
        isActive: (editor) => currentList(editor.view.state)?.list.type.name === "bullet_list",
      }),
      commandItem("orderedList", "toggleOrderedList", {
        shortcut: "Mod-Shift-7",
        isActive: (editor) => currentList(editor.view.state)?.list.type.name === "ordered_list",
      }),
    ],
    inputRules: ({ schema: { nodes } }) => [
      wrappingInputRule(/^\s*[-*]\s$/, nodes.bullet_list),
      wrappingInputRule(
        /^(\d{1,9})\.\s$/,
        nodes.ordered_list,
        (match) => ({ start: Number(match[1]) }),
        (match, before) => before.childCount + before.attrs.start === Number(match[1]),
      ),
    ],
  };
}
