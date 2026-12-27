// Destructive operations are never needed. This runs only on an empty loopback test database.
import { Client } from "pg";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { DATABASE_URL, GB_TEST_DB } = process.env;
const url = new URL(DATABASE_URL);
assert.equal(GB_TEST_DB, "disposable");
assert(["localhost", "127.0.0.1"].includes(url.hostname) && !url.search);
assert.match(url.pathname, /^\/gb_connected_test\d*$/);
const db = new Client({ connectionString: DATABASE_URL });
const sql = async (path) => db.query(await readFile(path, "utf8"));
const tables = [
  "users",
  "user_profiles",
  "food_logs",
  "workout_logs",
  "water_logs",
  "weight_logs",
  "meal_plans",
  "meal_plan_items",
  "progress_photos",
];
async function snapshot() {
  const rows = [];
  for (const table of tables) {
    const result = await db.query("SELECT * FROM " + table + " ORDER BY id");
    assert.equal(result.rowCount, 1);
    rows.push(result.rows[0]);
  }
  return rows;
}
await db.connect();
try {
  const {
    rows: [info],
  } = await db.query(
    "SELECT current_database() AS name,inet_server_addr()::text AS host,(SELECT count(*) FROM pg_tables WHERE schemaname='public') AS tables",
  );
  assert.equal(info.name, url.pathname.slice(1));
  assert.equal(info.tables, "0", "Only an empty database can be initialized");
  await sql("tests/fixtures/base.sql");
  await db.query(`
  INSERT INTO users(email,password_hash) VALUES('fixture@example.invalid','unusable');
  INSERT INTO user_profiles(user_id,name,age,weight,height,gender,activity_level,goal,avatar)
    VALUES(1,'Fixture',22,70,170,'male','moderate','maintain','titan');
  INSERT INTO food_logs(profile_id,food_name,calories,meal_type,log_date) VALUES(1,'Sample',1,'lunch','2024-01-15');
  INSERT INTO workout_logs(profile_id,exercise_name,category,duration,log_date) VALUES(1,'Sample','strength',1,'2024-01-15');
  INSERT INTO weight_logs(profile_id,weight,log_date) VALUES(1,70,'2024-01-15');
  INSERT INTO water_logs(profile_id,glasses,log_date) VALUES(1,1,'2024-01-15');
  INSERT INTO meal_plans(profile_id,name,total_calories) VALUES (1,'Sample',1);
  INSERT INTO meal_plan_items(meal_plan_id,food_name,calories,meal_type) VALUES (1,'Sample',1,'lunch');
  INSERT INTO progress_photos(profile_id,photo_data,month_key) VALUES (1,'sample','2024-01');
 `);
  const before = await snapshot();
  for (let pass = 1; pass <= 2; pass++) {
    await sql("migrations/001_connected.sql");
    await sql("migrations/002_crew.sql");
    await sql("migrations/003_crew_chat.sql");
    await sql("migrations/004_crew_alerts.sql");
    assert.deepEqual(await snapshot(), before);
    console.log("Pass", pass, "legacy tables unchanged:", tables.length);
  }
} finally {
  await db.end();
}
