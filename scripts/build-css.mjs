import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), "utf8");
mkdirSync(new URL("../dist/", import.meta.url), { recursive: true });
const write = (name, css) => writeFileSync(new URL(`../dist/${name}`, import.meta.url), css);
write("content.css", read("content.css"));
write("styles.css", read("content.css") + read("editor.css"));
