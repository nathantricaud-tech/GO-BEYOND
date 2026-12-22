"use client";
import NextImage from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCopy, useHub, post } from "./Hub";
import {
  emblems,
  reactions,
  crewText,
  type Network,
  type Room,
  type Post,
  type Group,
} from "@/lib/connected/crew";
import { compress } from "@/lib/connected/media";
import { translateExercise } from "@/lib/exercise-i18n";
import { exercises } from "@/lib/exercises-db";
import { CardView, type Memory } from "./Memories";
import Sprite from "./Sprite";
import { MyUploads } from "./Sharing";

type Data = Record<string, unknown>;
type Run = (op: string, data?: Data) => Promise<boolean>;
function useWords() {
  const { lang } = useCopy();
  return (key: keyof typeof crewText) => crewText[key][lang === "fr" ? 0 : 1];
}
export default function Crew() {
  const { profileId } = useHub(),
    { tr, lang } = useCopy(),
    w = useWords();
  const [net, setNet] = useState<Network | null | undefined>(),
    [group, choose] = useState<Group | null>(null),
    [room, setRoom] = useState<Room | null>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [alias, name] = useState(""),
    [friend, enter] = useState(""),
    [title, edit] = useState(""),
    [code, input] = useState(""),
    [emblem, pick] = useState(emblems[0]);
  const generation = useRef(0),
    writing = useRef(false);
  const request = useCallback(
    (op: string, data: Data = {}) => post("/api/crew", { op, profileId, ...data }),
    [profileId],
  );
  useEffect(() => {
    let active = true,
      inflight = false;
    const load = async () => {
      if (inflight || writing.current || document.hidden) return;
      const last = generation.current;
      inflight = true;
      try {
        const data = await (group ? request("room", { group: group.id }) : request("network"));
        if (!active || last !== generation.current) return;
        if (group) setRoom(data);
        else setNet(data);
        fail((prev) => (prev === "500" ? "" : prev));
      } catch (e) {
        if (!active || last !== generation.current) return;
        const code = e instanceof Error ? e.message : "500";
        fail(code);
        if (code === "403") setRoom(null);
      } finally {
        inflight = false;
      }
    };
    void load();
    const timer = setInterval(load, group ? 12000 : 20000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("online", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("online", load);
    };
  }, [request, group]);
  const run: Run = async (op, data = {}) => {
    if (writing.current) return false;
    writing.current = true;
    wait(true);
    fail("");
    generation.current++;
    try {
      const result = await request(op, { group: group?.id, ...data });
      generation.current++;
      if (result?.posts) setRoom(result);
      else {
        setNet(result);
        if (group) {
          choose(result.groups.find((g: Group) => g.id === group.id) ?? null);
          setRoom(null);
        }
      }
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "500");
      return false;
    } finally {
      writing.current = false;
      wait(false);
    }
  };
  const output =
    error === "429"
      ? w("rate")
      : error === "403"
        ? w("forbidden")
        : error === "400"
          ? w("invalid")
          : error === "415"
            ? w("invalidMedia")
            : tr("failed");
  return (
    <div className="gb-stack">
      <div className="gb-row">
        <h3>Beyond Crew</h3>
        <button
          className="gb-btn"
          disabled={busy}
          aria-label={group ? w("exit") : tr("refreshCrew")}
          onClick={() => {
            if (group) {
              choose(null);
              setRoom(null);
              fail("");
            } else void run("network");
          }}
        >
          {group ? w("exit") : "↻"}
        </button>
      </div>
      {error && <p role="alert">{output}</p>}
      {net === undefined && !error && <p>{tr("loading")}</p>}
      {net === null && (
        <>
          <p>{w("intro")}</p>
          <label>
            {w("alias")}
            <input maxLength={22} value={alias} onChange={(e) => name(e.target.value)} />
          </label>
          <button
            className="gb-action"
            disabled={busy || !alias.trim()}
            onClick={() => run("enable", { alias })}
          >
            {w("enable")}
          </button>
        </>
      )}
      {net && !group && (
        <>
          <p>{w("intro")}</p>
          <div className="gb-card gb-stack">
            <strong>{net.alias}</strong>
            <small>{w("code")}</small>
            <code>{net.code}</code>
            <button className="gb-btn" disabled={busy} onClick={() => run("rotate")}>
              {w("rotate")}
            </button>
          </div>
          <h3>{w("friends")}</h3>
          <input
            aria-label={w("invite")}
            value={friend}
            maxLength={16}
            placeholder={w("entry")}
            onChange={(e) => enter(e.target.value.trim())}
          />
          <button
            className="gb-action"
            disabled={busy || friend.length !== 16}
            onClick={async () => {
              if (await run("invite", { code: friend })) enter("");
            }}
          >
            {w("invite")}
          </button>
          {net.links.map((p) => (
            <div key={p.id} className="gb-card gb-stack">
              <div className="gb-row">
                <strong>{p.alias}</strong>
                {p.look ? <Sprite look={p.look} size={64} /> : <small>{w("pending")}</small>}
              </div>
              {p.received && (
                <details>
                  <summary>{w("received")}</summary>
                  <CardView card={p.received} />
                </details>
              )}
              {p.sent && (
                <details>
                  <summary>{w("sent")}</summary>
                  <CardView card={p.sent} />
                  <button className="gb-btn" disabled={busy} onClick={() => run("withdraw", { other: p.id })}>
                    {w("withdraw")}
                  </button>
                </details>
              )}
              <div className="gb-row">
                {!p.accepted && p.sender !== profileId && (
                  <button className="gb-action" onClick={() => run("accept", { other: p.id })}>
                    {w("accept")}
                  </button>
                )}
                <button
                  className="gb-btn"
                  onClick={() => {
                    if (!p.accepted || confirm(w("confirmRemove"))) void run("remove", { other: p.id });
                  }}
                >
                  {w(p.accepted ? "unfriend" : "deny")}
                </button>
                <button
                  className="gb-btn"
                  onClick={() => {
                    if (confirm(w("confirmBlock"))) void run("block", { other: p.id });
                  }}
                >
                  {w("block")}
                </button>
              </div>
            </div>
          ))}
          {net.blocked.map((p) => (
            <button key={p.id} className="gb-btn" onClick={() => run("unblock", { other: p.id })}>
              {p.alias} · {w("unblock")}
            </button>
          ))}
          <MyUploads />
          <h3>{w("groups")}</h3>
          <p>{w("rules")}</p>
          {net.groups.map((g) => (
            <button
              key={g.id}
              className="gb-action"
              onClick={() => {
                choose(g);
                fail("");
                setRoom(null);
              }}
            >
              {g.emblem} {g.title} ›
            </button>
          ))}
          <label>
            {w("entry")}
            <input value={code} maxLength={16} onChange={(e) => input(e.target.value.trim())} />
          </label>
          <button
            className="gb-btn"
            disabled={busy || code.length !== 16}
            onClick={async () => {
              if (await run("join", { code })) input("");
            }}
          >
            {w("join")}
          </button>
          <label>
            {w("group")}
            <input value={title} maxLength={32} onChange={(e) => edit(e.target.value)} />
          </label>
          <div className="gb-tabs">
            {emblems.map((e) => (
              <button key={e} aria-pressed={e === emblem} onClick={() => pick(e)}>
                {e}
              </button>
            ))}
          </div>
          <button
            className="gb-btn"
            disabled={busy || !title.trim()}
            onClick={async () => {
              if (await run("create", { title, emblem })) edit("");
            }}
          >
            {w("create")}
          </button>
          <label>
            <input
              type="checkbox"
              checked={net.reminders}
              onChange={() => run("remind", { enabled: !net.reminders })}
            />
            {w("remind")}
          </label>
        </>
      )}
      {group && net && (
        <>
          <strong>
            {group.emblem} {group.title}
          </strong>
          {group.creator === profileId ? (
            <details>
              <summary>{w("entry")}</summary>
              <div className="gb-stack">
                {group.code && (
                  <>
                    <code>{group.code}</code>
                    <small>
                      {w("expires")} {new Date(group.expires).toLocaleDateString(lang)}
                    </small>
                    <button className="gb-btn" onClick={() => run("revoke")}>
                      {w("revoke")}
                    </button>
                  </>
                )}
                <button className="gb-btn" onClick={() => run("renew")}>
                  {w("rotate")}
                </button>
              </div>
            </details>
          ) : (
            <button
              className="gb-btn"
              onClick={() => {
                if (confirm(w("confirmLeave"))) void run("leave");
              }}
            >
              {w("leave")}
            </button>
          )}
          {room ? (
            <Lounge group={group} room={room} run={run} busy={busy} />
          ) : (
            !error && <p>{tr("loading")}</p>
          )}
        </>
      )}
    </div>
  );
}
function Lounge({ group, room, run, busy }: { group: Group; room: Room; run: Run; busy: boolean }) {
  const { read } = useHub(),
    { lang, tr } = useCopy(),
    w = useWords();
  const [tab, pick] = useState<"chats" | "feed" | "calendar">("chats"),
    [consent, agree] = useState(false),
    [body, write] = useState("");
  const [file, setFile] = useState<File | null>(null),
    [converting, convert] = useState(false),
    [bad, fail] = useState(false);
  const [memories, list] = useState<Memory[]>([]),
    [memory, choose] = useState(0),
    [starts, date] = useState(""),
    [plan, setPlan] = useState<string[]>([]);
  useEffect(() => {
    read<Memory[]>("memories")
      .then(list)
      .catch(() => fail(true));
  }, [read]);
  const publish = async (kind: string, data: Data = {}) => {
    if (await run("publish", { kind, consent, ...data })) {
      agree(false);
      write("");
      setFile(null);
      setPlan([]);
      date("");
      choose(0);
    }
  };
  const posts = room.posts.filter(
    (p) =>
      !p.parent &&
      (tab === "chats"
        ? ["chat", "media"].includes(p.kind)
        : tab === "calendar"
          ? p.kind === "plan"
          : ["session", "challenge", "share"].includes(p.kind)),
  );
  return (
    <>
      <div className="gb-stage gb-lounge">
        {room.members.map((m) => (
          <div key={m.id}>
            {m.look && <Sprite look={m.look} size={68} />}
            <small>{m.alias}</small>
          </div>
        ))}
      </div>
      <div className="gb-tabs">
        {(["chats", "feed", "calendar"] as const).map((k) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              pick(k);
              agree(false);
              setFile(null);
            }}
          >
            {w(k)}
          </button>
        ))}
      </div>
      <p>{w("safe")}</p>
      {tab === "chats" && (
        <>
          <label>
            {w("message")}
            <textarea maxLength={350} value={body} onChange={(e) => write(e.target.value)} />
          </label>
          <button
            className="gb-action"
            disabled={busy || !body.trim()}
            onClick={() => publish("chat", { body })}
          >
            {w("send")}
          </button>
          <label>
            {w("media")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
                agree(false);
                fail(false);
              }}
            />
          </label>
          <small>
            {file?.name} · {w("limit")}
          </small>
        </>
      )}
      {tab === "feed" && (
        <>
          <div className="gb-row">
            {(["looks", "score"] as const).map((mode) => (
              <button
                className="gb-btn"
                key={mode}
                disabled={busy}
                onClick={() => publish("challenge", { mode })}
              >
                {w(mode === "looks" ? "challenge" : "score")} +
              </button>
            ))}
          </div>
          <label>
            {w("select")}
            <select
              value={memory}
              onChange={(e) => {
                choose(Number(e.target.value));
                agree(false);
              }}
            >
              <option value={0}>—</option>
              {memories.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.card.period ?? m.card.look.robot} · {new Date(m.at).toLocaleString(lang)}
                </option>
              ))}
            </select>
          </label>
          {memories
            .filter((m) => m.id === memory)
            .map((m) => (
              <CardView key={m.id} card={m.card} />
            ))}
        </>
      )}
      {(tab === "feed" || file) && (
        <label>
          <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
          {w("consent")}
        </label>
      )}
      {bad && (
        <p role="alert">
          {tr("failed")} {w("invalidMedia")}
        </p>
      )}
      {file && (
        <button
          className="gb-action"
          disabled={!consent || busy || converting}
          onClick={async () => {
            convert(true);
            fail(false);
            try {
              const data = await compress(file);
              await publish("media", { data });
            } catch {
              fail(true);
            } finally {
              convert(false);
            }
          }}
        >
          {converting ? tr("loading") : w("share")}
        </button>
      )}
      {tab === "feed" && (
        <>
          <button
            className="gb-action"
            disabled={busy || !consent || !memory}
            onClick={() => publish("share", { memory })}
          >
            {w("share")}
          </button>
          <button className="gb-btn" disabled={busy || !consent} onClick={() => publish("session")}>
            {w("sessionShare")}
          </button>
        </>
      )}
      {tab === "calendar" && (
        <>
          <label>
            {w("at")}
            <input type="datetime-local" value={starts} onChange={(e) => date(e.target.value)} />
          </label>
          <label>
            {w("add")}
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) setPlan([...plan, e.target.value]);
              }}
              disabled={plan.length >= 16}
            >
              <option value="">+</option>
              {exercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {translateExercise(e, lang).name}
                </option>
              ))}
            </select>
          </label>
          {plan.map((id, i) => (
            <button className="gb-btn" key={i} onClick={() => setPlan(plan.filter((_, k) => k !== i))}>
              {
                translateExercise(
                  exercises.find((e) => e.id === id)!,
                  lang,
                ).name
              }{" "}
              ×
            </button>
          ))}
          <button
            className="gb-action"
            disabled={busy || !starts || !plan.length}
            onClick={() => publish("plan", { starts: new Date(starts).toISOString(), list: plan })}
          >
            {w("schedule")}
          </button>
          <p>{w("notice")}</p>
        </>
      )}
      {!posts.length && <p>{w("empty")}</p>}
      {posts.map((p) => (
        <Entry key={p.id} p={p} room={room} group={group} run={run} busy={busy} />
      ))}
    </>
  );
}
function Entry({
  p,
  room,
  group,
  run,
  busy,
}: {
  p: Post;
  room: Room;
  group: Group;
  run: Run;
  busy: boolean;
}) {
  const { profileId, send, session, goTrain } = useHub(),
    { tr, lang } = useCopy(),
    w = useWords();
  const [comment, write] = useState(""),
    [goal, set] = useState(p.goal ?? "");
  const author = (id: number) => room.members.find((m) => m.id === id)?.alias;
  const controls = (row: Post) => (
    <div className="gb-row">
      {row.author !== profileId && (
        <button className="gb-btn" disabled={busy} onClick={() => run("report", { post: row.id })}>
          {w("report")}
        </button>
      )}
      {(row.author === profileId || group.creator === profileId) && (
        <button
          className="gb-btn"
          disabled={busy}
          onClick={() => {
            if (confirm(w("confirmDelete"))) void run("delete", { post: row.id });
          }}
        >
          {w("delete")}
        </button>
      )}
    </div>
  );
  const plan =
    p.kind === "plan"
      ? p.body
          .split(",")
          .map(
            (id) =>
              translateExercise(
                exercises.find((e) => e.id === id)!,
                lang,
              ).name,
          )
          .join(" · ")
      : "";
  const reply = p.answers.find((a) => a.member === profileId)?.response;
  const media = "/api/crew/media?post=" + p.id;
  return (
    <article className="gb-card gb-stack">
      <div className="gb-row">
        <strong>{author(p.author)}</strong>
        <small>{new Date(p.created).toLocaleString(lang)}</small>
      </div>
      {p.kind === "chat" && <p>{p.body}</p>}
      {p.kind === "session" && <p>{w("session")}</p>}
      {p.card && <CardView card={p.card} />}
      {p.mime &&
        (p.mime.startsWith("video") ? (
          <video controls preload="none" playsInline src={media} />
        ) : (
          <NextImage
            unoptimized
            width={1280}
            height={1280}
            style={{ width: "100%", height: "auto" }}
            loading="lazy"
            src={media}
            alt={w("media")}
          />
        ))}
      {p.kind === "challenge" && (
        <>
          <p>{w(p.body === "score" ? "score" : "challengeText")}</p>
          <button
            className="gb-btn"
            disabled={busy}
            onClick={() => {
              if (confirm(w("consent"))) void run("contribute", { post: p.id, consent: true });
            }}
          >
            {w(p.body === "score" ? "best" : "contribute")}
          </button>
        </>
      )}
      {p.starts && (
        <>
          <strong>{new Date(p.starts).toLocaleString(lang)}</strong>
          <p>{plan}</p>
          <label>
            {w("goal")}
            <input value={goal} maxLength={120} onChange={(e) => set(e.target.value)} />
          </label>
          <div className="gb-row">
            {(["yes", "no"] as const).map((response) => (
              <button
                className="gb-btn"
                key={response}
                disabled={busy}
                aria-pressed={reply === response}
                onClick={() => run("answer", { post: p.id, response, goal })}
              >
                {w(response)}
              </button>
            ))}
          </div>
          <p>
            {p.answers
              .map((a) => author(a.member) + " · " + w(a.response === "yes" ? "yes" : "no"))
              .join(", ")}
          </p>
          {reply === "yes" && (
            <button
              className="gb-action"
              disabled={busy || !!session}
              onClick={async () => {
                if (await send("start", { plan, shared: p.id, lang })) goTrain();
              }}
            >
              {w("joinSession")}
            </button>
          )}
        </>
      )}
      <div className="gb-row">
        {reactions.map((r) => (
          <button
            className="gb-btn"
            key={r}
            aria-pressed={p.reactions.some((a) => a.member === profileId && a.reaction === r)}
            disabled={busy}
            onClick={() => run("react", { post: p.id, reaction: r })}
          >
            {r} {p.reactions.filter((a) => a.reaction === r).length}
          </button>
        ))}
      </div>
      {room.posts
        .filter((r) => r.parent === p.id)
        .reverse()
        .map((r) => (
          <div key={r.id} className="gb-quote">
            <small>{author(r.author)}</small>
            {r.card ? (
              <Sprite look={r.card.look} />
            ) : (
              <p>
                {r.kind === "entry"
                  ? tr(r.body.split(" ")[0] as "colors" | "dots" | "circuit") +
                    " · " +
                    r.body.split(" ")[1] +
                    " ms"
                  : r.body}
              </p>
            )}
            {controls(r)}
          </div>
        ))}
      <input
        aria-label={w("reply")}
        placeholder={w("reply")}
        value={comment}
        maxLength={350}
        onChange={(e) => write(e.target.value)}
      />
      {comment.trim() && (
        <button
          className="gb-action"
          disabled={busy}
          onClick={async () => {
            if (await run("publish", { kind: "comment", post: p.id, body: comment })) write("");
          }}
        >
          {w("send")}
        </button>
      )}
      {controls(p)}
    </article>
  );
}
