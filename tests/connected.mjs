// Use a disposable local database only. Every run creates unique synthetic fixtures.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { legacyLog, testQuery } from "./fixtures/workouts.mjs";

const base = new URL(process.env.GB_TEST_URL || "http://127.0.0.1:3200");
assert(
  ["127.0.0.1", "localhost"].includes(base.hostname) && process.env.GB_TEST_DB === "disposable",
  "Local disposable environment required",
);
async function call(path, body, cookie, status = 200, method = body ? "POST" : "GET") {
  const res = await fetch(new URL("/api/" + path, base), {
    method,
    headers: { "Content-Type": "application/json", cookie: cookie || "", origin: base.origin },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(
    res.status,
    status,
    path + " " + (body?.op || method) + " expected " + status + " got " + res.status,
  );
  return res;
}
async function account(avatar) {
  const credentials = { email: randomUUID() + "@example.invalid", password: randomUUID() };
  const signup = await call("auth/signup", credentials);
  const cookie = signup.headers.get("set-cookie").split(";")[0];
  const profile = {
    age: 21,
    weight: 70,
    height: 170,
    activityLevel: "moderate",
    gender: "female",
    goal: "maintain",
    name: "Fixture",
    avatar,
  };
  const {
    profile: { id },
  } = await (await call("profile", profile, cookie)).json();
  const login = await call("auth/login", credentials);
  assert.equal(
    (await (await call("auth/me", null, login.headers.get("set-cookie").split(";")[0])).json()).profile.id,
    id,
  );
  let version = 0;
  const connected = async (op, params = {}, status = 200) => {
    const data = await (
      await call(
        "connected",
        { op, profileId: id, requestId: randomUUID(), version, ...params },
        cookie,
        status,
      )
    ).json();
    if (data.version) version = data.version;
    return data;
  };
  const crew = async (op, params = {}, status = 200) =>
    (await call("crew", { op, profileId: id, ...params }, cookie, status)).json();
  return { id, cookie, connected, crew, profile };
}
test("ownership, migration and preservation of historical data", async () => {
  const a = await account("sylve"),
    b = await account("ombre");
  for (let i = 1; i <= 16; i++) await legacyLog(a.id, "2024-05-" + String(i).padStart(2, "0"));
  const rank = () => call("rank?profileId=" + a.id, null, a.cookie).then((r) => r.json());
  const before = await rank();
  assert.equal(before.points, 160);
  assert.equal(before.rankIndex, 2);
  for (const path of [
    "rank",
    "activity-calendar",
    "gallery",
    "meal-plan",
    "weight-log",
    "workout-log",
    "food-log",
    "water",
  ]) {
    await call(path + "?profileId=" + a.id, null, b.cookie, 403);
    await call(path + "?profileId=" + a.id, null, null, 403);
  }
  await call("profile", { ...a.profile, id: a.id, name: "Other" }, b.cookie, 403, "PUT");
  await call("profile/reset", { profileId: a.id }, b.cookie, 403);
  await call("connected", { profileId: a.id, op: "sync" }, b.cookie, 403);
  const first = await a.connected("sync");
  assert.equal(first.state.robot, "Gaia");
  assert.equal(first.state.stage, 2);
  assert(first.state.unlocked.includes("helmet"));
  assert(first.state.unlocked.includes("ruby"));
  const config = { robot: "Titan", name: "Tic", gear: { head: "helmet", skin: "ruby" }, motion: "reduced" };
  await a.connected("save", { ...config, gear: { head: "crown" } }, 400);
  await a.connected("save", { ...config, gear: { face: "helmet" } }, 400);
  await a.connected("save", config);
  await a.connected("save", { ...config, version: first.version }, 409);
  const again = await a.connected("sync");
  assert.equal(again.state.name, "Tic");
  assert.deepEqual(again.state.gear, config.gear);
  assert.deepEqual(await rank(), before);
  const profile = await (await call("auth/me", null, a.cookie)).json();
  assert.equal(profile.profile.avatar, "sylve");
  assert.equal((await b.connected("sync")).state.robot, "Phantom");
});
test("session transitions, idempotency, games, monthly and yearly Wrapped, pictures", async () => {
  const { id, cookie, connected: run } = await account("glacial");
  assert.equal((await run("sync")).state.robot, "Frost");
  assert.deepEqual((await run("sync")).state.unlocked, ["cap"]);
  for (const place of ["studio", "recipes", "training"]) await run("visit", { place });
  const after = await run("sync");
  assert.equal(after.state.stage, 2);
  assert(after.state.unlocked.includes("visor") && after.state.unlocked.includes("smile"));
  await run("city", { places: [0, 1] }, 400);
  const { session } = await run("start", { plan: "Fixture" }),
    sessionId = session.id;
  await run("pause", { sessionId });
  assert((await run("sync")).session.paused);
  const exercise = { exercise: "c1", mode: "reps", calories: 1, reps: "20", sets: 1, lang: "fr", sessionId };
  await run("log", exercise, 409);
  await run("resume", { sessionId });
  const requestId = randomUUID();
  await run("log", { ...exercise, requestId });
  assert.equal((await run("log", { ...exercise, requestId })).session.count, 1);
  assert.equal((await run("finish", { sessionId })).session, null);
  assert.equal((await run("history"))[0].count, 1);
  assert.equal((await (await call("workout-log?profileId=" + id, null, cookie)).json()).logs.length, 1);
  await run("game", { game: "dots", ms: 500 });
  const period = new Date().toISOString().slice(0, 7);
  for (const k of [period, period.slice(0, 4)]) {
    const recap = await run("wrapped", { period: k });
    assert.equal(recap.sessions, 1);
    assert.equal(recap.energy, 4);
    assert.equal(recap.blocks, 1);
    assert.equal(recap.favorite, "c1");
  }
  assert.equal((await run("wrapped", { period: "2001" })).energy, null);
  await run("game", { game: "circuit", ms: 310 });
  await run("memory", { period });
  const privateCard = (await run("memories"))[0].card;
  assert.deepEqual(privateCard.lines, []);
  assert.deepEqual(Object.keys(privateCard.look).sort(), ["gear", "robot", "stage"]);
  await run("memory", { period, metrics: ["favorite"], lines: ["favorite b1"] }, 409);
  await run("memory", { period, metrics: ["favorite"], lines: ["favorite c1"] });
  assert.deepEqual((await run("memories"))[0].card.lines, ["favorite c1"]);
  const photoData =
    "data:image/png;base64," + (await readFile("public/icons/arcade-192.png")).toString("base64");
  await call("gallery", { profileId: id, photoData }, cookie);
  assert.equal(
    (await (await call("gallery?profileId=" + id, null, cookie)).json()).photos[0].photoData,
    photoData,
  );
});
test("private crew lifecycle, media and scheduling", async () => {
  const [a, b, c] = await Promise.all(["titan", "eclair", "flamme"].map(account));
  const handles = [];
  for (const user of [a, b, c]) {
    await user.connected("sync");
    handles.push(await user.crew("enable", { alias: "Player " + user.id }));
  }
  const group = (await a.crew("create", { title: "Friends", emblem: "✦" })).groups[0];
  const G = { group: group.id };
  await c.crew("room", G, 403);
  await c.crew("join", { code: group.code }, 403);
  await a.crew("invite", { code: handles[1].code });
  await a.crew("accept", { other: b.id }, 403);
  const result = await b.crew("accept", { other: a.id });
  assert.equal(result.links[0].look.robot, "Titan");
  assert(!("age" in result.links[0]));
  await a.crew("publish", { ...G, kind: "chat", body: "Before" });
  await b.crew("join", { code: group.code });
  assert.equal((await b.crew("room", G)).posts.length, 0);
  await b.crew("revoke", G, 403);
  assert.equal((await a.crew("revoke", G)).groups[0].code, null);
  const chat = (await b.crew("publish", { ...G, kind: "chat", body: "Hello" })).posts[0];
  assert.equal((await a.crew("react", { ...G, post: chat.id, reaction: "♥" })).posts[0].reactions.length, 1);
  await a.crew("publish", { ...G, kind: "comment", body: "Hello!", post: chat.id });
  await a.connected("memory");
  const memory = (await a.connected("memories"))[0].id;
  await b.crew("publish", { ...G, kind: "share", memory, consent: true }, 403);
  await a.crew("friendCard", { other: c.id, memory, consent: true }, 403);
  await a.crew("friendCard", { other: b.id, memory }, 400);
  await b.crew("friendCard", { other: a.id, memory, consent: true }, 403);
  const sent = await a.crew("friendCard", { other: b.id, memory, consent: true });
  assert.equal(sent.links[0].sent.look.robot, "Titan");
  const inbox = await b.crew("network");
  assert.deepEqual(inbox.links[0].received, sent.links[0].sent);
  assert.equal(inbox.links[0].sent, null);
  await a.crew("withdraw", { other: b.id });
  assert.equal((await b.crew("network")).links[0].received, null);
  await a.crew("publish", { ...G, kind: "share", memory }, 400);
  await a.crew("publish", { ...G, kind: "share", memory, consent: true });
  const data = "data:image/png;base64," + (await readFile("public/icons/arcade-192.png")).toString("base64");
  const photo = (await a.crew("publish", { ...G, kind: "media", data, consent: true })).posts[0];
  const path = "crew/media?post=" + photo.id;
  assert.equal((await call(path, null, b.cookie)).headers.get("content-type"), "image/webp");
  await call(path, null, c.cookie, 403);
  await b.crew("delete", { ...G, post: photo.id }, 403);
  await a.crew("delete", { ...G, post: photo.id });
  await call(path, null, b.cookie, 403);
  if (process.env.GB_TEST_VIDEO) {
    const movie = "data:video/webm;base64," + (await readFile(process.env.GB_TEST_VIDEO)).toString("base64");
    const clip = (await a.crew("publish", { ...G, kind: "media", data: movie, consent: true })).posts[0];
    const url = "crew/media?post=" + clip.id;
    const res = await call(url, null, b.cookie);
    assert.equal(res.headers.get("content-type"), "video/webm");
    assert.match(res.headers.get("cache-control"), /no-store/);
    const { Input, BufferSource, WEBM } = await import("mediabunny");
    const stream = new Input({ formats: [WEBM], source: new BufferSource(await res.arrayBuffer()) });
    try {
      assert.equal((await stream.getTracks()).length, 1);
      assert(await stream.getPrimaryVideoTrack());
      assert((await stream.computeDuration()) > 0);
    } finally {
      stream.dispose();
    }
    await call(url, null, c.cookie, 403);
    await a.crew("delete", { ...G, post: clip.id });
    await call(url, null, b.cookie, 403);
  }
  const quest = (await a.crew("publish", { ...G, kind: "challenge", mode: "looks" })).posts[0];
  const response = await b.crew("contribute", { ...G, post: quest.id, consent: true });
  assert.equal(response.posts.find((p) => p.parent === quest.id).card.look.robot, "Nova");
  const plan = (
    await a.crew("publish", {
      ...G,
      kind: "plan",
      list: ["c1", "b1"],
      starts: new Date(Date.now() + 600000).toISOString(),
    })
  ).posts[0];
  await b.crew("answer", { ...G, post: plan.id, response: "yes", goal: "Private" });
  const other = await a.crew("room", G);
  assert(!JSON.stringify(other).includes("Private"));
  assert.equal(other.posts[0].answers.length, 2);
  await b.crew("remind", { enabled: true });
  assert.equal((await b.crew("reminders")).id, plan.id);
  await c.connected("start", { shared: plan.id, lang: "en" }, 403);
  const joined = await b.connected("start", { shared: plan.id, lang: "en" });
  assert.equal(joined.session.plan, "Push-Ups · Pull-Ups");
  await b.connected("finish", { sessionId: joined.session.id });
  const reported = await a.crew("report", { ...G, post: chat.id });
  assert(!reported.posts.find((p) => p.id === chat.id));
  // Returning to a group must not restore a previous membership's visibility.
  const leavingPhoto = (await b.crew("publish", { ...G, kind: "media", data, consent: true })).posts.find(
    (post) => post.mime,
  );
  const oldMedia = "crew/media?post=" + leavingPhoto.id;
  await call(oldMedia, null, a.cookie);
  const { code } = (await a.crew("renew", G)).groups[0];
  await b.crew("leave", G);
  await call(oldMedia, null, a.cookie, 403);
  assert.equal((await b.crew("uploads"))[0].id, leavingPhoto.id);
  await a.crew("eraseUpload", { post: leavingPhoto.id }, 403);
  await b.crew("join", { code });
  await call(oldMedia, null, a.cookie, 403);
  const returned = await a.crew("room", G);
  assert(!returned.posts.some((post) => post.author === b.id));
  assert.equal(returned.posts.find((post) => post.id === plan.id).answers.length, 1);
  await b.connected("start", { shared: plan.id, lang: "en" }, 403);
  await b.crew("eraseUpload", { post: leavingPhoto.id });
  assert.deepEqual(await b.crew("uploads"), []);
  await a.crew("block", { other: b.id });
  await b.crew("room", G, 403);
  await b.crew("invite", { code: handles[0].code }, 403);
});

test("French and English search and daily quest bonus", async () => {
  const a = await account("aube");
  assert.equal((await a.connected("sync")).state.robot, "Gaia");
  for (const [lang, query, name] of [
    ["fr", "poulet", "Blanc de poulet"],
    ["en", "banana", "Banana"],
    ["fr", "oeuf", "Œuf"],
  ]) {
    const { results } = await (await call("scan-food", { lang, query }, a.cookie)).json();
    assert(
      results.some((r) => r.name === name),
      query,
    );
  }
  const rank = () => call("rank?profileId=" + a.id, null, a.cookie).then((r) => r.json());
  const { todaysQuest } = await rank();
  await a.connected("quest", { exercise: todaysQuest.id, lang: "fr" });
  assert.equal((await rank()).points, 13);
  assert.equal((await rank()).questDoneToday, true);
});
test("concurrent saves have one winner and one conflict", async () => {
  const a = await account("sismique");
  const snap = await a.connected("sync");
  assert.equal(snap.state.robot, "Volcan");
  const results = await Promise.all(
    ["Nova", "Titan"].map((robot) =>
      fetch(new URL("/api/connected", base), {
        method: "POST",
        headers: { cookie: a.cookie, "content-type": "application/json" },
        body: JSON.stringify({
          profileId: a.id,
          op: "save",
          motion: "on",
          requestId: randomUUID(),
          version: snap.version,
          name: "",
          robot,
          gear: {},
        }),
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});
test("repeated profile creation, account settings, logout and origin handling", async () => {
  const a = await account(null);
  const replacement = { ...a.profile, name: "Different" };
  const retry = await (await call("profile", replacement, a.cookie)).json();
  assert.equal(retry.profile.id, a.id);
  assert.equal(retry.profile.name, "Fixture");
  const edit = await (await call("profile", { ...replacement, id: a.id }, a.cookie, 200, "PUT")).json();
  assert.equal(edit.profile.name, "Different");
  assert.equal((await a.connected("sync")).state.robot, "Nova");
  const own = { profileId: a.id, lang: "en", action: "sync" };
  await call("reminders", own, a.cookie);
  const other = await account("ombre");
  await call("reminders", own, other.cookie, 403);
  await call("reminders", { ...own, action: "off" }, a.cookie);
  const response = await fetch(new URL("/api/profile", base), {
    method: "POST",
    headers: { cookie: a.cookie, origin: "https://example.invalid", "content-type": "application/json" },
    body: JSON.stringify(replacement),
  });
  assert.equal(response.status, 403);
  const logout = await call("auth/logout", {}, a.cookie);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await (await call("auth/me", null, null)).json()).user, null);
});

test("crew invitation rotation, declined requests, expired access and consent", async () => {
  const first = await account("aube"),
    second = await account("titan");
  for (const u of [first, second]) await u.connected("sync");
  const old = await first.crew("enable", { alias: "Seed" });
  await second.crew("enable", { alias: "Bolt" });
  const rotated = await first.crew("rotate");
  assert.notEqual(rotated.code, old.code);
  await second.crew("invite", { code: old.code }, 403);
  await second.crew("invite", { code: rotated.code });
  const rejected = await first.crew("remove", { other: second.id });
  assert.deepEqual(rejected.links, []);
  await second.crew("invite", { code: rotated.code });
  await first.crew("accept", { other: second.id });
  const group = (await first.crew("create", { title: "Sky", emblem: "✦" })).groups[0];
  const G = { group: group.id };
  await first.crew("revoke", G);
  await second.crew("join", { code: group.code }, 403);
  const newGroup = (await first.crew("renew", G)).groups[0];
  await second.crew("join", { code: newGroup.code });
  await second.crew("publish", { ...G, kind: "media" }, 400);
  await second.crew("publish", { ...G, kind: "chat", body: "https://example.invalid" }, 400);
  await first.crew("remove", { other: second.id });
  await second.crew("room", G, 403);
});

test("delete one meal plan and isolate profiles", async () => {
  const a = await account("sylve"),
    b = await account("titan");
  const create = async () =>
    (await (await call("meal-plan", { profileId: a.id, calories: 2000, goal: "maintain" }, a.cookie)).json())
      .plan;
  const first = await create(),
    second = await create();
  assert.equal(second.items.length, 4);
  assert.equal(
    second.items.reduce((sum, i) => sum + i.calories, 0),
    second.totalCalories,
  );
  const del = (pid, cookie, status) =>
    call("meal-plan?profileId=" + pid + "&id=" + second.id, null, cookie, status, "DELETE");
  await del(a.id, b.cookie, 403);
  await del(b.id, b.cookie, 404);
  await del(a.id, a.cookie, 200);
  await del(a.id, a.cookie, 404);
  const remaining = (await (await call("meal-plan?profileId=" + a.id, null, a.cookie)).json()).plans;
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, first.id);
  assert.equal(remaining[0].items.length, 4);
});

test("Wrapped uses real dates, ignores empty sessions, merges translated exercise names, handles ties", async () => {
  const a = await account("volcan");
  const run = a.connected;
  await run("sync");
  const { session } = await run("start");
  await run("finish", { sessionId: session.id });
  const period = new Date().toISOString().slice(0, 7);
  assert.equal((await run("wrapped", { period })).sessions, 0);
  const log = (exerciseName, day, kcal = 10) => legacyLog(a.id, "2024-02-" + day, exerciseName, kcal);
  await log("Push-Ups", "01");
  await log("Pompes", "01");
  await log("Bench Press", "02");
  await log("Private custom label", "04");
  const old = await run("wrapped", { period: "2024-02" });
  assert.equal(old.favorite, null);
  assert.equal(old.blocks, 1);
  assert.equal(old.elapsed, 5);
  assert.equal(old.energy, 40);
  assert.equal(old.sessions, 0);
  await log("Pompes", "29");
  const rec = await run("wrapped", { period: "2024-02" });
  assert.equal(rec.favorite, "c1");
  assert.equal(rec.energy, 50);
  assert.equal(rec.blocks, 2);
  const year = await run("wrapped", { period: "2024" });
  assert.equal(year.blocks, 1);
  assert.equal(year.elapsed, 12);
  await run("memory", {
    period: "2024-02",
    metrics: ["regularity", "favorite", "extra"],
    lines: ["regularity 2/5", "favorite c1"],
  });
  assert.deepEqual((await run("memories"))[0].card.lines, ["regularity 2/5", "favorite c1"]);
});
test("Circuit challenge requires a completed score and consent", async () => {
  const a = await account("flamme"),
    b = await account("titan");
  for (const u of [a, b]) await u.connected("sync");
  const invite = await a.crew("enable", { alias: "First" });
  await b.crew("enable", { alias: "Second" });
  await b.crew("invite", { code: invite.code });
  await a.crew("accept", { other: b.id });
  const group = (await a.crew("create", { title: "Workshop", emblem: "✦" })).groups[0];
  await b.crew("join", { code: group.code });
  const challenge = (await a.crew("publish", { group: group.id, kind: "challenge", mode: "score" })).posts[0];
  const post = { group: group.id, post: challenge.id };
  await b.crew("contribute", { ...post, consent: true }, 400);
  await b.connected("game", { game: "circuit", ms: 375 });
  await b.crew("contribute", post, 400);
  await b.crew("contribute", { ...post, consent: true });
  const room = await a.crew("room", { group: group.id });
  assert.equal(room.posts.find((r) => r.parent === challenge.id).body, "circuit 375");
});

test("exercise entries use one mode, server tempo and independent active minutes", async () => {
  const { id, cookie, connected: run } = await account("titan");
  await run("sync");
  const sessionId = (await run("start")).session.id;
  const reps = { mode: "reps", exercise: "a1", sets: 3, reps: "10", sessionId, lang: "fr" };
  const timed = {
    mode: "time",
    exercise: "ca8",
    sets: null,
    duration: 2.5,
    reps: "2.5 min",
    sessionId,
    lang: "fr",
  };
  for (const entry of [
    { ...reps, sets: 0 },
    { ...reps, reps: "0" },
    { ...reps, reps: "1.5" },
    { ...reps, exercise: "ca1" },
    { ...timed, exercise: "a1" },
    { ...timed, duration: -1 },
    { ...timed, sets: 3 },
  ])
    await run("log", entry, 400);
  await run("log", reps);
  await run("log", { ...reps, duration: 400 });
  await run("log", timed);
  assert.equal((await run("sync")).session.count, 3);
  await run("finish", { sessionId });
  const rows = (await (await call("workout-log?profileId=" + id, null, cookie)).json()).logs;
  assert.equal(rows.length, 3);
  for (const row of rows.filter((e) => e.exerciseName === "Curl Biceps")) {
    assert.equal(row.reps, "10");
    assert.equal(row.sets, 3);
    assert.equal(row.duration, 2);
    assert.equal(row.caloriesBurned, 8);
  }
  assert.equal(rows.filter((e) => e.exerciseName === "Curl Biceps").length, 2);
  const dance = rows.find((e) => e.exerciseName === "Danse sans saut");
  assert.equal(dance.sets, null);
  assert.equal(dance.reps, "2.5 min");
  assert.equal(dance.caloriesBurned, 14);
});

test("monthly Wrapped is activity-gated, private and shown only once across devices", async () => {
  const a = await account("nova"),
    b = await account("titan");
  const now = new Date();
  const period = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const monthly = async (user, body = {}) =>
    (
      await call("connected", { op: "monthly", profileId: user.id, zone: "UTC", ...body }, user.cookie)
    ).json();
  await a.connected("sync");
  assert.equal(await monthly(a), null);
  const log = (logDate) => legacyLog(a.id, logDate, "Pompes", 9);
  await log(now.toISOString().slice(0, 10));
  assert.equal(await monthly(a), null);
  await log(period + "-14");
  const { session } = await a.connected("start");
  assert.deepEqual(await monthly(a), { retry: true });
  await a.connected("finish", { sessionId: session.id });
  const claims = await Promise.all([monthly(a), monthly(a)]);
  assert.equal(claims.filter((c) => c.retry).length, 1);
  const view = claims.find((c) => c.receipt);
  assert.equal(view.period, period);
  assert.equal(view.recap.energy, 9);
  assert.deepEqual(view.recap, await a.connected("wrapped", { period }));
  await call("connected", { op: "monthly", profileId: a.id }, b.cookie, 403);
  await b.connected("wrappedOpened", { receipt: view.receipt }, 404);
  assert.equal(await monthly(b), null);
  for (let n = 0; n < 2; n++)
    assert.equal((await a.connected("wrappedOpened", { receipt: view.receipt })).ok, true);
  assert.equal(await monthly(a), null);
  assert.deepEqual(await a.connected("memories"), []);
  assert.deepEqual(view.recap, await a.connected("wrapped", { period }));
  await call("cron/robot", null, a.cookie, 401);
});

const utcDay = () => new Date().toISOString().slice(0, 10);
const todayLog = async (a, date = utcDay()) =>
  (await call("workout-log?profileId=" + a.id + "&date=" + date, null, a.cookie)).json();
const dayColor = async (a, date = utcDay()) => {
  const res = await call(
    "activity-calendar?profileId=" + a.id + "&month=" + date.slice(0, 7),
    null,
    a.cookie,
  );
  return (await res.json()).days[date];
};

test("a daily quest alone never starts a session or colors the workout calendar", async () => {
  const a = await account("titan");
  const run = a.connected;
  await run("sync");
  const rank = async () => (await call("rank?profileId=" + a.id, null, a.cookie)).json();
  const exercise = (await rank()).todaysQuest.id;
  const entry = { sessionId: null, exercise, mode: "reps", sets: 1, reps: "1", duration: 1234 };
  await run("log", entry, 409);
  await run("log", { ...entry, exercise: "ca2", mode: "time", sets: null, quest: true }, 409);
  await run("quest", { exercise: "not-today" }, 409);
  await call(
    "workout-log",
    {
      profileId: a.id,
      category: "cardio",
      exerciseName: "test",
      duration: 9,
      logDate: utcDay(),
    },
    a.cookie,
    405,
  );
  assert.equal((await todayLog(a)).logs.length, 0);
  const requestId = randomUUID();
  await run("quest", { ...entry, lang: "fr", caloriesBurned: 10000, requestId });
  await run("quest", { exercise, requestId });
  await run("quest", { exercise, lang: "en" });
  const result = await todayLog(a);
  assert.equal(result.logs.length, 1);
  assert.equal(result.logs[0].quest, true);
  assert.equal(result.logs[0].sessionId, null);
  assert(result.logs[0].duration < 1234 && result.energy < 10000);
  assert.equal(result.energy, result.logs[0].caloriesBurned);
  assert.equal(result.completedMs, 0);
  assert.equal(result.live, null);
  assert.equal((await rank()).questDoneToday, true);
  assert.equal((await rank()).points, 13);
  assert.equal(await dayColor(a), undefined);
  assert.deepEqual(await run("history"), []);
  assert.equal((await run("wrapped", { period: utcDay().slice(0, 7) })).sessions, 0);
  await call(
    "food-log",
    { profileId: a.id, foodName: "Sample", calories: 15, mealType: "lunch", logDate: utcDay() },
    a.cookie,
  );
  assert.equal(await dayColor(a), "food");
  const sessionId = (await run("start")).session.id;
  await run("log", { mode: "reps", exercise: "a1", sets: 3, reps: "10", sessionId });
  await run("finish", { sessionId });
  assert.equal(await dayColor(a), "both");
  const after = await todayLog(a);
  assert.equal(after.energy, result.energy + 8);
  assert.equal((await run("history"))[0].energy, 8);
  const id = after.logs.find((w) => !w.quest).id;
  await call("workout-log?id=" + id, null, a.cookie, 200, "DELETE");
  assert.equal(await dayColor(a), "food");
  assert.equal((await todayLog(a)).energy, result.energy);
  assert.equal((await todayLog(a)).completedMs, 0);
});

test("elapsed time counts each timer once, subtracts rest and preserves the full day's energy", async () => {
  const a = await account("nova");
  const run = a.connected;
  await run("sync");
  const sessionId = (await run("start")).session.id;
  const log = { sessionId, mode: "reps", exercise: "a1", sets: 3, reps: "10" };
  await run("log", { ...log, sessionId: randomUUID() }, 409);
  await run("log", log);
  await run("log", { ...log, mode: "time", exercise: "ca8", sets: null, duration: 2.5 });
  await run("pause", { sessionId });
  await run("log", log, 409);
  await testQuery(
    `UPDATE gb_sessions SET started=paused-interval '31 minutes 10 seconds', rest_ms=330000
     WHERE id=$1 AND profile_id=$2`,
    [sessionId, a.id],
  );
  const live = await todayLog(a);
  assert.equal(live.completedMs, 0);
  assert.equal(
    Date.parse(live.live.paused) - Date.parse(live.live.started) - Number(live.live.rest_ms),
    1540000,
  );
  assert.equal(live.energy, 22);
  await run("finish", { sessionId });
  assert.equal((await todayLog(a)).completedMs, 1540000, "finishing while paused must keep the frozen time");
  await run("log", log, 409);
  await testQuery(
    `UPDATE gb_sessions SET started=ended-interval '31 minutes 10.7 seconds',rest_ms=330000
     WHERE id=$1 AND profile_id=$2`,
    [sessionId, a.id],
  );
  const saved = await todayLog(a);
  assert.equal(saved.live, null);
  assert.equal(saved.completedMs, 1540000);
  assert.equal(saved.energy, 22);
  assert.equal(await dayColor(a), "workout");
  const next = (await run("start")).session.id;
  for (let n = 0; n < 50; n++) await run("log", { ...log, sessionId: next });
  await run("finish", { sessionId: next });
  await testQuery(
    `UPDATE gb_sessions SET started=ended-interval '3 minutes 0.6 seconds',rest_ms=40000
     WHERE id=$1 AND profile_id=$2`,
    [next, a.id],
  );
  const day = await todayLog(a);
  const history = await run("history");
  assert.equal(history.length, 2);
  assert.equal(day.logs.length, 52);
  assert.equal(day.energy, 422);
  assert.equal(
    day.energy,
    history.reduce((n, w) => n + w.energy, 0),
  );
  assert.equal(day.completedMs, (25 * 60 + 40 + 2 * 60 + 20) * 1000);
  const recap = await run("wrapped", { period: utcDay().slice(0, 7) });
  assert.equal(recap.sessions, 2);
  assert.equal(recap.energy, day.energy);
  const b = await account("gaia");
  assert.deepEqual(await todayLog(b), { logs: [], completedMs: 0, live: null, energy: 0 });
  assert.equal(await dayColor(b), undefined);
});

test("overnight sessions stay together by UTC end date and legacy entries remain available", async () => {
  const a = await account("sylve");
  const run = a.connected;
  await run("sync");
  const sessionId = (await run("start")).session.id;
  await run("log", { sessionId, mode: "time", exercise: "ca8", duration: 2.5, sets: null });
  await run("finish", { sessionId });
  await testQuery(
    `UPDATE gb_sessions SET started='2024-02-29 23:56Z', ended='2024-03-01 00:04Z',rest_ms=150000
     WHERE id=$1 AND profile_id=$2`,
    [sessionId, a.id],
  );
  await testQuery("UPDATE workout_logs SET log_date='2024-02-29' WHERE profile_id=$1", [a.id]);
  assert.equal((await todayLog(a, "2024-03-01")).completedMs, 330000);
  assert.equal((await todayLog(a, "2024-02-29")).energy, 0);
  assert.equal(await dayColor(a, "2024-02-29"), undefined);
  assert.equal(await dayColor(a, "2024-03-01"), "workout");
  assert.equal((await run("wrapped", { period: "2024-02" })).energy, null);
  assert.equal((await run("wrapped", { period: "2024-03" })).energy, 14);
  await legacyLog(a.id, "2024-02-29", "Fixture", 7);
  assert.equal(await dayColor(a, "2024-02-29"), "workout");
  assert.equal((await todayLog(a, "2024-02-29")).energy, 7);
});

async function players() {
  const users = await Promise.all(["nova", "titan", "sylve"].map(account));
  for (const user of users) {
    await user.connected("sync");
    user.code = (await user.crew("enable", { alias: "Pixel " + user.id })).code;
  }
  return users;
}
async function link(a, b) {
  await a.crew("invite", { code: b.code });
  await b.crew("accept", { other: a.id });
}

test("private chat requires accepted friendship, deduplicates sends and respects reports and blocks", async () => {
  const [a, b, c] = await players();
  const toB = { other: b.id },
    toA = { other: a.id };
  await a.crew("invite", { code: b.code });
  const send = { ...toB, nonce: randomUUID(), body: "One quick game?" };
  await a.crew("sendDirect", send, 403);
  await b.crew("accept", toA);
  await a.crew("sendDirect", { ...send, body: "test@example.invalid" }, 400);
  const one = (await a.crew("sendDirect", send)).items[0];
  assert.equal((await a.crew("sendDirect", send)).items.length, 1);
  assert.equal((await b.crew("network")).links[0].unread, true);
  await c.crew("direct", toA, 403);
  assert.equal((await b.crew("direct", toA)).items[0].body, send.body);
  assert.equal((await b.crew("network")).links[0].unread, false);
  await b.crew("deleteDirect", { ...toA, post: one.id }, 403);
  await b.crew("sendDirect", { ...toA, nonce: randomUUID(), body: "Ready!" });
  assert.equal((await a.crew("direct", toB)).items[1].body, "Ready!");
  assert.equal((await b.crew("reportDirect", { ...toA, post: one.id })).items.length, 1);
  const removable = await a.crew("sendDirect", { ...send, nonce: randomUUID() });
  await a.crew("deleteDirect", { ...toB, post: removable.items[1].id });
  assert.equal((await b.crew("direct", toA)).items.length, 1);
  await b.crew("block", toA);
  await a.crew("direct", toB, 403);
  await a.crew("sendDirect", send, 403);
  await b.crew("unblock", toA);
  await link(a, b);
  assert.deepEqual((await b.crew("direct", toA)).items, []);
});

test("friend selection and named groups require invitation, consent and current membership", async () => {
  const [a, b, c] = await players();
  await link(a, b);
  const options = { title: "Night Owls", emblem: "☾" };
  await a.crew("create", { ...options, friends: [b.id, c.id] }, 403);
  assert.equal((await b.crew("network")).invitations.length, 0);
  assert.equal((await a.crew("network")).groups.length, 0);
  await link(a, c);
  await a.crew("create", { ...options, friends: [b.id, b.id] }, 400);
  const group = (await a.crew("create", { ...options, friends: [b.id, c.id] })).openGroup;
  const G = { group };
  assert.equal((await a.crew("room", G)).invited.length, 2);
  await b.crew("room", G, 403);
  assert.equal((await b.crew("network")).invitations[0].title, options.title);
  await a.crew("publish", { ...G, kind: "chat", body: "Before joining" });
  await b.crew("acceptGroup", G);
  assert.equal((await b.crew("room", G)).posts.length, 0);
  await b.crew("inviteGroup", { ...G, friends: [c.id] }, 403);
  await c.crew("declineGroup", G);
  await c.crew("acceptGroup", G, 403);
  await a.crew("inviteGroup", { ...G, friends: [c.id] });
  await a.crew("cancelInvite", { ...G, other: c.id });
  await c.crew("acceptGroup", G, 403);
  await a.crew("inviteGroup", { ...G, friends: [c.id] });
  await c.crew("acceptGroup", G);
  const room = await c.crew("room", G);
  assert.equal(room.members.length, 3);
  assert.equal(room.invited.length, 0);
  await b.crew("direct", { other: c.id }, 403);
  await c.crew("publish", { ...G, kind: "chat", body: "Hello together!" });
  assert.equal((await b.crew("room", G)).posts.length, 1);
  const challenge = (await b.crew("publish", { ...G, kind: "challenge", mode: "looks" })).posts[0];
  await c.crew("contribute", { ...G, post: challenge.id, consent: true });
  await c.crew("contribute", { ...G, post: challenge.id, consent: true }, 409);
  await b.crew("block", { other: c.id });
  await b.crew("room", G, 403);
  await a.crew("inviteGroup", { ...G, friends: [b.id] });
  await b.crew("acceptGroup", G, 403);
  await a.crew("block", { other: c.id });
  await c.crew("room", G, 403);
});

test("session shares keep private fields out and capture deletion only touches the owner's robot image", async () => {
  const [a, b] = await players();
  await link(a, b);
  const group = (await a.crew("create", { title: "Together", emblem: "✦", friends: [b.id] })).openGroup;
  await b.crew("acceptGroup", { group });
  const sessionId = (await a.connected("start", { plan: "SECRET" })).session.id;
  const share = { group, sessionId, kind: "session", consent: true };
  await a.crew("publish", share, 400);
  await a.connected("log", { sessionId, exercise: "c1", mode: "reps", sets: 2, reps: "10" });
  await a.connected("finish", { sessionId });
  await b.crew("publish", share, 400);
  await a.crew("publish", { ...share, consent: false }, 400);
  const hidden = (await a.crew("publish", share)).posts[0];
  assert.equal(hidden.body, "");
  const detailed = (await a.crew("publish", { ...share, details: true })).posts[0];
  assert.match(detailed.body, /^1 \d+:\d\d$/);
  assert(!JSON.stringify(detailed).includes(sessionId));
  assert(!JSON.stringify(detailed).includes("SECRET"));
  const period = utcDay().slice(0, 7);
  await a.connected("memory", { period });
  await a.connected("memory");
  const [capture, card] = await a.connected("memories");
  await b.connected("deleteCapture", { memory: capture.id }, 404);
  await a.connected("deleteCapture", { memory: card.id }, 404);
  await a.crew("friendCard", { other: b.id, memory: capture.id, consent: true });
  await a.connected("deleteCapture", { memory: capture.id });
  assert.deepEqual(await a.connected("memories"), [card]);
  await a.crew("publish", { group, kind: "share", memory: capture.id, consent: true }, 403);
  assert.deepEqual((await b.crew("network")).links[0].received, capture.card);
  assert.equal((await a.connected("history"))[0].count, 1);
});

test("photo deletion requires ownership and a current version and preserves other gallery items", async () => {
  const a = await account("nova"),
    b = await account("sylve");
  const save = (value) =>
    call("gallery", { profileId: a.id, photoData: "data:image/png;base64," + value }, a.cookie);
  const load = () =>
    call("gallery?profileId=" + a.id, null, a.cookie)
      .then((r) => r.json())
      .then((d) => d.photos);
  const del = (p, cookie, status, profileId = a.id) =>
    call("gallery", { id: p.id, rev: p.rev, profileId }, cookie, status, "DELETE");
  await a.connected("sync");
  await a.connected("memory");
  const period = utcDay().slice(0, 7);
  const sid = (await a.connected("start", { plan: "" })).session.id;
  await a.connected("log", { sessionId: sid, exercise: "c1", mode: "reps", sets: 1, reps: "5" });
  await a.connected("finish", { sessionId: sid });
  await a.connected("memory", { period });
  const cards = await a.connected("memories");
  assert.deepEqual(
    (await a.connected("memories", { kind: "robot" })).map((c) => c.kind),
    ["robot"],
  );
  assert.deepEqual(
    (await a.connected("memories", { kind: "wrapped" })).map((c) => c.kind),
    ["wrapped"],
  );
  await save("AQID");
  const [old] = await load();
  assert(old.rev);
  await del(old, b.cookie, 403);
  await del(old, b.cookie, 409, b.id);
  await del({ ...old, rev: null }, a.cookie, 400);
  await del(old, null, 403);
  await save("BAUG");
  await del(old, a.cookie, 409);
  const [fresh] = await load();
  assert.equal(old.id, fresh.id);
  assert.notEqual(old.rev, fresh.rev);
  await testQuery(
    "INSERT INTO progress_photos(profile_id,month_key,photo_data) VALUES ($1,'2020-03','data:image/png;base64,BgM=')",
    [a.id],
  );
  await del(fresh, a.cookie, 200);
  await del(fresh, a.cookie, 409);
  assert.deepEqual(
    (await load()).map((p) => p.monthKey),
    ["2020-03"],
  );
  assert.deepEqual(await a.connected("memories"), cards);
});

test("crew alerts are private, deduplicated and invalidated on read, cancellation, blocks and leaving", async () => {
  const [a, b, c] = await players();
  const read = (who) => who.crew("alerts");
  const kinds = async (who) => (await read(who)).map((i) => i.kind);
  await a.crew("invite", { code: b.code });
  assert.deepEqual(await kinds(b), ["friend"]);
  assert.deepEqual(await kinds(a), []);
  await c.crew("alerts", { profileId: b.id }, 403);
  await b.crew("accept", { other: a.id });
  assert.deepEqual(await kinds(b), []);
  const send = { body: "Good morning", other: b.id, nonce: randomUUID() };
  await a.crew("sendDirect", send);
  const note = (await read(b))[0];
  assert.deepEqual(Object.keys(note).sort(), ["id", "kind", "source", "topic"]);
  assert.equal(note.topic, a.id);
  assert.equal(note.kind, "direct");
  await a.crew("sendDirect", send);
  assert.deepEqual(await read(b), [note]);
  await c.crew("readAlerts", { ids: [note.id] });
  assert.deepEqual(await read(b), [note]);
  await a.crew("sendDirect", { ...send, nonce: randomUUID() });
  await b.crew("readAlerts", { ids: [note.id] });
  assert.deepEqual(await kinds(b), ["direct"]);
  await b.crew("direct", { other: a.id });
  assert.deepEqual(await read(b), []);
  const group = (await a.crew("create", { title: "Sky", emblem: "✦", friends: [b.id] })).openGroup;
  assert.deepEqual(await kinds(b), ["invite"]);
  await a.crew("cancelInvite", { group, other: b.id });
  assert.deepEqual(await kinds(b), []);
  await a.crew("inviteGroup", { group, friends: [b.id] });
  await b.crew("acceptGroup", { group });
  await a.crew("publish", { group, kind: "chat", body: "Morning" });
  await a.crew("publish", { group, kind: "challenge", mode: "looks" });
  await a.crew("publish", {
    group,
    kind: "plan",
    list: ["c1"],
    starts: new Date(Date.now() + 3600000).toISOString(),
  });
  assert.deepEqual(await kinds(b), ["plan", "challenge", "chat"]);
  assert.deepEqual(await kinds(a), []);
  assert.deepEqual(await kinds(c), []);
  const [plan] = await read(b);
  await b.crew("readAlerts", { ids: [plan.id] });
  assert.deepEqual(await kinds(b), ["challenge", "chat"]);
  await b.crew("leave", { group });
  assert.deepEqual(await kinds(b), []);
  await a.crew("sendDirect", { ...send, nonce: randomUUID() });
  await b.crew("block", { other: a.id });
  assert.deepEqual(await kinds(b), []);
});
