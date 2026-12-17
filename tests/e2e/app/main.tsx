import { StrictMode, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { KFEditor, type KFEditorProps } from "../../../src/react";
import "../../../src/styles/content.css";
import "../../../src/styles/editor.css";

const params = new URLSearchParams(location.search);
const initial = params.get("html") ?? "";

/** An editor that holds its value in state and shows it, with the number of onChange calls. */
export function Controlled({ back = (h) => h, delay = 0, children, ...props }: KFEditorProps & {
  back?: (html: string) => string; delay?: number; children?: (set: (html: string) => void) => ReactNode;
}) {
  const [value, setValue] = useState(initial);
  const [latest, setLatest] = useState(initial);
  const count = useRef(0);
  return (
    <>
      <KFEditor
        {...props}
        value={value}
        onChange={(html) => {
          count.current++;
          setLatest(html);
          if (delay) setTimeout(() => setValue(back(html)), delay);
          else setValue(back(html));
        }}
      />
      {children?.(setValue)}
      <pre data-testid="html">{latest}</pre>
      <output data-testid="count">{count.current}</output>
    </>
  );
}

const cases: Record<string, () => ReactNode> = {
  controlled: () => <Controlled />,
  debounced: () => <Controlled delay={300} />,
  normalised: () => <Controlled back={(h) => h.replaceAll("</p>", "</p>\n")} />,
  external: () => (
    <Controlled>{(set) => <button id="external" onClick={() => set("<p>external</p>")}>Replace</button>}</Controlled>
  ),
  strict: () => <StrictMode><Controlled /></StrictMode>,
};

createRoot(document.getElementById("app")!).render(cases[params.get("case") ?? "controlled"]());
