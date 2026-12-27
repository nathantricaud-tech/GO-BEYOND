"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ui } from "@/lib/ui-copy";
import { useHub, useCopy } from "./Hub";
import { Dot, useAlerts } from "./CrewAlerts";
import { robots, palettes, items, catalog, seasonal, equip, type Item } from "@/lib/connected/model";
import { objects, labels, say, stages } from "@/lib/connected/copy";
import { RANKS, translateRankName } from "@/lib/ranks";
import Sprite from "./Sprite";
const Memories = dynamic(() => import("./Memories"));
const Crew = dynamic(() => import("./Crew"));
const areas = ["studio", "crew", "memories"] as const;
type Page = (typeof areas)[number];
export default function Lab({ start, close }: { start: Page; close?: () => void }) {
  const { state, error, send } = useHub(),
    { tr, lang } = useCopy();
  const ref = useRef<HTMLDialogElement>(null);
  const [area, set] = useState(start);
  const { items: alerts } = useAlerts();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  const content = (
    <>
      <div className="gb-top">
        <div className="gb-row">
          <h2>RoboLab</h2>
          {!close && (
            <button
              className="gb-btn gb-play-inline"
              aria-label={ui(lang, "ReflexGame.open_games")}
              onClick={() => window.dispatchEvent(new Event("gb-arcade"))}
            >
              <Sprite look={state} size={41} />
              {tr("arcade")}
            </button>
          )}
          {close && (
            <button className="gb-close" aria-label={tr("close")} onClick={close}>
              ×
            </button>
          )}
        </div>
        {state.confirmed && (
          <div className="gb-tabs">
            {areas.map((a) => (
              <button
                key={a}
                aria-pressed={a === area}
                onClick={() => {
                  set(a);
                  if (ref.current) ref.current.scrollTo(0, 0);
                  else window.scrollTo({ top: 0, behavior: "instant" });
                  void send("visit", { place: a });
                }}
              >
                {tr(a)}
                {a === "crew" && <Dot show={alerts.length > 0} />}
              </button>
            ))}
          </div>
        )}
        {error && <p role="alert">{tr(error)}</p>}
      </div>
      <div className="gb-body">
        {area === "studio" && <Studio />}
        {area === "memories" && <Memories />}
        {area === "crew" && <Crew />}
      </div>
    </>
  );
  return close ? (
    <dialog ref={ref} aria-label="RoboLab" className="gb-lab" onCancel={close}>
      {content}
    </dialog>
  ) : (
    <section aria-label="RoboLab" className="gb-lab gb-page">
      {content}
    </section>
  );
}
function Studio() {
  const { state, send, busy, error } = useHub(),
    { tr, lang } = useCopy();
  const [select, setSelect] = useState(!state.confirmed);
  const [base, rebase] = useState(state);
  const [draft, set] = useState(state),
    [install, change] = useState(0),
    [saved, mark] = useState(false);
  const [locked, showLocked] = useState(false);
  const [hi, mid, lo, , accent] = palettes[draft.robot];
  const [preview, previewItem] = useState<Item | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const changed =
    draft.name.trim() !== base.name ||
    draft.robot !== base.robot ||
    draft.motion !== base.motion ||
    items.some((i) => draft.gear[catalog[i][0]] !== base.gear[catalog[i][0]]);
  const motion = (
    <label>
      {tr("motion")}
      <select
        value={draft.motion}
        onChange={(e) => {
          set({ ...draft, motion: e.target.value as typeof draft.motion });
          mark(false);
        }}
      >
        {(["on", "reduced", "off"] as const).map((k) => (
          <option key={k} value={k}>
            {tr(k)}
          </option>
        ))}
      </select>
    </label>
  );
  const look = { ...draft, stage: state.stage, gear: preview ? equip(draft.gear, preview) : draft.gear };
  const hints = {
    visor: "getVisor",
    pack: "getPack",
    smile: "getSmile",
    mint: "getMint",
    wave: "getWave",
  } as const;
  const colors = ["#dce4ff", "#76e0ff", "#d5a5ff", "#ffcb58", "#ff93b9"];

  function condition(i: Item) {
    if (i === "comet") return "Wrapped";
    if (seasonal.includes(i)) return tr("seasonGoal") + " " + labels[lang].seasons[seasonal.indexOf(i)];
    if (i in hints) return tr(hints[i as keyof typeof hints]);
    return tr("rank") + " · " + translateRankName(RANKS[catalog[i][1]], lang);
  }
  async function save() {
    const { robot, gear, name, motion } = draft;
    if (
      await send("save", {
        robot,
        gear,
        name,
        motion,
        base: { robot: base.robot, name: base.name, motion: base.motion, gear: base.gear },
      })
    ) {
      rebase({ ...draft, name: draft.name.trim() });
      set({ ...draft, name: draft.name.trim() });
      mark(true);
      setSelect(false);
      change((i) => i + 1);
    }
  }
  function tryItem(i: Item) {
    mark(false);
    change((n) => n + 1);
    set({ ...draft, gear: equip(draft.gear, i) });
  }
  return (
    <div
      className="gb-stack"
      style={{ "--bit-ink": hi, "--gb-glow": mid, "--bit-trim": accent } as React.CSSProperties}
    >
      <div className={select ? "gb-stack" : "gb-workshop"}>
        <div className="gb-stack gb-showcase" ref={stage}>
          {select && <h3>{tr("choose")}</h3>}
          <div className="gb-stage gb-machine">
            <Sprite
              key={install}
              mode="lab"
              look={look}
              install={install > 0}
              still={draft.motion !== "on"}
            />
          </div>
          {preview ? (
            <button
              className="gb-fit"
              style={{ color: colors[catalog[preview][2]] }}
              onClick={() => previewItem(null)}
            >
              <span>
                {tr("tryGear")} · {objects[lang][preview]} ×
              </span>
              <small>
                {tr("unlock")} · {condition(preview)}
              </small>
            </button>
          ) : (
            !select && (
              <div className="gb-row gb-identity">
                <div>
                  <strong>{draft.name || draft.robot}</strong>
                  <small>
                    {draft.name ? draft.robot + " · " : ""}
                    {stages[draft.robot][lang][state.stage - 1]} · {tr("stage")} {state.stage}
                  </small>
                </div>
                <button
                  className="gb-btn"
                  onClick={() => {
                    mark(false);
                    setSelect(true);
                  }}
                >
                  {tr("editRobot")}
                </button>
              </div>
            )
          )}
        </div>
        {select ? (
          <div className="gb-stack">
            <div className="gb-row">
              <strong>
                {draft.robot} · {say(draft.robot, lang, 0)}
              </strong>
              <span className="gb-palette">
                {[hi, mid, lo, accent].map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
            </div>
            <p className="gb-quote">{say(draft.robot, lang, 1)}</p>
            {!state.confirmed && <p>{tr("legacy")}</p>}
            <div className="gb-grid">
              {robots.map((robot) => (
                <button
                  className="gb-tile"
                  key={robot}
                  aria-pressed={draft.robot === robot}
                  onClick={() => {
                    set({ ...draft, robot });
                    mark(false);
                    change((n) => n + 1);
                  }}
                >
                  <Sprite look={{ ...look, robot }} still={draft.robot !== robot} size={96} />
                  {robot}
                </button>
              ))}
            </div>
            <label>
              {tr("rename")}
              <input
                value={draft.name}
                maxLength={22}
                placeholder={draft.robot}
                onChange={(e) => {
                  set({ ...draft, name: e.target.value });
                  mark(false);
                }}
              />
            </label>
            {motion}
            <details>
              <summary>
                {tr("stages")} · {stages[draft.robot][lang][state.stage - 1]}
              </summary>
              <div className="gb-evolution">
                {stages[draft.robot][lang].map((title, i) => (
                  <div key={title}>
                    <Sprite
                      look={{ robot: draft.robot, gear: {}, stage: i + 1 }}
                      still={i + 1 !== state.stage || draft.motion !== "on"}
                    />
                    <small>{title}</small>
                  </div>
                ))}
              </div>
              <p>{tr("evolution")}</p>
            </details>
          </div>
        ) : (
          <div className="gb-stack gb-locker">
            <div className="gb-tabs gb-inventory">
              {(["owned", "locked"] as const).map((key) => (
                <button
                  key={key}
                  aria-pressed={locked === (key === "locked")}
                  onClick={() => {
                    previewItem(null);
                    showLocked(key === "locked");
                  }}
                >
                  {tr(key)} ·{" "}
                  {key === "locked" ? items.length - state.unlocked.length : state.unlocked.length}
                </button>
              ))}
            </div>
            <div className="gb-grid">
              {items
                .filter((i) => state.unlocked.includes(i) !== locked)
                .map((i) => {
                  const [slot, , rarity] = catalog[i],
                    on = draft.gear[slot] === i;
                  return (
                    <button
                      key={i}
                      className="gb-tile"
                      style={{ "--rarity": colors[rarity] } as React.CSSProperties}
                      aria-pressed={locked ? i === preview : on}
                      onClick={() => {
                        if (locked) {
                          previewItem(preview === i ? null : i);
                          change((n) => n + 1);
                        } else tryItem(i);
                        if (stage.current && stage.current.getBoundingClientRect().top < 76)
                          stage.current.scrollIntoView({ block: "start" });
                      }}
                    >
                      <Sprite look={{ ...look, gear: { [slot]: i } }} size={76} still />
                      {objects[lang][i]}
                      <small style={{ color: colors[rarity] }}>{labels[lang].rarity[rarity]}</small>
                      {locked && <span className="gb-lock" aria-label={condition(i)} />}
                    </button>
                  );
                })}
            </div>
            {!locked && state.unlocked.length === 1 && <small>{tr("firstGear")}</small>}
          </div>
        )}
      </div>
      {saved && !changed && !preview && (
        <p className="gb-saved" role="status">
          ✓ {tr("saved")}
        </p>
      )}
      {(!state.confirmed || select || changed || error === "conflict") && !preview && (
        <div className="gb-foot">
          {error === "conflict" && (
            <button
              className="gb-btn"
              onClick={() => {
                rebase(state);
                set(state);
                mark(false);
                void send("sync");
              }}
            >
              {tr("cancel")}
            </button>
          )}
          {state.confirmed && (select || changed) && error !== "conflict" && (
            <button
              className="gb-btn"
              onClick={() => {
                set(state);
                rebase(state);
                mark(false);
                setSelect(false);
              }}
            >
              {tr("cancel")}
            </button>
          )}
          <button className="gb-action" disabled={busy} onClick={save}>
            {state.confirmed ? tr("save") : tr("confirm")}
          </button>
        </div>
      )}
    </div>
  );
}
