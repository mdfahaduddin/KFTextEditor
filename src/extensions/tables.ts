import type { Node } from "prosemirror-model";
import { TextSelection, type Command } from "prosemirror-state";
import {
  addColumnAfter, addColumnBefore, addRowAfter, addRowBefore, columnResizing, deleteColumn, deleteRow, goToNextCell,
  isInTable, mergeCells, setCellAttr, splitCell, tableEditing, tableNodes, toggleHeader,
} from "prosemirror-tables";
import type { Extension, ExtensionCommand } from "../core/extension";
import { insertBlock } from "../core/insert";
import { safeColor } from "../core/safe";
import { tablePopup } from "../ui/table-popup";
import { commandItem } from "../ui/toolbar";

/** Deletes the table around the cursor. Leaves an empty paragraph if nothing else is there. */
const deleteTable: Command = (state, dispatch) => {
  const { $head } = state.selection;
  for (let depth = $head.depth; depth > 0; depth--) {
    if ($head.node(depth).type.spec.tableRole !== "table") continue;
    if (!dispatch) return true;
    const { tr } = state;
    const [from, to] = [$head.before(depth), $head.after(depth)];
    if ($head.node(depth - 1).childCount === 1) tr.replaceWith(from, to, state.schema.nodes.paragraph.create());
    else tr.delete(from, to);
    dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(from + 1))).scrollIntoView());
    return true;
  }
  return false;
};

/** Deletes rows or columns. The engine refuses to delete all of them, and people then want the table gone. */
const deletePart =
  (part: Command): Command =>
  (state, dispatch, view) => {
    if (!dispatch) return isInTable(state);
    let done = false;
    part(state, (tr) => ((done = true), dispatch(tr)), view);
    return done || deleteTable(state, dispatch, view);
  };

const insertTable: ExtensionCommand = (args) => {
  const { rows, cols, header } = (args ?? {}) as { rows?: unknown; cols?: unknown; header?: unknown };
  const fits = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= most;
  return (state, dispatch) => {
    const { selection, schema, tr } = state;
    if (!fits(rows, 200) || !fits(cols, 50)) return false;
    if (isInTable(state) || selection.$from.parent.type.spec.code) return false;
    if (!dispatch) return true;
    const { table, table_row, table_cell, table_header } = schema.nodes;
    const node = table.create(
      null,
      Array.from({ length: rows }, (_, i) =>
        table_row.create(
          null,
          Array.from({ length: cols }, () => (header && i === 0 ? table_header : table_cell).createAndFill()!),
        ),
      ),
    );
    const after = insertBlock(tr, selection.to, node);
    if (after >= 0) tr.setSelection(TextSelection.near(tr.doc.resolve(after - node.nodeSize + 1)));
    dispatch(tr.scrollIntoView());
    return true;
  };
};

const setCellColor: ExtensionCommand = (args) => {
  const color = typeof args === "string" ? safeColor(args) : null;
  return color === null && args !== null ? () => false : setCellAttr("background", color);
};

/** Tab goes to the next cell, and from the last one to a new row. Inside a table it never leaves the editor. */
const tab: Command = (state, dispatch, view) => {
  if (!isInTable(state)) return false;
  if (goToNextCell(1)(state, dispatch, view) || !view) return true;
  addRowAfter(state, dispatch);
  goToNextCell(1)(view.state, dispatch);
  return true;
};
const shiftTab: Command = (state, dispatch, view) => {
  goToNextCell(-1)(state, dispatch, view);
  return isInTable(state);
};

/** Standard HTML for column widths. Without any, the columns share the line. */
function columns(table: Node): { style?: string; colgroup: [string, ...unknown[]][] } {
  const widths: (number | null)[] = [];
  table.firstChild!.forEach(({ attrs: { colspan, colwidth } }) => {
    for (let i = 0; i < colspan; i++) widths.push(colwidth?.[i] || null);
  });
  if (!widths.some(Boolean)) return { colgroup: [] };
  const all = widths.every(Boolean) ? widths.reduce<number>((sum, width) => sum + width!, 0) : 0;
  const cols = widths.map((width) => ["col", width ? { style: `width: ${width}px;` } : {}]);
  return { ...(all && { style: `width: ${all}px;` }), colgroup: [["colgroup", ...cols]] };
}

const cellHTML =
  (tag: string) =>
  ({ attrs: { colspan, rowspan, background } }: Node) =>
    [
      tag,
      {
        ...(colspan !== 1 && { colspan }),
        ...(rowspan !== 1 && { rowspan }),
        ...(background && { style: `background-color: ${background};` }),
      },
      0,
    ] as const;

export function tables(): Extension {
  const nodes = tableNodes({
    tableGroup: "block",
    cellContent: "block+",
    cellAttributes: {
      background: {
        default: null,
        validate: "string|null",
        getFromDOM: (dom) => safeColor(dom.getAttribute("bgcolor") ?? ""),
      },
    },
  });
  return {
    name: "tables",
    nodes: {
      table: {
        ...nodes.table,
        toDOM: (node) => {
          const { style, colgroup } = columns(node);
          return ["table", style ? { style } : {}, ...colgroup, ["tbody", 0]];
        },
      },
      table_row: nodes.table_row,
      table_cell: { ...nodes.table_cell, toDOM: cellHTML("td") },
      table_header: { ...nodes.table_header, toDOM: cellHTML("th") },
    },
    commands: () => ({
      insertTable,
      deleteTable: () => deleteTable,
      addRowBefore: () => addRowBefore,
      addRowAfter: () => addRowAfter,
      addColumnBefore: () => addColumnBefore,
      addColumnAfter: () => addColumnAfter,
      deleteRow: () => deletePart(deleteRow),
      deleteColumn: () => deletePart(deleteColumn),
      mergeCells: () => mergeCells,
      splitCell: () => splitCell,
      toggleHeaderRow: () => toggleHeader("row"),
      toggleHeaderColumn: () => toggleHeader("column"),
      setCellColor,
    }),
    keys: () => ({ Tab: tab, "Shift-Tab": shiftTab }),
    toolbar: [
      commandItem("table", "insertTable", {
        isEnabled: (editor) => isInTable(editor.view.state) || editor.can("insertTable", { rows: 1, cols: 1 }),
        isActive: (editor) => isInTable(editor.view.state),
        run: undefined,
        popup: tablePopup,
      }),
    ],
    plugins: () => [columnResizing({ cellMinWidth: 40, defaultCellMinWidth: 60 }), tableEditing()],
  };
}
