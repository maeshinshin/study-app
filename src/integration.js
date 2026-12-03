import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";

// Plain JS: Astro loads this from node_modules with Node, which does not strip types there.
const id = "study-app:config";

/**
 * Astro integration: adds Preact and Tailwind, the page and the questions file, and reads the exam repo's exam.ts.
 * @returns {import("astro").AstroIntegration}
 */
export default function studyApp() {
  return {
    name: "study-app",
    hooks: {
      "astro:config:setup": ({ config, updateConfig, injectRoute }) => {
        const examFile = fileURLToPath(new URL("exam.ts", config.root));
        updateConfig({
          integrations: [preact()],
          vite: {
            plugins: [
              tailwindcss(),
              {
                name: "study-app:config",
                resolveId: (source) => (source === id ? "\0" + id : undefined),
                load: (resolved) => (resolved === "\0" + id ? `export { default } from ${JSON.stringify(examFile)};` : undefined),
              },
            ],
            // Vite compiles this package's TSX (in node_modules) with the default React JSX runtime; point it at Preact.
            resolve: { alias: { "react/jsx-runtime": "preact/jsx-runtime", "react/jsx-dev-runtime": "preact/jsx-dev-runtime" } },
            // The package ships TypeScript sources that import the virtual module, so Vite must not pre-bundle it.
            optimizeDeps: { exclude: ["study-app"] },
            ssr: { noExternal: ["study-app"] },
          },
        });
        injectRoute({ pattern: "/", entrypoint: new URL("./pages/index.astro", import.meta.url) });
        injectRoute({ pattern: "/data/questions.json", entrypoint: new URL("./pages/questions.json.ts", import.meta.url), prerender: true });
      },
      "astro:build:done": ({ dir }) => {
        copyFileSync(new URL("../files/_headers", import.meta.url), new URL("_headers", dir));
      },
    },
  };
}
