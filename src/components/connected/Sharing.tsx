"use client";
import { useState } from "react";
import { useHub, useCopy, post } from "./Hub";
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
