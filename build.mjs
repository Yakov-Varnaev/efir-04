import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

await build({
  entryPoints: ["src/main.tsx"], bundle: true, jsx: "automatic",
  minify: true, legalComments: "inline", outfile: "docs/game.js"
});

// Keep old HTML usable, but give every changed asset a fresh cache key.
let html = await readFile("docs/index.html", "utf8");
for (const asset of ["game.js", "styles.css"]) {
  const data = await readFile("docs/" + asset);
  const version = createHash("sha256").update(data).digest("hex").slice(0, 12);
  const ref = new RegExp("\\./" + asset.replace(".", "\\.") + "(?:\\?v=[a-f0-9]+)?(?=\")");
  if (!ref.test(html)) throw new Error("Missing asset reference: " + asset);
  html = html.replace(ref, "./" + asset + "?v=" + version);
}
await writeFile("docs/index.html", html);
