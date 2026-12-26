// Run with node --test tests/catalog.mjs using the project's TypeScript dependency.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
const requireFile = createRequire(import.meta.url);
requireFile.extensions[".ts"] = (module, file) => {
  const code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  module._compile(code, file);
};
const read = (name) => requireFile("../src/lib/" + name);
const { recipes, foodDatabase } = read("nutrition");
const { translateRecipe } = read("recipe-i18n");
const { exercises, workoutPrograms } = read("exercises-db");
const { translateExercise } = read("exercise-i18n");
const { translateProgram } = read("program-i18n");
const {
  activities,
  referenceMass,
  estimateDefaultSession,
  estimateFromReps,
  estimateFromDuration,
  getExerciseDefaults,
} = read("exercise-calc");
const batches = read("recipe-portions.json"),
  foods = read("usda-sr.json"),
  { ingredientNames } = read("portion-copy");
const { initial, award, items, validGear, equip, statLines } = read("connected/model");
function verify(target, batch) {
  const sums = { calories: 0, carbs: 0, protein: 0, fat: 0 };
  for (const [key, g] of Object.entries(batch.grams)) {
    const food = foods[key];
    assert(food?.fdc && g > 0);
    for (const name in sums) sums[name] += food[name === "calories" ? "kcal" : name] * g;
  }
  for (const [key, v] of Object.entries(sums)) {
    const unit = key === "calories" ? 1 : 10;
    assert.equal(
      target[key],
      Math.round((v / (100 * batch.servings) + 1e-8) * unit) / unit,
      target.name + " " + key,
    );
  }
}
test("every recipe, serving and ingredient has a reproducible calculation and both languages", () => {
  assert.equal(recipes.length, 195);
  assert.equal(Object.keys(batches).length, 195);
  assert.equal(new Set(recipes.map((r) => r.id)).size, 195);
  for (const r of recipes) {
    const batch = batches[r.id];
    assert(batch.servings >= 1);
    verify(r, batch);
    for (const key of Object.keys(batch.grams)) assert.equal(ingredientNames[key]?.length, 2, key);
    const energy = 4 * (r.protein + r.carbs) + 9 * r.fat;
    assert(Math.abs(energy - r.calories) <= Math.max(20, r.calories * 0.17), r.id);
    for (const lang of ["fr", "en"]) {
      const tr = translateRecipe(r, lang);
      assert(tr.ingredients.length && tr.instructions.length && tr.name);
      assert.equal(tr.calories, r.calories);
    }
  }
});
test("food catalog checks and USDA reference servings", () => {
  const all = Object.values(foodDatabase);
  assert.equal(all.length, 629);
  for (const item of all) {
    assert(item.name && item.serving);
    for (const k of ["protein", "fat", "carbs", "calories", "fiber"])
      assert(Number.isFinite(item[k]) && item[k] >= 0, item.name + " " + k);
  }
  for (const [id, [key, g]] of Object.entries(requireFile("./servings.json")))
    verify(foodDatabase[id], { grams: { [key]: g }, servings: 1 });
});
test("all activity IDs, Compendium codes, program days, sets and time intervals", () => {
  assert.equal(exercises.length, 49);
  assert.equal(activities.size, 49);
  assert.equal(workoutPrograms.length, 14);
  for (const ex of exercises) {
    assert.match(activities.get(ex.id).code, /^\d{5}$/);
    for (const lang of ["fr", "en"]) {
      const localized = translateExercise(ex, lang);
      assert.equal(localized.id, ex.id);
      assert.deepEqual(estimateDefaultSession(localized), estimateDefaultSession(ex));
    }
  }
  let count = 0;
  for (const program of workoutPrograms) {
    assert.equal(program.schedule.length, program.daysPerWeek);
    for (const lang of ["fr", "en"])
      assert.equal(translateProgram(program, lang).schedule.length, program.daysPerWeek);
    for (const day of program.schedule)
      for (const step of day.exercises) {
        count++;
        const ex = exercises.find((e) => e.id === step.exerciseId);
        assert(ex && step.sets > 0 && !/max/i.test(step.reps));
        const prescribed = { ...ex, defaultSets: step.sets, defaultReps: step.reps };
        const d = getExerciseDefaults(prescribed);
        assert.equal(d.mode, getExerciseDefaults(ex).mode, step.exerciseId);
        if (/sec|min/.test(step.reps) || ex.id === "b4") assert.equal(d.mode, "time");
        const result = estimateDefaultSession(prescribed);
        assert(result.durationMin > 0 && result.caloriesBurned >= 0);
        // Program defaults can change reps and sets, but both interfaces must
        // interpret a per-side exercise and a total rep count in the same way.
        const recorded =
          d.mode === "time"
            ? estimateFromDuration(ex, d.defaultDurationMin)
            : estimateFromReps(ex, d.defaultSets, d.defaultRepsPerSet);
        assert.deepEqual(result, recorded, step.exerciseId);
      }
  }
  assert.equal(count, 197);
  const get = (id) => exercises.find((e) => e.id === id);
  assert.equal(referenceMass(15, 55), 70);
  assert.equal(referenceMass(21, 62), 62);
  assert.equal(estimateFromDuration(get("ca6"), 30, 70).caloriesBurned, 168);
  assert.equal(estimateFromReps(get("l3"), 2, 10).durationMin, 2);
  assert.equal(
    estimateDefaultSession({ ...get("c1"), defaultReps: "40 sec", defaultSets: 4 }).durationMin,
    2.7,
  );
});
test("one starter item, deterministic unlocks, old inventory and privacy defaults", () => {
  const s = initial("volcan");
  assert.deepEqual(award(s, 0), ["cap"]);
  assert(!validGear({ head: "crown" }, s.unlocked));
  s.visits = ["training", "recipes", "progress", "arcade", "crew"];
  award(s, 10, true);
  for (const i of items.filter((i) => !["sun", "flower", "snow", "leaf"].includes(i)))
    assert(validGear(equip({}, i), s.unlocked), i);
  const old = structuredClone(s.unlocked);
  award(s, 0);
  assert.deepEqual(s.unlocked, old);
  assert.equal(s.stage, 4);
  assert.deepEqual(statLines({ energy: 123, sessions: 2 }, undefined), []);
  assert.deepEqual(statLines({ energy: 123, sessions: 2 }, ["sessions", "bad"]), ["sessions 2"]);
});
