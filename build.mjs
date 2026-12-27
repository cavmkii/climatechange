import { build } from "esbuild"; import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
if (process.argv.includes("--fights")) await build({ entryPoints: ["test/fights.ts"], bundle: true, platform: "node", format: "esm", outfile: "dist/fights.mjs", logLevel: "warning" });
else {
  const r = await build({ entryPoints: ["packages/client/main.ts"], bundle: true, minify: true, format: "iife", target: "es2022", write: false, logLevel: "warning", charset: "ascii" });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const font = (family, pack, w) => `@font-face{font-family:"${family}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${pack}/files/${pack}-latin-${w}-normal.woff2`).toString("base64")}) format("woff2")}`;
  const fonts = [400, 500, 700, 800].map(w => font("Alegreya Sans", "alegreya-sans", w)).concat([500, 600].map(w => font("Grenze", "grenze", w))).join("\n"), { version } = JSON.parse(readFileSync("package.json", "utf8"));
  writeFileSync("dist/index.html", readFileSync("packages/client/index.html", "utf8").replace("/*FONTS*/", () => fonts).replace("/*BUNDLE*/", () => js).replace("%VERSION%", version));
  console.log("dist/index.html", (js.length / 1024 | 0) + " KB of script");
}
