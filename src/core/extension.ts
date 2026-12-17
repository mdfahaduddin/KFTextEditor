import { inputRules, type InputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { Schema, type MarkSpec, type NodeSpec } from "prosemirror-model";
import type { Command, Plugin } from "prosemirror-state";
import type { ToolbarItem } from "../ui/toolbar";
import { onText } from "./selection";

/** Builds a command from optional arguments. Validate `args`: they come from app code. */
export type ExtensionCommand = (args?: unknown) => Command;

export interface ExtensionContext {
  schema: Schema;
}

/** One editor feature. Built-in features use this same interface. */
export interface Extension {
  name: string;
  nodes?: Record<string, NodeSpec>;
  marks?: Record<string, MarkSpec>;
  commands?(ctx: ExtensionContext): Record<string, ExtensionCommand>;
  keys?(ctx: ExtensionContext): Record<string, Command>;
  inputRules?(ctx: ExtensionContext): InputRule[];
  plugins?(ctx: ExtensionContext): Plugin[];
  /** Buttons this feature offers. Their names go in the `toolbar` option. */
  toolbar?: ToolbarItem[];
}

export interface Combined {
  schema: Schema;
  commands: Record<string, ExtensionCommand>;
  plugins: Plugin[];
  toolbar: ToolbarItem[];
}

function addUnique<T>(target: Record<string, T>, source: Record<string, T> | undefined, kind: string) {
  for (const [name, value] of Object.entries(source ?? {})) {
    if (Object.hasOwn(target, name)) throw new Error(`Duplicate ${kind} "${name}"`);
    target[name] = value;
  }
}

export function combineExtensions(extensions: Extension[]): Combined {
  const names = new Set<string>();
  const nodes: Record<string, NodeSpec> = {};
  const marks: Record<string, MarkSpec> = {};
  for (const extension of extensions) {
    if (names.has(extension.name)) throw new Error(`Duplicate extension "${extension.name}"`);
    names.add(extension.name);
    addUnique(nodes, extension.nodes, "node");
    addUnique(marks, extension.marks, "mark");
  }

  const schema = new Schema({ nodes, marks });
  const ctx: ExtensionContext = { schema };
  const commands: Record<string, ExtensionCommand> = {};
  for (const extension of extensions) addUnique(commands, extension.commands?.(ctx), "command");
  for (const [name, command] of Object.entries(commands)) commands[name] = (args) => onText(command(args));
  const keys = ({ keys }: Extension) =>
    Object.fromEntries(Object.entries(keys?.(ctx) ?? {}).map(([key, command]) => [key, onText(command)]));

  return {
    schema,
    commands,
    toolbar: extensions.flatMap((e) => e.toolbar ?? []),
    plugins: [
      ...extensions.flatMap((e) => e.plugins?.(ctx) ?? []),
      inputRules({ rules: extensions.flatMap((e) => e.inputRules?.(ctx) ?? []) }),
      ...extensions.flatMap((e) => (e.keys ? [keymap(keys(e))] : [])),
    ],
  };
}
