"use client";
import NextImage from "next/image";
import { useEffect, useState } from "react";
import { useCopy, useHub } from "./Hub";
import { reactions, type Post, type Group, type Room, type Run } from "@/lib/connected/crew";
import { compress } from "@/lib/connected/media";
import { translateExercise } from "@/lib/exercise-i18n";
import { exercises } from "@/lib/exercises-db";
import { CardView, type Memory } from "./Memories";
import { lane, type Lane } from "@/lib/connected/alerts";
import { Dot, useAlerts, useViewed } from "./CrewAlerts";
import { Composer, Stream, useWords } from "./Chat";
import { SessionShare } from "./Sharing";
import Sprite from "./Sprite";

type Props = { group: Group; room: Room; run: Run; busy: boolean };
function Attachment({ run, busy, close }: { run: Run; busy: boolean; close: () => void }) {
  const w = useWords(),
    { read } = useHub(),
    { lang, tr } = useCopy();
  const [mode, pick] = useState<"media" | "capture">("media"),
    [file, change] = useState<File | null>(null),
    [consent, agree] = useState(false),
    [converting, wait] = useState(false),
    [bad, fail] = useState(false);
  const [memories, list] = useState<Memory[]>([]),
    [memory, choose] = useState(0);
  useEffect(() => {
    if (mode !== "capture") return;
    read<Memory[]>("memories")
      .then(list)
      .catch(() => fail(true));
  }, [read, mode]);
  async function share() {
    wait(true);
    fail(false);
    try {
      const fields =
        mode === "media" && file ? { kind: "media", data: await compress(file) } : { kind: "share", memory };
      if (await run("publish", { ...fields, consent })) close();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gb-stack gb-card">
      <div className="gb-tabs">
        {(["media", "capture"] as const).map((k) => (
          <button
            key={k}
            disabled={converting}
            aria-pressed={mode === k}
            onClick={() => {
              pick(k);
              agree(false);
              fail(false);
            }}
          >
            {w(k)}
          </button>
        ))}
      </div>
      {mode === "media" ? (
        <>
          <label>
            {w("media")}
            <input
              type="file"
              disabled={converting}
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => {
                change(e.target.files?.[0] ?? null);
                e.target.value = "";
                agree(false);
                fail(false);
              }}
            />
          </label>
          <small>
            {file?.name} {w("limit")}
          </small>
          <small>{w("safe")}</small>
        </>
      ) : (
        <>
          <label>
            {w("select")}
            <select
              disabled={converting}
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
      <label>
        <input
          type="checkbox"
          disabled={converting}
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
        />
        {w("consent")}
      </label>
      {bad && <p role="alert">{mode === "capture" ? tr("failed") : w("invalidMedia")}</p>}
      <button
        className="gb-action"
        disabled={busy || converting || !consent || (mode === "media" ? !file : !memory)}
        onClick={share}
      >
        {converting ? tr("loading") : w("share")}
      </button>
      <button className="gb-btn" disabled={busy || converting} onClick={close}>
        {tr("cancel")}
      </button>
    </div>
  );
}

function Planner({ busy, run, close }: { busy: boolean; run: Run; close: () => void }) {
  const { lang, tr } = useCopy(),
    w = useWords();
  const [starts, date] = useState(""),
    [plan, setPlan] = useState<string[]>([]),
    [invalid, warn] = useState(false);
  return (
    <form
      className="gb-stack gb-card"
      onSubmit={async (e) => {
        e.preventDefault();
        const at = Date.parse(starts);
        if (!Number.isFinite(at) || at <= Date.now() || at > Date.now() + 365 * 86400000) {
          warn(true);
          return;
        }
        if (await run("publish", { kind: "plan", starts: new Date(at).toISOString(), list: plan })) close();
      }}
    >
      <label>
        {w("at")}
        <input
          required
          type="datetime-local"
          value={starts}
          onChange={(e) => {
            warn(false);
            date(e.target.value);
          }}
        />
      </label>
      {invalid && <p role="alert">{w("scheduleHint")}</p>}
      <label>
        {w("add")}
        <select
          value=""
          disabled={plan.length >= 16}
          onChange={(e) => {
            if (e.target.value) setPlan([...plan, e.target.value]);
          }}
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
        <button
          type="button"
          className="gb-btn"
          key={i}
          onClick={() => setPlan(plan.filter((_, k) => k !== i))}
        >
          {
            translateExercise(
              exercises.find((e) => e.id === id)!,
              lang,
            ).name
          }{" "}
          ×
        </button>
      ))}
      <small>{w("notice")}</small>
      <button className="gb-action" disabled={busy || !starts || !plan.length}>
        {w("schedule")}
      </button>
      <button className="gb-btn" type="button" onClick={close}>
        {tr("cancel")}
      </button>
    </form>
  );
}

export default function Lounge(props: Props & { initial: Lane }) {
  const { room, group, run, busy } = props;
  const w = useWords();
  const [tab, pick] = useState<Lane>(props.initial),
    [attach, toggle] = useState(false),
    [plan, create] = useState(false);
  const posts = room.posts.filter(
    (p) =>
      !p.parent &&
      (tab === "chats"
        ? ["chat", "media", "share"].includes(p.kind)
        : tab === "challenges"
          ? p.kind === "challenge"
          : ["plan", "session"].includes(p.kind)),
  );
  const { items } = useAlerts();
  const alerts = items.filter((a) => a.topic === group.id && lane(a.kind));
  useViewed(alerts.filter((a) => lane(a.kind) === tab && posts.some((p) => p.id === a.source)));
  const display = () => posts.map((p) => <Entry key={p.id} {...props} p={p} />);
  return (
    <>
      <div className="gb-stage gb-lounge">
        {room.members.map((m) => (
          <div key={m.id}>
            {m.look && <Sprite look={m.look} size={66} />}
            <small>{m.alias}</small>
          </div>
        ))}
      </div>
      {room.invited.length > 0 && (
        <small>
          {w("pendingGroup")} · {room.invited.map((i) => i.alias).join(", ")}
        </small>
      )}
      <div className="gb-tabs">
        {(["chats", "challenges", "sessions"] as const).map((k) => (
          <button
            aria-pressed={tab === k}
            key={k}
            onClick={() => {
              pick(k);
              toggle(false);
              create(false);
            }}
          >
            {w(k)}
            <Dot show={alerts.some((a) => lane(a.kind) === k)} />
          </button>
        ))}
      </div>
      {tab === "chats" ? (
        <>
          <Stream last={posts[0]?.id}>
            {posts.length ? display().reverse() : <p className="gb-zero">{w("startChat")}</p>}
          </Stream>
          {attach ? (
            <Attachment run={run} busy={busy} close={() => toggle(false)} />
          ) : (
            <Composer
              busy={busy}
              send={(body) => run("publish", { kind: "chat", body })}
              extra={
                <button
                  aria-label={w("media") + " · " + w("capture")}
                  type="button"
                  className="gb-btn"
                  onClick={() => toggle(true)}
                >
                  +
                </button>
              }
            />
          )}
          <small>{w("directWarning")}</small>
        </>
      ) : (
        <>
          {tab === "challenges" ? (
            <div className="gb-row">
              {(["looks", "score"] as const).map((mode) => (
                <button
                  className="gb-btn"
                  key={mode}
                  disabled={busy}
                  onClick={() => run("publish", { kind: "challenge", mode })}
                >
                  + {w(mode === "looks" ? "challenge" : "score")}
                </button>
              ))}
            </div>
          ) : plan ? (
            <Planner run={run} busy={busy} close={() => create(false)} />
          ) : (
            <>
              <button className="gb-action" disabled={busy} onClick={() => create(true)}>
                + {w("newPlan")}
              </button>
              <SessionShare group={group.id} onShared={() => void run("room")} />
            </>
          )}
          {posts.length ? display() : !plan && <p className="gb-zero">{w("empty")}</p>}
        </>
      )}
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
  const chat = ["chat", "media", "share"].includes(p.kind);
  const added =
    p.body === "looks" &&
    room.posts.some((r) => r.kind === "entry" && r.author === profileId && r.parent === p.id);
  const comments = room.posts.filter((r) => r.parent === p.id);
  return (
    <article className={chat ? "gb-bubble" : "gb-card gb-stack"} data-mine={p.author === profileId}>
      <div className="gb-row">
        <b>{author(p.author)}</b>
        <small>
          {chat
            ? new Date(p.created).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })
            : new Date(p.created).toLocaleString(lang)}
        </small>
      </div>
      {p.kind === "chat" && <p>{p.body}</p>}
      {p.kind === "session" && (
        <>
          <p>{w("session")}</p>
          {p.body && (
            <strong>
              {tr("log")} · {p.body.split(" ")[0]} · {p.body.split(" ")[1]}
            </strong>
          )}
        </>
      )}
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
            disabled={busy || added}
            onClick={() => {
              if (confirm(w("consent"))) void run("contribute", { post: p.id, consent: true });
            }}
          >
            {w(added ? "challengeDone" : p.body === "score" ? "best" : "contribute")}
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
      {p.kind === "challenge" && comments.some((c) => c.kind === "entry") && (
        <div className="gb-team-entries">
          {comments
            .filter((c) => c.kind === "entry")
            .map((c) => (
              <div key={c.id}>
                {c.card ? (
                  <Sprite look={c.card.look} size={62} />
                ) : (
                  <b>
                    {tr(c.body.split(" ")[0] as "colors" | "dots" | "circuit")} · {c.body.split(" ")[1]} ms
                  </b>
                )}
                <small>{author(c.author)}</small>
              </div>
            ))}
        </div>
      )}
      <details className="gb-chat-options">
        <summary aria-label={w("reactions")}>
          {chat ? "···" : w("reactions")} {comments.length ? " · " + comments.length : ""}{" "}
          {p.reactions.map((a) => a.reaction).join(" ")}
        </summary>
        <div className="gb-stack">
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
        </div>
      </details>
    </article>
  );
}
