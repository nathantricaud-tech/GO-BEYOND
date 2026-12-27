"use client";
import { useState } from "react";
import { useHub, useCopy, post } from "./Hub";
import { activeMs, clock } from "@/lib/connected/time";
import type { Session } from "@/lib/connected/model";
import { crewText, type Link, type Network } from "@/lib/connected/crew";

function useSharing() {
  const { profileId } = useHub(),
    { lang, tr } = useCopy();
  const [loading, setLoading] = useState(false),
    [error, setError] = useState(false);
  const w = (key: keyof typeof crewText) => crewText[key][lang === "fr" ? 0 : 1];
  async function request<T>(op: string, fields: Record<string, unknown> = {}): Promise<T | undefined> {
    if (loading) return;
    setLoading(true);
    setError(false);
    try {
      return await post("/api/crew", { op, profileId, ...fields });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return { request, lang, tr, w, loading, error };
}

export function FriendCard({ memory }: { memory: number }) {
  const { request, w, tr, error, loading } = useSharing();
  const [friends, setFriends] = useState<Link[] | null>(null),
    [other, select] = useState(0),
    [sent, mark] = useState(false);
  async function load() {
    const network = await request<Network | null>("network");
    if (network !== undefined) setFriends(network?.links.filter((p) => p.accepted) ?? []);
  }
  return (
    <div className="gb-stack">
      {friends === null ? (
        <button className="gb-btn" disabled={loading} onClick={load}>
          {w("sendCard")}
        </button>
      ) : friends.length ? (
        <>
          <label>
            {w("selectFriend")}
            <select
              value={other}
              disabled={loading}
              onChange={(e) => {
                select(Number(e.target.value));
                mark(false);
              }}
            >
              <option value={0}>—</option>
              {friends.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.alias} · {p.look?.robot}
                </option>
              ))}
            </select>
          </label>
          <small>{w("cardConsent")}</small>
          <div className="gb-row">
            <button
              className="gb-btn"
              disabled={loading}
              onClick={() => {
                setFriends(null);
                select(0);
                mark(false);
              }}
            >
              {tr("cancel")}
            </button>
            <button
              className="gb-action"
              disabled={!other || loading || sent}
              onClick={async () => {
                if (await request("friendCard", { other, memory, consent: true })) mark(true);
              }}
            >
              {sent ? w("sent") : w("sendCard")}
            </button>
          </div>
        </>
      ) : (
        <p>{w("noFriends")}</p>
      )}
      {error && <p role="alert">{tr("failed")}</p>}
    </div>
  );
}

type Upload = { id: number; created: string; title: string; mime: string };
export function MyUploads() {
  const { request, w, tr, lang, loading, error } = useSharing();
  const [files, show] = useState<Upload[] | null>(null),
    [more, next] = useState(false);
  async function list() {
    const data = await request<Upload[]>("uploads", { before: files?.at(-1)?.id });
    if (data) {
      show([...(files ?? []), ...data]);
      next(data.length === 20);
    }
  }
  return (
    <div className="gb-card gb-stack">
      <strong>{w("uploads")}</strong>
      {files && <small>{w("uploadHelp")}</small>}
      {files?.map((file) => (
        <div key={file.id} className="gb-row">
          <small>
            {file.title} · {new Date(file.created).toLocaleString(lang)} · {file.mime}
          </small>
          <button
            className="gb-btn"
            disabled={loading}
            onClick={async () => {
              if (!confirm(w("confirmDelete"))) return;
              if (await request("eraseUpload", { post: file.id }))
                show(files.filter((f) => f.id !== file.id));
            }}
          >
            {w("delete")}
          </button>
        </div>
      ))}
      {files?.length === 0 && !more && <p>{w("empty")}</p>}
      {(!files || more) && (
        <button className="gb-btn" disabled={loading} onClick={list}>
          {tr(files ? "more" : "details")}
        </button>
      )}
      {error && <p role="alert">{tr("failed")}</p>}
    </div>
  );
}

type Finished = Session & { ended: string };
export function SessionShare({
  sessionId,
  group,
  onShared,
}: {
  sessionId?: string;
  group?: number;
  onShared?: () => void;
}) {
  const { request, tr, w, lang, loading, error } = useSharing();
  const { read } = useHub();
  const [open, show] = useState(false),
    [busy, wait] = useState(false),
    [failed, fail] = useState(false);
  const [recent, load] = useState<Finished[]>([]),
    [groups, setGroups] = useState<Network["groups"]>([]);
  const [dest, select] = useState(group ?? 0),
    [chosen, pick] = useState(""),
    [details, include] = useState(false),
    [done, mark] = useState(false);
  const row = recent.find((r) => r.id === chosen);
  async function start() {
    wait(true);
    fail(false);
    include(false);
    select(group ?? 0);
    try {
      const [sessions, net] = await Promise.all([
        read<Finished[]>("history"),
        group ? null : request<Network | null>("network"),
      ]);
      if (!group && net === undefined) throw new Error();
      const available = sessions.filter((s) => s.count && (!sessionId || s.id === sessionId));
      load(available);
      pick(available[0]?.id ?? "");
      setGroups(net?.groups ?? []);
      show(true);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  async function share() {
    if (!dest || !row || busy) return;
    wait(true);
    const ok = await request("publish", {
      group: dest,
      kind: "session",
      consent: true,
      sessionId: row.id,
      details,
    });
    if (ok) {
      show(false);
      mark(true);
      onShared?.();
    }
    wait(false);
  }
  return (
    <div className="gb-stack gb-share-session">
      {done && <small role="status">{w("posted")}</small>}
      {!open ? (
        <button className="gb-btn" disabled={busy || loading} onClick={start}>
          {w(sessionId ? "shareThis" : "shareSession")}
        </button>
      ) : (
        <div className="gb-card gb-stack">
          {!group && groups.length === 0 ? (
            <p>{w("noDestination")}</p>
          ) : !row ? (
            <p>{w("noSession")}</p>
          ) : (
            <>
              {!group && (
                <label>
                  {w("toGroup")}
                  <select disabled={busy} value={dest} onChange={(e) => select(Number(e.target.value))}>
                    <option value={0}>—</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.emblem} {g.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!sessionId && (
                <label>
                  {w("shareSession")}
                  <select
                    value={chosen}
                    disabled={busy}
                    onChange={(e) => {
                      pick(e.target.value);
                      include(false);
                    }}
                  >
                    {recent.map((s) => (
                      <option value={s.id} key={s.id}>
                        {new Date(s.ended).toLocaleString(lang)} · {clock(activeMs(s))}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <input
                  disabled={busy}
                  type="checkbox"
                  checked={details}
                  onChange={(e) => include(e.target.checked)}
                />
                {w("includeDetails")}
              </label>
              <div className="gb-quote">
                <small>{w("previewShare")}</small>
                <p>{w("session")}</p>
                {details && (
                  <p>
                    {tr("log")} · {row.count} · {clock(activeMs(row))}
                  </p>
                )}
              </div>
              <button className="gb-action" disabled={!dest || busy || loading} onClick={share}>
                {w("share")}
              </button>
            </>
          )}
          <button className="gb-btn" disabled={busy} onClick={() => show(false)}>
            {tr("cancel")}
          </button>
        </div>
      )}
      {(failed || error) && <p role="alert">{tr("failed")}</p>}
    </div>
  );
}
