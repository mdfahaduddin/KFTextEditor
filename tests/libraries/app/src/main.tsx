import { createRoot } from "react-dom/client";

const params = new URLSearchParams(location.search);
const pages = {
  tailwind3: () => import("./tailwind3"),
  tailwind4: () => import("./shadcn").then(({ Tailwind4 }) => ({ default: Tailwind4 })),
  shadcn: () => import("./shadcn"),
  mui: () => import("./mui"),
  bootstrap: () => import("./bootstrap"),
};
const load = pages[params.get("lib") as keyof typeof pages];

const editorCSS = () => import("../../../../src/styles/content.css").then(() => import("../../../../src/styles/editor.css"));
const cssFirst = params.has("cssfirst"); // an app may load the editor's CSS before or after its own
if (cssFirst) await editorCSS();
const { default: Page } = await load();
if (!cssFirst) await editorCSS();
createRoot(document.getElementById("app")!).render(<Page dark={params.has("dark")} />);
