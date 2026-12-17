import type { Editor } from "../core/editor";
import { safeLinkUrl } from "../core/safe";
import { textSelection } from "../core/selection";
import { getLink } from "../extensions/link";
import { el } from "./dom";

/** Adds the scheme people leave out. */
function complete(url: string): string {
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(url)) return `mailto:${url}`;
  return /^[\p{L}\p{M}\p{N}-]+(\.[\p{L}\p{M}\p{N}-]+)+(:\d+)?([/?#].*)?$/u.test(url) ? `https://${url}` : url;
}

let count = 0;

export function linkDialog(editor: Editor, close: () => void): HTMLElement {
  const { state } = editor.view;
  const { from, to, empty, $from, $to } = textSelection(state);
  const link = getLink(state);
  const oneBlock = $from.sameParent($to);

  const errorId = `kf-link-error-${++count}`;
  const url = el("input", {
    type: "text", inputmode: "url", autocomplete: "off", "data-autofocus": "", "aria-describedby": errorId,
  });
  url.value = link?.href ?? "";
  const text = el("input", { type: "text", autocomplete: "off" });
  text.value = link && empty ? link.text : state.doc.textBetween(from, to);
  // The field drops line breaks, so only text the user changed replaces the selection.
  const shown = text.value;
  const newTab = el("input", { type: "checkbox" });
  newTab.checked = !!link?.newTab;
  const error = el("div", { class: "kf-error", id: errorId, role: "alert" });
  const save = el("button", { class: "kf-text-button kf-primary" }, editor.label("linkSave"));
  const remove = el("button", { class: "kf-text-button" }, editor.label("linkRemove"));

  const finish = (command: string, args?: unknown) => {
    close();
    editor.focus();
    editor.run(command, args);
  };
  const submit = () => {
    const href = complete(url.value.trim());
    if (safeLinkUrl(href) === null) {
      error.textContent = editor.label("linkError");
      url.setAttribute("aria-invalid", "true");
      url.focus();
      return;
    }
    finish("setLink", { href, newTab: newTab.checked, ...(text.value !== shown && { text: text.value }) });
  };
  save.addEventListener("click", submit);
  remove.addEventListener("click", () => finish("removeLink"));

  const field = (key: string, input: HTMLElement) => el("label", { class: "kf-field" }, editor.label(key), input);
  const box = el("div", { class: "kf-dialog" },
    field("linkUrl", url), error, ...(oneBlock ? [field("linkText", text)] : []),
    el("label", { class: "kf-check" }, newTab, editor.label("linkNewTab")),
    el("div", { class: "kf-row" }, ...(link ? [remove] : []), save));
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    submit();
  });
  return box;
}
