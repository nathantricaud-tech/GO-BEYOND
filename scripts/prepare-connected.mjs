// Applied after compilation only on the chosen Vercel project or a disposable local DB.
import { readFile } from "node:fs/promises";
import { Client } from "pg";

const env = process.env;
const url = new URL(env.DATABASE_URL);
const disposable =
  env.GB_TEST_DB === "disposable" &&
  ["localhost", "127.0.0.1"].includes(url.hostname) &&
  /^\/gb_connected_test\d*$/.test(url.pathname) &&
  !url.search;
const primary = env.VERCEL_PROJECT_ID
  ? env.VERCEL_PROJECT_ID === "prj_ZEwY5Cnt1X7pQtfT9u1SnGdhPmpI"
  : env.VERCEL_PROJECT_PRODUCTION_URL === "gooo-beyonddd-jet.vercel.app" ||
    /^gooo-beyonddd-[\w-]+\.vercel\.app$/.test(env.VERCEL_URL ?? "");
if (!disposable && !(env.VERCEL === "1" && primary)) throw Error("Unexpected deployment target");
if (!env.SESSION_SECRET) throw Error("Session configuration missing");

const client = new Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 10000 });
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query("SET LOCAL lock_timeout='3s'");
  await client.query("SET LOCAL statement_timeout='15s'");
  await client.query("SET LOCAL search_path=public,pg_catalog");
  await client.query("SELECT pg_advisory_xact_lock(73,320)");
  // Check legacy columns without reading user data. Never modify a legacy table.
  await client.query("SELECT id,user_id,avatar FROM user_profiles LIMIT 0");
  await client.query("SELECT id,profile_id,exercise_name,log_date,calories_burned FROM workout_logs LIMIT 0");
  await client.query("SELECT profile_id,log_date FROM food_logs LIMIT 0");
  for (const file of ["001_connected.sql", "002_crew.sql", "003_crew_chat.sql", "004_crew_alerts.sql"]) {
    const sql = await readFile(new URL("../migrations/" + file, import.meta.url), "utf8");
    const statements = sql.trim().match(/^BEGIN;([\s\S]*)COMMIT;$/);
    if (!statements) throw Error("Unexpected migration format");
    await client.query(statements[1]);
  }
  await client.query("SELECT state,version FROM gb_companions LIMIT 0");
  await client.query("SELECT profile_id,kind,detail FROM gb_events LIMIT 0");
  await client.query("SELECT id,shared_post,rest_ms FROM gb_sessions LIMIT 0");
  await client.query("SELECT from_sender,from_recipient FROM gb_links LIMIT 0");
  await client.query("SELECT crew,member FROM gb_members LIMIT 0");
  await client.query("SELECT id,author,kind,hidden FROM gb_posts LIMIT 0");
  await client.query("SELECT profile_id,log_id FROM gb_receipts LIMIT 0");
  await client.query("SELECT profile_id,card FROM gb_memories LIMIT 0");
  await client.query("SELECT nonce,body,seen,hidden,reported FROM gb_direct_messages LIMIT 0");
  await client.query("SELECT crew,invitee,expires FROM gb_crew_invites LIMIT 0");
  await client.query("SELECT recipient, kind, topic, actor, source, id FROM gb_crew_alerts LIMIT 0");
  await client.query("SELECT endpoint, profile_id, keys, lang, last_push FROM gb_crew_devices LIMIT 0");
  await client.query("COMMIT");
  console.log("Connected schema verified. Additive migrations committed.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(
    "Connected schema check failed",
    error.code ?? "configuration",
    error.table ?? "",
    error.column ?? "",
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
