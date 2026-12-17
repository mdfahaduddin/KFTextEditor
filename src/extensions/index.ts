import type { Extension } from "../core/extension";
import { base } from "./base";
import { history } from "./history";
import { marks } from "./marks";
import { textStyle } from "./text-style";

export function defaultExtensions(): Extension[] {
  return [base(), history(), marks(), textStyle()];
}
