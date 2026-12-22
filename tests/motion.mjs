// Build an offline animation review from the same functions as the application.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const out = process.env.GB_SHOTS || "../scratch";
mkdirSync(out, { recursive: true });
const read = (file) => readFileSync(file, "utf8");
const modules = [
  "connected/model",
  "connected/pixel",
  "connected/scene",
  "exercise-pixel",
  "exercises-db",
  "exercise-i18n",
]
  .map((name) => {
    const code = ts.transpileModule(read("src/lib/" + name + ".ts"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    return `modules["./${name}"]={}; ((exports,require)=>{${code}})(modules["./${name}"],key=>modules[key] || modules["./connected/"+key.slice(2)]);`;
  })
  .join("\n");
const font = read("src/app/globals.css").match(/@font-face\s*\{[^}]*Beyond Bits[^}]*\}/)[0];
writeFileSync(
  join(out, "Mouvements.html"),
  read("tests/motion.html").replace("/*FONT*/", font).replace("/*MODULES*/", modules),
);
