import { fileURLToPath } from "node:url";
import tailwind4 from "@tailwindcss/vite";
import postcss from "postcss";
import tailwind3 from "tailwindcss-3";
import { defineConfig, type Plugin } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));

/** Tailwind 3 is built here, apart from version 4, because the two cannot process the same files. */
const tailwind3CSS: Plugin = {
  name: "tailwind-3",
  resolveId: (id) => (id === "virtual:tailwind3.css" ? `\0${id}` : null),
  async load(id) {
    if (id !== "\0virtual:tailwind3.css") return null;
    const build = tailwind3({ darkMode: "class", content: [`${here}/src/tailwind3.tsx`] });
    return (await postcss([build]).process("@tailwind base; @tailwind components; @tailwind utilities;", { from: undefined })).css;
  },
};

export default defineConfig({
  root: here,
  plugins: [tailwind3CSS, tailwind4()],
  server: { port: 47622, strictPort: true, host: "127.0.0.1" },
});
