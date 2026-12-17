import { baseKeymap } from "prosemirror-commands";
import { dropCursor } from "prosemirror-dropcursor";
import { gapCursor } from "prosemirror-gapcursor";
import { keymap } from "prosemirror-keymap";
import type { Schema } from "prosemirror-model";
import { EditorState, type Plugin, type Transaction } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { defaultExtensions } from "../extensions";
import { placeholderPlugin } from "../extensions/placeholder";
import { combineExtensions, type Extension, type ExtensionCommand } from "./extension";
import { isEmptyDocument, modelParser, parseHTML, serializeHTML } from "./html";

export interface EditorOptions {
  /** The editor adds one child, `div.kf`, to this element. */
  element: HTMLElement;
  content?: string;
  /** Added after the built-in features. */
  extensions?: Extension[];
  placeholder?: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  /** A number means px. */
  minHeight?: number | string;
  /** Content scrolls past this height. A number means px. */
  maxHeight?: number | string;
  /** Called after user changes and `run()`, never on mount or from `setHTML()`. */
  onChange?(html: string): void;
  onError?(error: Error): void;
}

const cssSize = (value: number | string | undefined) =>
  value === undefined ? "" : typeof value === "number" ? `${value}px` : value;

export class Editor {
  readonly root: HTMLElement;
  readonly view: EditorView;
  readonly schema: Schema;
  private readonly commands: Record<string, ExtensionCommand>;
  private readonly plugins: Plugin[];
  private readonly listeners = new Set<() => void>();
  private placeholder: string;
  private readOnly: boolean;

  constructor(private readonly options: EditorOptions) {
    const combined = combineExtensions([...defaultExtensions(), ...(options.extensions ?? [])]);
    this.schema = combined.schema;
    this.commands = combined.commands;
    this.placeholder = options.placeholder ?? "";
    this.readOnly = options.readOnly ?? false;
    this.plugins = [
      ...combined.plugins,
      keymap(baseKeymap),
      dropCursor({ color: false, class: "kf-dropcursor" }),
      gapCursor(),
      placeholderPlugin(() => this.placeholder),
    ];

    this.root = document.createElement("div");
    this.root.className = "kf";
    this.view = new EditorView(
      { mount: this.root.appendChild(document.createElement("div")) },
      {
        state: this.createState(options.content ?? ""),
        editable: () => !this.readOnly,
        attributes: () => ({
          class: "kf-content",
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": this.placeholder || "Rich text editor",
          "aria-readonly": String(this.readOnly),
        }),
        clipboardParser: modelParser(this.schema),
        dispatchTransaction: (tr) => this.dispatch(tr),
      },
    );
    this.setSize(options.minHeight, options.maxHeight);
    options.element.append(this.root);
    if (options.autoFocus) this.focus();
  }

  getHTML(): string {
    return serializeHTML(this.view.state.doc);
  }

  /** Replaces the document and clears undo history. Does not call `onChange`. */
  setHTML(html: string): void {
    this.view.updateState(this.createState(html));
    this.notify();
  }

  getText(): string {
    const { doc } = this.view.state;
    return doc.textBetween(0, doc.content.size, "\n");
  }

  isEmpty(): boolean {
    return isEmptyDocument(this.view.state.doc);
  }

  focus(): void {
    this.view.focus();
  }

  /** Runs a command. Returns false if it does not apply here. */
  run(name: string, args?: unknown): boolean {
    const command = this.command(name)(args);
    return !this.readOnly && command(this.view.state, this.view.dispatch, this.view);
  }

  /** Whether a command would apply, without changing anything. */
  can(name: string, args?: unknown): boolean {
    const command = this.command(name)(args);
    return !this.readOnly && command(this.view.state);
  }

  setReadOnly(value: boolean): void {
    this.readOnly = value;
    this.refresh();
  }

  setPlaceholder(value: string): void {
    this.placeholder = value;
    this.refresh();
  }

  setSize(minHeight?: number | string, maxHeight?: number | string): void {
    this.view.dom.style.minHeight = cssSize(minHeight);
    this.view.dom.style.maxHeight = cssSize(maxHeight);
  }

  /** Calls `listener` after every change of content, selection or mode. Returns an unsubscribe function. */
  onTransaction(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    if (this.view.isDestroyed) return;
    this.listeners.clear();
    this.view.destroy();
    this.root.remove();
  }

  private createState(html: string): EditorState {
    return EditorState.create({ doc: parseHTML(html, this.schema), plugins: this.plugins });
  }

  private command(name: string): ExtensionCommand {
    if (!Object.hasOwn(this.commands, name)) throw new Error(`Unknown command "${name}"`);
    return this.commands[name];
  }

  private dispatch(tr: Transaction): void {
    const { state, transactions } = this.view.state.applyTransaction(tr);
    this.view.updateState(state);
    this.notify();
    if (transactions.some((t) => t.docChanged)) this.options.onChange?.(this.getHTML());
  }

  /** Re-reads props such as `editable` and `attributes`, which depend on this object's fields. */
  private refresh(): void {
    this.view.setProps({});
    this.notify();
  }

  private notify(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
