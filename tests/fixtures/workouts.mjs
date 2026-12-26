// Seed pre-session records only in disposable loopback tests. Production no longer
// accepts arbitrary workout names, calories or dates via POST /api/workout-log.
import { Client } from "pg";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export async function testQuery(text, values) {
  assert.equal(process.env.GB_TEST_DB, "disposable");
  const url = new URL(process.env.DATABASE_URL);
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && !url.search);
  assert.match(url.pathname, /^\/gb_connected_test\d*$/);
  const db = new Client({ connectionString: url.href });
  await db.connect();
  try {
    return await db.query(text, values);
  } finally {
    await db.end();
  }
}

export function legacyLog(id, day, exerciseName = "Fixture", kcal = 0) {
  return testQuery(
    `INSERT INTO workout_logs(profile_id,exercise_name,category,duration,calories_burned,log_date)
     VALUES($1,$2,'strength',2,$3,$4)`,
    [id, exerciseName, kcal, day],
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , id, name, kcal, ...dates] = process.argv;
  for (const date of dates) await legacyLog(Number(id), date, name, Number(kcal));
}
