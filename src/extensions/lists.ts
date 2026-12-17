import { wrappingInputRule } from "prosemirror-inputrules";
import { Fragment, type Node, type NodeType } from "prosemirror-model";
import { liftListItem, sinkListItem, splitListItem, wrapInList } from "prosemirror-schema-list";
import { Selection, TextSelection, type Command, type EditorState, type Transaction } from "prosemirror-state";
import { blockAttrs } from "../core/block-attrs";
import { textSelection } from "../core/selection";
import { commandItem } from "../ui/toolbar";
import type { Extension } from "../core/extension";

const isList = (node: Node) => !!node.firstChild && isItem(node.firstChild);
const isItem = (node: Node) => node.type.name === "list_item" || node.type.name === "check_item";

/** The innermost list around the selection, with its position. */
export function currentList(state: EditorState): { list: Node; pos: number } | null {
  const { $from, $to } = textSelection(state);
  for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
    const list = $from.node(depth);
    if (isList(list)) return { list, pos: $from.before(depth) };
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

/**
 * Makes one list from the selected paragraphs and lists. Other blocks, such as code, stay as they are between lists.
 * If everything is already in such lists, takes the content out of them.
 */
function listFromBlocks(listType: NodeType, itemType: NodeType): Command {
  return (state, dispatch) => {
    const range = state.selection.$from.blockRange(state.selection.$to);
    if (!range) return false;
    const { parent, startIndex, endIndex, start } = range;
    const blocks = parent.content.content.slice(startIndex, endIndex);
    const fits = (node: Node) => isList(node) || itemType.contentMatch.matchType(node.type) !== null;
    if (!blocks.some(fits) || !parent.canReplaceWith(startIndex, endIndex, listType)) return false;
    if (!dispatch) return true;

    const unwrap = blocks.every((node) => !fits(node) || node.type === listType);
    const result: Node[] = [];
    let items: Node[] = [];
    const endList = () => {
      if (items.length) result.push(listType.create(null, items));
      items = [];
    };
    for (const block of blocks) {
      if (!fits(block)) {
        endList();
        result.push(block);
      } else if (unwrap) block.forEach((item) => result.push(...item.content.content));
      else if (isList(block))
        block.forEach((item) => items.push(item.type === itemType ? item : itemType.create(null, item.content)));
      else items.push(itemType.create(null, block));
    }
    endList();
    const content = Fragment.from(result);
    const tr = state.tr.replaceWith(start, range.end, content);
    const end = tr.doc.resolve(start + content.size);
    dispatch(tr.setSelection(TextSelection.between(tr.doc.resolve(start), end)).scrollIntoView());
    return true;
  };
}

/** Starts a new item, with the alignment and other settings of the line before. */
const splitItem = (type: NodeType): Command => (state, dispatch, view) => {
  const before = state.selection.$from.parent;
  const keepSettings = (tr: Transaction) => {
    const { $from } = tr.selection;
    dispatch!(tr.setNodeMarkup($from.before(), null, { ...$from.parent.attrs, ...blockAttrs.keep(before) }));
  };
  const attrs = type.name === "check_item" ? { checked: false } : undefined;
  return splitListItem(type, attrs)(state, dispatch && keepSettings, view);
};

/** Turns a list on or off, or changes the type of the list around the selection. */
export function toggleList(listType: NodeType, itemType: NodeType): Command {
  return (state, dispatch, view) => {
    if (state.selection.ranges.length > 1) return false; // several table cells
    const found = currentList(state);
    if (!found) {
      const { $from, $to } = state.selection;
      const range = $from.blockRange($to);
      const hasList = range && range.parent.content.content.slice(range.startIndex, range.endIndex).some(isList);
      const wrap = wrapInList(listType);
      return (!hasList && wrap(state) ? wrap : listFromBlocks(listType, itemType))(state, dispatch, view);
    }
    const { list, pos } = found;
    if (list.type === listType) return liftListItem(itemType)(state, dispatch, view);
    if (!dispatch) return true;

    const items: Node[] = [];
    list.forEach((item) => items.push(itemType.create(null, item.content)));
    const tr = state.tr.replaceWith(pos, pos + list.nodeSize, listType.create(null, items));
    // The new list has the same size, so positions inside it still hold.
    dispatch(tr.setSelection(Selection.fromJSON(tr.doc, state.selection.toJSON())).scrollIntoView());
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
        parseDOM: [{ tag: "ol", getAttrs: (dom) => ({ start: (dom as HTMLOListElement).start }) }],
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
      Enter: onItem(splitItem),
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
