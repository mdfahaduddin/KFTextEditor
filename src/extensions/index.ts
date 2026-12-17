import type { Extension } from "../core/extension";
import { base } from "./base";
import { history } from "./history";

export function defaultExtensions(): Extension[] {
  return [base(), history()];
}
