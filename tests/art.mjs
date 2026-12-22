// Self-contained art review. Uses the real application sources, no API or app data.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
const out = process.env.GB_SHOTS || "../scratch";
mkdirSync(out, { recursive: true });
const read = (file) => readFileSync(file, "utf8");
const font = read("src/app/globals.css").match(/@font-face\s*\{[^}]*Beyond Bits[^}]*\}/)[0];
const modules = ["model", "pixel", "copy"]
  .map((name) => {
    const code = ts.transpileModule(read("src/lib/connected/" + name + ".ts"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    return `modules["./${name}"]={}; ((exports,require)=>{${code}})(modules["./${name}"],key=>modules[key]);`;
  })
  .join("\n");
const page = read("tests/art.html").replace("/*FONT*/", font).replace("/*MODULES*/", modules);
writeFileSync(join(out, "Robots.html"), page);
