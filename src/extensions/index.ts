import type { Extension } from "../core/extension";
import { base } from "./base";
import { blocks } from "./blocks";
import { history } from "./history";
import { indent } from "./indent";
import { marks } from "./marks";
import { textStyle } from "./text-style";

export function defaultExtensions(): Extension[] {
  return [base(), history(), blocks(), indent(), marks(), textStyle()];
}
