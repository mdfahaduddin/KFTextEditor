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

const themeCSS = `
html, body { background: #fff; color: #111; }
html.dark, html.dark body { background: #0b0f19; color: #e5e7eb; }
html[data-theme=sepia], html[data-theme=sepia] body { background: #f4ecd8; color: #5b4636; }
html[data-bs-theme=dark], html[data-bs-theme=dark] body { background: #212529; color: #dee2e6; }
html.animate, html.animate body { transition: background-color .3s; }
`;
const resetCSS =
  "*{margin:0;padding:0;box-sizing:border-box;border:0 solid}ol,ul{list-style:none}" +
  "h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}a{color:inherit;text-decoration:inherit}button{background:transparent}";

function addCSS(css: string) {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
}

const start = params.get("start");
if (params.get("case") === "theme" && start !== "scheme" && start !== "system") addCSS(themeCSS);
if (start === "dark") document.documentElement.className = "dark";
if (start === "scheme") addCSS("html{color-scheme:dark}");
if (start === "system") addCSS("html{color-scheme:light dark}");
if (params.get("reset")) addCSS(params.get("reset") === "layered" ? `@layer base{${resetCSS}}` : resetCSS);

function ThemeCase() {
  const [mounted, setMounted] = useState(true);
  const root = document.documentElement;
  const set = (change: () => void) => () => {
    root.classList.remove("dark");
    delete root.dataset.theme;
    delete root.dataset.bsTheme;
    change();
  };
  return (
    <>
      <button id="light" onClick={set(() => {})}>light</button>
      <button id="dark-class" onClick={set(() => root.classList.add("dark"))}>dark</button>
      <button id="sepia" onClick={set(() => (root.dataset.theme = "sepia"))}>sepia</button>
      <button id="bootstrap" onClick={set(() => (root.dataset.bsTheme = "dark"))}>bootstrap</button>
      <button id="animate" onClick={() => root.classList.add("animate")}>animate</button>
      <button id="unmount" onClick={() => setMounted(false)}>unmount</button>
      <div
        style={{
          ...(params.get("section") ? { background: "rgb(20, 20, 40)", color: "#eee" } : {}),
          ...(params.get("accent") ? ({ "--kf-accent": "rgb(250, 240, 200)" } as object) : {}),
        }}
      >
        {mounted && <Controlled theme={(params.get("theme") ?? "auto") as KFEditorProps["theme"]} />}
      </div>
    </>
  );
}

const cases: Record<string, () => ReactNode> = {
  controlled: () => <Controlled readOnly={params.has("readonly")} />,
  debounced: () => <Controlled delay={300} />,
  normalised: () => <Controlled back={(h) => h.replaceAll("</p>", "</p>\n")} />,
  external: () => (
    <Controlled>{(set) => <button id="external" onClick={() => set("<p>external</p>")}>Replace</button>}</Controlled>
  ),
  theme: () => <ThemeCase />,
  strict: () => <StrictMode><Controlled /></StrictMode>,
};

createRoot(document.getElementById("app")!).render(cases[params.get("case") ?? "controlled"]());
