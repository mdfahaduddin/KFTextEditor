import { Fragment, type Node } from "prosemirror-model";
import { EditorState, Plugin, TextSelection, type Transaction } from "prosemirror-state";
import {
  CellSelection, TableMap, __clipCells, __insertCells, __pastedCells, columnResizing, columnResizingPluginKey,
  isInTable, mergeCells, selectionCell, tableEditing, updateColumnsOnResize,
} from "prosemirror-tables";
import type { EditorView } from "prosemirror-view";

type Cells = NonNullable<ReturnType<typeof __pastedCells>>;
const defaultWidth = 60;

/** If the last cell spans rows, splits it into single rows. Returns its size, to merge it again later. */
function splitLastCell(cells: Cells, table: Node): { cells: Cells; rowspan: number; colspan: number } | null {
  const { table_row, table_cell } = table.type.schema.nodes;
  const whole = table.type.create(null, cells.rows.map((row) => table_row.create(null, row)));
  const map = TableMap.get(whole);
  const pos = map.map[map.map.length - 1];
  const last = whole.nodeAt(pos);
  if (!last || last.attrs.rowspan === 1) return null;
  const { rowspan, colspan } = last.attrs as { rowspan: number; colspan: number };
  const { top } = map.findCell(pos);
  const rows = cells.rows.map((row, i) => {
    if (i < top) return row;
    if (i === top) return row.replaceChild(row.childCount - 1, last.type.create({ ...last.attrs, rowspan: 1 }, last.content));
    return row.append(Fragment.from(Array.from({ length: colspan }, () => table_cell.createAndFill()!)));
  });
  return { cells: { ...cells, rows }, rowspan, colspan };
}

/** Splits the cells in some columns that reach from above a row into it. */
function splitAbove(tr: Transaction, start: number, row: number, left: number, right: number): void {
  const table = tr.doc.nodeAt(start - 1)!;
  const map = TableMap.get(table);
  if (row === 0 || row >= map.height) return;
  const before = tr.mapping.maps.length;
  for (let column = left; column < Math.min(right, map.width); column++) {
    const pos = map.map[row * map.width + column];
    if (map.map[(row - 1) * map.width + column] !== pos) continue;
    const cell = table.nodeAt(pos)!;
    const rect = map.findCell(pos);
    const at = (place: number) => tr.mapping.slice(before).map(start + place);
    tr.setNodeMarkup(at(pos), null, { ...cell.attrs, rowspan: row - rect.top });
    const rest = cell.type.createAndFill({ ...cell.attrs, rowspan: rect.bottom - row })!;
    tr.insert(at(map.positionAt(row, rect.left, table)), rest);
    column = rect.right - 1;
  }
}

/**
 * Pastes cells into a table. The engine does most of it, but it puts cells in the wrong place when a cell there
 * has to be split into rows, and throws when the last pasted cell spans several rows.
 */
const pasteCells = new Plugin({
  props: {
    handlePaste(view, _event, slice) {
      const { state } = view;
      if (!isInTable(state)) return false;
      const pasted = __pastedCells(slice);
      if (!pasted) return false;
      const $cell = selectionCell(state);
      const table = $cell.node(-1);
      const start = $cell.start(-1);
      const map = TableMap.get(table);
      const { selection, tr } = state;
      const several = selection instanceof CellSelection;
      const rect = several
        ? map.rectBetween(selection.$anchorCell.pos - start, selection.$headCell.pos - start)
        : map.findCell($cell.pos - start);
      const fitting = several ? __clipCells(pasted, rect.right - rect.left, rect.bottom - rect.top) : pasted;
      const split = splitLastCell(fitting, table);
      const [bottom, right] = [rect.top + fitting.height, rect.left + fitting.width];

      splitAbove(tr, start, rect.top, rect.left, right);
      splitAbove(tr, start, bottom, rect.left, right);
      const add = (made: Transaction) => made.steps.forEach((step) => tr.step(step));
      __insertCells(EditorState.create({ doc: tr.doc }), add, start, rect, split?.cells ?? fitting);
      const after = TableMap.get(tr.doc.nodeAt(start - 1)!);
      const at = (row: number, column: number) => start + after.map[row * after.width + column];
      let last = at(bottom - 1, right - 1);
      if (split) {
        const first = at(bottom - split.rowspan, right - split.colspan);
        mergeCells(EditorState.create({ doc: tr.doc, selection: CellSelection.create(tr.doc, first, last) }), add);
        last = first;
      }
      tr.setSelection(CellSelection.create(tr.doc, at(rect.top, rect.left), last));
      view.dispatch(tr.scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"));
      return true;
    },
  },
});

/** Shows the saved widths of the table around a cell again. */
function resetWidths(view: EditorView, cell: number): void {
  const $cell = view.state.doc.resolve(cell);
  const dom = view.nodeDOM($cell.before(-1)) as HTMLElement | null;
  const table = dom?.querySelector("table");
  if (table) updateColumnsOnResize($cell.node(-1), table.querySelector("colgroup")!, table, defaultWidth);
}

/** Without this, a click on the border of a column, with no dragging, would already fix its width and not place the cursor. */
const ignoreBorderClicks = new Plugin({
  props: {
    handleDOMEvents: {
      mousedown(view, { clientX }) {
        if (!view.editable) return false;
        const handle = columnResizingPluginKey.getState(view.state)?.activeHandle ?? -1;
        if (handle < 0) return false;
        const stop = (event: MouseEvent) => {
          if (Math.abs(event.clientX - clientX) > 2 || view.isDestroyed) return;
          const { tr } = view.state;
          const place = view.posAtCoords({ left: event.clientX, top: event.clientY });
          if (place) tr.setSelection(TextSelection.near(tr.doc.resolve(place.pos)));
          view.dispatch(tr.setMeta(columnResizingPluginKey, { setDragging: null }));
          view.focus();
          resetWidths(view, handle);
        };
        // Runs before the engine's own listener, which then finds no dragging to finish.
        window.addEventListener("mouseup", stop, { once: true, capture: true });
        return false;
      },
    },
  },
});

export const tablePlugins = (): Plugin[] => [
  ignoreBorderClicks,
  columnResizing({ cellMinWidth: 40, defaultCellMinWidth: defaultWidth }),
  pasteCells,
  tableEditing(),
];
