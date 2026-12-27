"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCopy, useHub, post } from "./Hub";
import { emblems, type Network, type Room, type Link, type Run, type Group } from "@/lib/connected/crew";
import { CardView } from "./Memories";
import Sprite from "./Sprite";
import { MyUploads } from "./Sharing";
import { useWords, Direct } from "./Chat";
import Lounge from "./Lounge";
import { CrewNotificationSettings, Dot, useAlerts, useViewed } from "./CrewAlerts";
import { lane } from "@/lib/connected/alerts";

type Page = "home" | "add" | "create" | "friend" | "direct" | "settings" | "notifications" | "room";

function Code({ value }: { value: string }) {
  const w = useWords(),
    [state, set] = useState<"copyCode" | "copied" | "copyHelp">("copyCode");
  return (
    <div className="gb-code">
      <code>{value}</code>
      <button
        className="gb-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("copied");
          } catch {
            set("copyHelp");
          }
        }}
      >
        {w(state)}
      </button>
    </div>
  );
}

function Picker({
  friends,
  limit,
  selected,
  change,
}: {
  friends: Link[];
  limit: number;
  selected: number[];
  change: (ids: number[]) => void;
}) {
  const w = useWords();
  return (
    <div className="gb-stack">
      <small>
        {w("chooseFriends")} · {selected.length}/{limit}
      </small>
      {friends.map((f) => (
        <label key={f.id} className="gb-peer">
          {f.look && <Sprite still look={f.look} size={40} />}
          <b>{f.alias}</b>
          <input
            type="checkbox"
            checked={selected.includes(f.id)}
            disabled={!selected.includes(f.id) && selected.length >= limit}
            onChange={(e) =>
              change(e.target.checked ? [...selected, f.id] : selected.filter((id) => id !== f.id))
            }
          />
        </label>
      ))}
      <small>{w("groupHelp")}</small>
    </div>
  );
}

function Friend({ person: p, run, busy, chat }: { person: Link; run: Run; busy: boolean; chat: () => void }) {
  const w = useWords(),
    { tr } = useCopy();
  return (
    <div className="gb-stack">
      <div className="gb-stage gb-profile">
        {p.look && <Sprite look={p.look} size={118} pose="wave" />}
        <strong>{p.alias}</strong>
        <small>
          {p.look?.robot} · {tr("stage")} {p.look?.stage}
        </small>
      </div>
      <button className="gb-action" onClick={chat}>
        {w("privateChat")}
      </button>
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
      <details>
        <summary>{w("options")}</summary>
        <div className="gb-row">
          <button
            className="gb-btn"
            disabled={busy}
            onClick={() => {
              if (confirm(w("confirmRemove"))) void run("remove", { other: p.id });
            }}
          >
            {w("unfriend")}
          </button>
          <button
            className="gb-btn gb-danger"
            disabled={busy}
            onClick={() => {
              if (confirm(w("confirmBlock"))) void run("block", { other: p.id });
            }}
          >
            {w("block")}
          </button>
        </div>
      </details>
    </div>
  );
}
function GroupOptions({
  group,
  net,
  room,
  busy,
  run,
}: {
  group: Group;
  net: Network;
  room: Room;
  busy: boolean;
  run: Run;
}) {
  const { lang } = useCopy(),
    w = useWords(),
    { profileId } = useHub();
  const [chosen, select] = useState<number[]>([]);
  const eligible = net.links.filter(
    (f) => f.accepted && ![...room.members, ...room.invited].some((m) => m.id === f.id),
  );
  const remaining = 12 - room.members.length - room.invited.length;
  const ids = chosen.filter((id) => eligible.some((f) => f.id === id));
  return (
    <details className="gb-info">
      <summary>
        {w("groupInfo")} · {room.members.length}
      </summary>
      <div className="gb-stack gb-card">
        {room.members.length > 1 && (
          <details>
            <summary>{w("member")}</summary>
            {room.members
              .filter((m) => m.id !== profileId)
              .map((m) => (
                <div className="gb-row" key={m.id}>
                  {m.look && <Sprite still look={m.look} size={38} />}
                  <b>{m.alias}</b>
                  <button
                    className="gb-btn gb-danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(w("confirmBlock"))) void run("block", { other: m.id });
                    }}
                  >
                    {w("block")}
                  </button>
                </div>
              ))}
          </details>
        )}
        {group.creator === profileId ? (
          <>
            {remaining > 0 && eligible.length > 0 && (
              <details>
                <summary>{w("inviteMore")}</summary>
                <Picker friends={eligible} selected={ids} change={select} limit={remaining} />
                <button
                  className="gb-action"
                  disabled={busy || !ids.length}
                  onClick={async () => {
                    if (await run("inviteGroup", { friends: ids })) select([]);
                  }}
                >
                  {w("invite")}
                </button>
              </details>
            )}
            {room.invited.map((i) => (
              <div className="gb-row" key={i.id}>
                <small>
                  {i.alias} · {w("pending")}
                </small>
                <button
                  className="gb-btn"
                  disabled={busy}
                  onClick={() => run("cancelInvite", { other: i.id })}
                >
                  {w("revoke")}
                </button>
              </div>
            ))}
            <details>
              <summary>{w("entry")}</summary>
              <div className="gb-stack">
                <small>{w("rules")}</small>
                {group.code && (
                  <>
                    <Code key={group.code} value={group.code} />
                    <small>
                      {w("expires")} {new Date(group.expires).toLocaleDateString(lang)}
                    </small>
                    <button className="gb-btn" disabled={busy} onClick={() => run("revoke")}>
                      {w("revoke")}
                    </button>
                  </>
                )}
                <button className="gb-btn" disabled={busy} onClick={() => run("renew")}>
                  {w("rotate")}
                </button>
              </div>
            </details>
          </>
        ) : (
          <button
            className="gb-btn"
            disabled={busy}
            onClick={() => {
              if (confirm(w("confirmLeave"))) void run("leave");
            }}
          >
            {w("leave")}
          </button>
        )}
        <label>
          <input
            type="checkbox"
            checked={net.reminders}
            disabled={busy}
            onChange={() => run("remind", { enabled: !net.reminders })}
          />
          {w("remind")}
        </label>
      </div>
    </details>
  );
}

export default function Crew() {
  const { profileId } = useHub(),
    { tr } = useCopy(),
    w = useWords();
  const { target, consume, items: alerts } = useAlerts();
  const [start] = useState(target);
  const initial: Page = start?.kind === "direct" ? "direct" : start && lane(start.kind) ? "room" : "home";
  useEffect(() => {
    consume();
  }, [consume]);
  const [net, setNet] = useState<Network | null | undefined>(),
    [page, show] = useState<Page>(initial);
  const [focus, choose] = useState(initial !== "home" && start ? start.topic : 0),
    [room, setRoom] = useState<Room | null>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [alias, name] = useState(""),
    [code, input] = useState(""),
    [title, edit] = useState(""),
    [emblem, pick] = useState(emblems[0]),
    [selected, select] = useState<number[]>([]);
  const generation = useRef(0),
    writing = useRef(false);
  const group = page === "room" ? net?.groups.find((g) => g.id === focus) : undefined;
  const groupId = group?.id;
  const friends = net?.links.filter((p) => p.accepted) ?? [],
    person = friends.find((p) => p.id === focus);
  const pending = net?.links.filter((p) => !p.accepted) ?? [];
  useViewed(
    alerts.filter(
      (a) =>
        page === "home" &&
        ((a.kind === "friend" && pending.some((f) => f.id === a.topic)) ||
          (a.kind === "invite" && net?.invitations.some((i) => i.id === a.topic))),
    ),
  );
  const viewingChat = page === "direct" && net !== undefined;
  const request = useCallback(
    (op: string, data: Record<string, unknown> = {}) => post("/api/crew", { op, profileId, ...data }),
    [profileId],
  );
  function go(to: Page, id = 0) {
    generation.current++;
    show(to);
    choose(id);
    setRoom(null);
    fail("");
    input("");
    edit("");
    select([]);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    let active = true,
      inflight = false;
    const load = async () => {
      if (inflight || writing.current || document.hidden) return;
      const last = generation.current;
      inflight = true;
      try {
        const data = await (groupId ? request("room", { group: groupId }) : request("network"));
        if (!active || last !== generation.current) return;
        if (groupId) setRoom(data);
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
    if (viewingChat) return;
    void load();
    const timer = setInterval(load, groupId ? 4500 : 12000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("online", load);
    window.addEventListener("gb-crew-update", load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("online", load);
      window.removeEventListener("gb-crew-update", load);
    };
  }, [request, groupId, page, viewingChat]);
  const run: Run = async (op, data = {}) => {
    if (writing.current) return false;
    writing.current = true;
    wait(true);
    fail("");
    const ticket = ++generation.current;
    try {
      const result = await request(op, { group: groupId, ...data });
      if (ticket !== generation.current) return false;
      if (op !== "room" && op !== "network") window.dispatchEvent(new Event("gb-alerts"));
      if (result?.posts) setRoom(result);
      else {
        setNet(result);
        if (result?.openGroup) go("room", result.openGroup);
        else if (["invite", "remove", "block", "leave"].includes(op)) go("home");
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
        : error === "409"
          ? w("expired")
          : error === "400"
            ? w("invalid")
            : error === "415"
              ? w("invalidMedia")
              : tr("failed");
  const home = page === "home";
  const chosen = selected.filter((id) => friends.some((f) => f.id === id));
  const entry = (friend: boolean) => (
    <form
      className="gb-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 16) void run(friend ? "invite" : "join", { code });
      }}
    >
      <label>
        {w(friend ? "inviteCode" : "entry")}
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={code}
          maxLength={16}
          placeholder={w("entry")}
          onChange={(e) => input(e.target.value.trim())}
        />
      </label>
      <button className="gb-action" disabled={busy || code.length !== 16}>
        {w(friend ? "invite" : "join")}
      </button>
    </form>
  );
  return (
    <div className="gb-stack gb-crew">
      <div className="gb-crew-head">
        {!home && (
          <button
            className="gb-btn"
            disabled={busy}
            aria-label={w("back")}
            onClick={() => (page === "direct" ? go("friend", focus) : go("home"))}
          >
            ‹
          </button>
        )}
        <h3>
          {group
            ? group.emblem + " " + group.title
            : page === "add"
              ? w("addFriend")
              : page === "create"
                ? w("newGroup")
                : page === "notifications"
                  ? w("notifications")
                  : page === "settings"
                    ? w("manage")
                    : "Beyond Crew"}
        </h3>
        {home && net && (
          <button
            className="gb-btn"
            aria-label={w("notifications")}
            disabled={busy}
            onClick={() => go("notifications")}
          >
            <svg width="21" height="21" viewBox="0 0 16 16" aria-hidden fill="currentColor">
              <path d="M7 1h2v2h2v1h1v2h1v4h1v2H2v-2h1V6h1V4h1V3h2zM6 13h4v1H9v1H7v-1H6z" />
            </svg>
          </button>
        )}
        {home && net && (
          <button className="gb-btn" aria-label={w("manage")} disabled={busy} onClick={() => go("settings")}>
            ···
          </button>
        )}
        {page !== "direct" && (
          <button
            className="gb-btn"
            disabled={busy}
            aria-label={tr("refreshCrew")}
            onClick={() => run(group ? "room" : "network")}
          >
            ↻
          </button>
        )}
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
      {net && home && (
        <>
          <div className="gb-row">
            <button className="gb-action" disabled={busy} onClick={() => go("add")}>
              + {w("addFriend")}
            </button>
            <button className="gb-btn" disabled={busy} onClick={() => go("create")}>
              + {w("newGroup")}
            </button>
          </div>
          {!!(pending.length + net.invitations.length) && <h3>{w("requests")}</h3>}
          {pending.map((p) => (
            <div key={p.id} className="gb-card gb-stack">
              <div className="gb-row">
                <b>{p.alias}</b>
                <small>{w("pending")}</small>
              </div>
              <div className="gb-row">
                {p.sender !== profileId && (
                  <button
                    className="gb-action"
                    disabled={busy}
                    onClick={() => run("accept", { other: p.id })}
                  >
                    {w("accept")}
                  </button>
                )}
                <button className="gb-btn" disabled={busy} onClick={() => run("remove", { other: p.id })}>
                  {p.sender === profileId ? tr("cancel") : w("deny")}
                </button>
                {p.sender !== profileId && (
                  <button
                    className="gb-btn"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(w("confirmBlock"))) void run("block", { other: p.id });
                    }}
                  >
                    {w("block")}
                  </button>
                )}
              </div>
            </div>
          ))}
          {net.invitations.map((i) => (
            <div key={i.id} className="gb-card gb-stack">
              <strong>
                {i.emblem} {i.title} · {i.alias}
              </strong>
              <small>{w("joinWarning")}</small>
              <div className="gb-row">
                <button
                  className="gb-action"
                  disabled={busy}
                  onClick={() => run("acceptGroup", { group: i.id })}
                >
                  {w("join")}
                </button>
                <button
                  className="gb-btn"
                  disabled={busy}
                  onClick={() => run("declineGroup", { group: i.id })}
                >
                  {w("deny")}
                </button>
              </div>
            </div>
          ))}
          <h3>
            {w("friends")} · {friends.length}
          </h3>
          {!friends.length && <p>{w("friendsHint")}</p>}
          <div className="gb-roster">
            {friends.map((f) => (
              <button className="gb-peer" key={f.id} onClick={() => go("friend", f.id)}>
                {f.look && <Sprite look={f.look} size={54} />}
                <div>
                  <b>{f.alias}</b>
                  <small>
                    {f.unread
                      ? w("newMessage")
                      : f.received
                        ? w("received")
                        : f.sent
                          ? w("sent")
                          : f.look?.robot}
                  </small>
                </div>
                {f.unread && <i />}
                <span>›</span>
              </button>
            ))}
          </div>
          <h3>
            {w("groups")} · {net.groups.length}
          </h3>
          {!net.groups.length && <p>{w("noGroups")}</p>}
          <div className="gb-roster">
            {net.groups.map((g) => (
              <button key={g.id} className="gb-peer" onClick={() => go("room", g.id)}>
                <span className="gb-emblem">{g.emblem}</span>
                <Dot show={alerts.some((a) => lane(a.kind) && a.topic === g.id)} />
                <div>
                  <b>{g.title}</b>
                  <small>
                    {w("member")} · {g.size}
                  </small>
                </div>
                <span>›</span>
              </button>
            ))}
          </div>
        </>
      )}
      {net && page === "add" && (
        <>
          <div className="gb-card gb-stack">
            <small>
              {w("code")} · {net.alias}
            </small>
            <Code key={net.code} value={net.code} />
          </div>
          {entry(true)}
          <small>{w("intro")}</small>
        </>
      )}
      {net && page === "notifications" && <CrewNotificationSettings />}
      {net && page === "settings" && (
        <>
          <button className="gb-btn" onClick={() => go("notifications")}>
            {w("notifications")}
          </button>
          <small>
            {w("code")} · {net.alias}
          </small>
          <Code key={net.code} value={net.code} />
          <button className="gb-btn" disabled={busy} onClick={() => run("rotate")}>
            {w("rotate")}
          </button>
          <label>
            <input
              type="checkbox"
              checked={net.reminders}
              disabled={busy}
              onChange={() => run("remind", { enabled: !net.reminders })}
            />
            {w("remind")}
          </label>
          {net.blocked.map((p) => (
            <button
              key={p.id}
              className="gb-btn"
              disabled={busy}
              onClick={() => run("unblock", { other: p.id })}
            >
              {p.alias} · {w("unblock")}
            </button>
          ))}
          <MyUploads />
        </>
      )}
      {net && page === "create" && (
        <>
          <label>
            {w("group")}
            <input maxLength={32} value={title} onChange={(e) => edit(e.target.value)} />
          </label>
          <div className="gb-tabs">
            {emblems.map((e) => (
              <button key={e} aria-pressed={e === emblem} onClick={() => pick(e)}>
                {e}
              </button>
            ))}
          </div>
          {friends.length ? (
            <Picker friends={friends} limit={11} selected={chosen} change={select} />
          ) : (
            <p>{w("friendsHint")}</p>
          )}
          <button
            className="gb-action"
            disabled={!title.trim() || busy}
            onClick={() => run("create", { title, emblem, friends: chosen })}
          >
            {w("create")}
            {chosen.length ? " · " + chosen.length : ""}
          </button>
          <details>
            <summary>{w("joinByCode")}</summary>
            <p>{w("rules")}</p>
            {entry(false)}
          </details>
        </>
      )}
      {page === "friend" &&
        (person ? (
          <Friend person={person} busy={busy} run={run} chat={() => go("direct", focus)} />
        ) : (
          <p>{w("forbidden")}</p>
        ))}
      {net && ((page === "room" && !group) || (page === "direct" && !person)) && (
        <p role="status">{w("forbidden")}</p>
      )}
      {page === "direct" && person && <Direct key={person.id} friend={person} />}
      {group &&
        net &&
        (room ? (
          <>
            <Lounge
              initial={start && start.topic === group.id ? (lane(start.kind) ?? "chats") : "chats"}
              key={group.id}
              room={room}
              group={group}
              run={run}
              busy={busy}
            />
            <GroupOptions group={group} net={net} room={room} run={run} busy={busy} />
          </>
        ) : (
          !error && <p>{tr("loading")}</p>
        ))}
    </div>
  );
}
