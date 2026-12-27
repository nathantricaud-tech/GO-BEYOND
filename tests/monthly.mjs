// No real endpoint or actual push service. Test the job with isolated temporary PostgreSQL tables.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { Client } from "pg";
import ts from "typescript";
const requireFile = createRequire(import.meta.url);
requireFile.extensions[".ts"] = (module, file) => {
  const code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  module._compile(code, file);
};
const { previousMonth } = requireFile("../src/lib/connected/monthly");
const { robotJobs } = requireFile("../src/lib/robot-jobs");

test("first local visit uses the prior month, including New Year, leap days and delayed opens", () => {
  for (const [instant, zone, expected] of [
    ["2026-12-31T23:03:00Z", "Europe/Paris", "2026-12"],
    ["2027-01-01T04:30:00Z", "America/Montreal", "2026-11"],
    ["2027-01-01T05:30:00Z", "America/Montreal", "2026-12"],
    ["2024-02-29T23:30:00Z", "Europe/Paris", "2024-02"],
    ["2024-03-19T15:00:00Z", "bad-zone", "2024-02"],
    ["2024-05-01T00:00:00Z", undefined, "2024-04"],
  ])
    assert.equal(previousMonth(new Date(instant), zone), expected);
});

test("opt-in monthly job skips empty, already opened or pending recaps and deduplicates sends", async () => {
  assert.equal(process.env.GB_TEST_DB, "disposable");
  const url = new URL(process.env.DATABASE_URL);
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && !url.search);
  assert.match(url.pathname, /^\/gb_connected_test\d*$/);
  const db = new Client({ connectionString: url.href });
  await db.connect();
  try {
    await db.query(`BEGIN;
      CREATE TEMP TABLE gb_reminders (profile_id int, endpoint text, lang text,
        last_attempt date,week_of date,sent int default 0,cursor_no int default 0);
      CREATE TEMP TABLE gb_companions(profile_id int, state jsonb);
      CREATE TEMP TABLE gb_events(profile_id int,kind text,detail jsonb,at timestamptz default now());
      CREATE TEMP TABLE workout_logs(id int,profile_id int,log_date date);
      CREATE TEMP TABLE gb_sessions(id int,profile_id int,ended timestamptz);
      CREATE TEMP TABLE gb_receipts(profile_id int,session_id int,log_id int);
      INSERT INTO gb_reminders(profile_id,endpoint,lang)
        SELECT i,'dummy-'||i,CASE WHEN i=1 THEN 'fr' ELSE 'en' END FROM generate_series(1,8) i;
      INSERT INTO workout_logs VALUES
        (1,1,'2024-02-29'),(2,2,'2024-03-01'),(3,3,'2024-02-14'),(4,4,'2024-02-07'),
        (5,5,'2024-01-31'),(6,6,'2024-02-17'),(9,9,'2024-02-04');
      INSERT INTO gb_sessions VALUES(1,5,'2024-02-01T00:03Z'),(2,7,'2024-02-01T00:05Z');
      INSERT INTO gb_receipts VALUES(5,1,5),(7,2,7);
      INSERT INTO gb_events VALUES(3,'wrapped-open','"2024-02"',now()),
        (4,'wrapped-pending','"2024-02"',now()),(6,'wrapped-pending','"2024-02"',now()-interval '2 minutes');
    `);
    const captured = [];
    const send = async (r, body) => {
      captured.push([r.profile_id, JSON.parse(body)]);
      return 201;
    };
    // Temporary tables are private to a single connection. Serialize SQL like a pool of size one.
    let pending = Promise.resolve();
    const pool = {
      query(...args) {
        pending = pending.then(() => db.query(...args));
        return pending;
      },
    };
    const run = (iso) => robotJobs(pool, new Date(iso + "T16:00:00Z"), send);
    await run("2024-02-29");
    assert.equal(captured.length, 0);
    // March 1 was a Friday, outside the ordinary reminder schedule.
    await Promise.all([run("2024-03-01"), run("2024-03-01")]);
    assert.deepEqual(captured.map(([id]) => id).sort(), [1, 5, 6]);
    for (const [id, payload] of captured) {
      assert.deepEqual(Object.keys(payload).sort(), ["body", "period", "type"]);
      assert.equal(payload.period, "2024-02");
      assert.equal(payload.type, "gb-wrapped");
      assert.match(payload.body, id === 1 ? /février 2024/ : /February 2024/);
    }
    await run("2024-03-02");
    assert(captured.length > 3 && captured.slice(3).every(([, m]) => m.type === undefined));
    captured.length = 0;
    // A Monday first with regular reminders due must send at most one alert.
    await run("2024-04-01");
    assert.equal(captured.filter(([id]) => id === 2).length, 1);
    assert.equal(captured.find(([id]) => id === 2)[1].period, "2024-03");
    assert(captured.some(([, m]) => m.id !== undefined));
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
});

test("service worker opens the app without putting personal information in URLs", async () => {
  const listeners = {},
    notes = [],
    opened = [],
    messages = [];
  const page = {
    url: "https://example.invalid/",
    visibilityState: "visible",
    focus: async () => {},
    postMessage: (m) => messages.push(m.type),
  };
  const self = {
    addEventListener: (type, fn) => (listeners[type] = fn),
    registration: { showNotification: async (t, n) => notes.push(n) },
    clients: { matchAll: async () => [page], openWindow: (url) => opened.push(url) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  const run = (name, args) => new Promise((resolve) => listeners[name]({ ...args, waitUntil: resolve }));
  await run("push", { data: { json: () => ({ type: "gb-wrapped", period: "2024-02", body: "Wrapped" }) } });
  assert.equal(notes[0].tag, "gb-wrapped-2024-02");
  const notification = { ...notes[0], close() {} };
  await run("notificationclick", { notification });
  assert.deepEqual(messages, ["gb-wrapped", "gb-wrapped"]);
  self.clients.matchAll = async () => [];
  await run("notificationclick", { notification });
  assert.deepEqual(opened, ["/"]);
  await run("push", { data: { json: () => ({ id: 3, body: "Robot" }) } });
  assert.equal(notes[1].tag, "gb-robot");
  await run("notificationclick", { notification: { ...notes[1], close() {} } });
  assert.deepEqual(opened, ["/", "/?robot=3"]);
});

test("Crew device delivery is opt-in, private, coalesced and respects withdrawal", async () => {
  const { dispatchCrew } = requireFile("../src/lib/connected/alerts-db");
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(process.env.GB_TEST_DB, "disposable");
  assert(["localhost", "127.0.0.1"].includes(url.hostname));
  assert.match(url.pathname, /^\/gb_connected_test\d*$/);
  const db = new Client({ connectionString: url.href });
  await db.connect();
  const sent = [];
  const send = async (d, payload) => {
    sent.push(JSON.parse(payload));
    return 201;
  };
  try {
    await db.query("BEGIN");
    const [a, b] = [81, 82];
    await db.query(
      "CREATE TEMP TABLE gb_direct_messages (LIKE public.gb_direct_messages INCLUDING ALL) ON COMMIT DROP",
    );
    await db.query(
      "CREATE TEMP TABLE gb_crew_alerts (LIKE public.gb_crew_alerts INCLUDING ALL) ON COMMIT DROP",
    );
    await db.query(
      "CREATE TEMP TABLE gb_crew_devices (LIKE public.gb_crew_devices INCLUDING ALL) ON COMMIT DROP",
    );
    await db.query("CREATE TEMP TABLE gb_blocks (LIKE public.gb_blocks INCLUDING ALL) ON COMMIT DROP");
    const d = (
      await db.query(
        "INSERT INTO gb_direct_messages(sender,recipient,nonce,body) VALUES($1,$2,gen_random_uuid(),'private test') RETURNING id",
        [a, b],
      )
    ).rows[0].id;
    const note = (
      await db.query(
        "INSERT INTO gb_crew_alerts(recipient,kind,topic,actor,source) VALUES($1,'direct',$2,$2,$3) ON CONFLICT(recipient,kind,topic) DO UPDATE SET source=excluded.source RETURNING id",
        [b, a, d],
      )
    ).rows[0].id;
    await dispatchCrew(db, [note], send);
    assert.equal(sent.length, 0);
    await db.query(
      "INSERT INTO gb_crew_devices(profile_id,endpoint,keys,lang) VALUES ($1,'fake-device','{}','fr'),($1,'phone','{}','en')",
      [b],
    );
    await dispatchCrew(db, [note], send);
    await dispatchCrew(db, [note], send);
    assert.equal(sent.length, 2);
    assert(
      sent.every(
        (m) =>
          m.type === "gb-crew" &&
          m.alert === note &&
          !m.body.includes("private test") &&
          Object.keys(m).length === 3,
      ),
    );
    assert(sent.some((m) => m.body.includes("privé")) && sent.some((m) => m.body.includes("private")));
    await db.query("UPDATE gb_crew_devices SET last_push=null");
    await db.query("UPDATE gb_direct_messages SET hidden=true WHERE id=$1", [d]);
    await dispatchCrew(db, [note], send);
    assert.equal(sent.length, 2);
    await db.query("UPDATE gb_direct_messages SET hidden=false WHERE id=$1", [d]);
    await dispatchCrew(db, [note], async () => 410);
    assert.equal((await db.query("SELECT * FROM gb_crew_devices")).rowCount, 0);
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
});

test("Crew push and tap use a generic notification and always open Crew without identities in URLs", async () => {
  const handlers = {},
    notes = [],
    opened = [],
    messages = [];
  const page = {
    url: "https://example.invalid/",
    visibilityState: "visible",
    focus: async () => {},
    postMessage: (m) => messages.push(m.type),
  };
  const self = {
    addEventListener: (name, fn) => (handlers[name] = fn),
    registration: { showNotification: async (t, n) => notes.push(n) },
    clients: { matchAll: async () => [page], openWindow: async (url) => opened.push(url) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  const invoke = (name, arg) => new Promise((resolve) => handlers[name]({ ...arg, waitUntil: resolve }));
  await invoke("push", { data: { json: () => ({ type: "gb-crew", alert: 12, body: "Group invite" }) } });
  assert.equal(notes[0].tag, "gb-crew");
  assert(!notes[0].data.body);
  const notification = { ...notes[0], close() {} };
  await invoke("notificationclick", { notification });
  assert.deepEqual(messages, ["gb-crew", "gb-crew-open"]);
  self.clients.matchAll = async () => [];
  await invoke("notificationclick", { notification });
  assert.deepEqual(opened, ["/?crew=1"]);
});
