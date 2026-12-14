import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";

// Preserve the previously published standalone Friday exercise and its licenses.
const previous = "af2b34b387f0bc602408ce8b250b8fe006234d26";
const oldFile = (name: string) => execFileSync("git", ["show", previous + ":" + name]);
mkdirSync("out/licenses", { recursive: true });
const analysis = oldFile("index.html").toString();
if (!analysis.includes("<body>")) throw new Error("Missing analysis document body");
writeFileSync("out/friday.html", analysis.replace("<body>", `<body>
<nav aria-label="Worksheet navigation" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;background:white;border-bottom:3px double #191715;padding:14px 5%;font:600 15px/1.4 Arial,sans-serif;color:#191715">
<span>Technical appendix · Single draft</span>
<a style="color:#a41225;text-decoration:underline" href="./index.html">Back to Friday close</a>
</nav>`));
for (const file of ["Inter-OFL.txt", "LICENSE", "react-LICENSE", "react-dom-LICENSE", "scheduler-LICENSE", "tailwindcss-LICENSE"]) {
  writeFileSync("out/licenses/" + file, oldFile("licenses/" + file));
}
copyFileSync("node_modules/zod/LICENSE", "out/licenses/zod-LICENSE");
writeFileSync("out/.nojekyll", "");
writeFileSync("out/READ-ME.txt", "Synthetic project accounting cases. Open index.html in a browser.\n" +
  "Register and build instructions: https://github.com/SafetyMP/Professional-Service-Automation/blob/main/docs/guides/exception-queue.md\n" +
  "friday.html adds a return link to the standalone technical appendix:\n" + oldFile("READ-ME.txt").toString());
buildSync({
  entryPoints: ["scripts/demo-entry.tsx"], outfile: "out/queue.js",
  define: { "process.env.NODE_ENV": '"production"' },
  platform: "browser", target: "es2020", jsx: "automatic", bundle: true, minify: true,
});
writeFileSync("out/index.html", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Friday close | Project accounting</title>
<meta name="description" content="Allocate competing billing requests after a consulting client revises its sign-off.">
<link rel="stylesheet" href="./queue.css">
<style>body{margin:0}</style>
<script src="./queue.js" defer></script>
</head>
<body><div id="root"><noscript>Enable JavaScript to review synthetic orders.</noscript></div></body>
</html>\n`);
