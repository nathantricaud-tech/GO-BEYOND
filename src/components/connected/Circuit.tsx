"use client";
import { useEffect, useRef, useState } from "react";
import { useHub, useCopy } from "./Hub";
import Sprite from "./Sprite";

type Hit = { label: string; ms: number };
const pads = ["↑", "→", "↓", "←"];
const keys = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];
function pattern(n: number) {
  return Array.from({ length: n }, () => Math.floor(Math.random() * 4));
}

export default function Circuit({ finish }: { finish: (hits: Hit[]) => void }) {
  const { state } = useHub(),
    { tr } = useCopy();
  const [route, setRoute] = useState(() => pattern(3));
  const [beat, tick] = useState(-1),
    [count, advance] = useState(0),
    [miss, warn] = useState(false);
  const start = useRef(0),
    hits = useRef<Hit[]>([]);
  const live = beat >= route.length * 2,
    flash = beat >= 0 && !live && beat % 2 === 0 ? route[beat / 2] : -1;
  useEffect(() => {
    if (live) {
      start.current = performance.now();
      return;
    }
    const id = window.setTimeout(
      () => tick((b) => b + 1),
      beat < 0 ? (miss ? 1000 : 650) : beat % 2 === 0 ? 620 : 180,
    );
    return () => clearTimeout(id);
  }, [live, beat, miss]);
  function press(i: number, now: number) {
    if (!live || !start.current) return;
    if (i !== route[count]) {
      hits.current.splice(hits.current.length - count, count);
      tick(-1);
      advance(0);
      warn(true);
      start.current = 0;
      return;
    }
    hits.current.push({ label: pads[i], ms: Math.max(0, now - start.current) });
    start.current = now;
    if (count + 1 === route.length) {
      start.current = 0;
      if (route.length === 5) {
        finish(hits.current);
        return;
      }
      advance(0);
      tick(-1);
      warn(false);
      setRoute(pattern(route.length + 1));
    } else advance(count + 1);
  }
  return (
    <div
      className="gb-circuit"
      onKeyDown={(e) => {
        const i = keys.indexOf(e.key);
        if (i !== -1) {
          e.preventDefault();
          if (!e.repeat) press(i, e.timeStamp);
        }
      }}
      tabIndex={0}
      autoFocus
    >
      <h3>Circuit · {route.length - 2} / 3</h3>
      <p role="status">
        {live ? tr("repeatPath") : miss && beat < 0 ? tr("tryPath") : tr("watchPath")}{" "}
        {flash < 0 ? "" : pads[flash]}
      </p>
      <div className="gb-board">
        {pads.map((arrow, i) => (
          <button
            type="button"
            key={arrow}
            data-lit={i === flash}
            aria-disabled={!live}
            onClick={(e) => press(i, e.timeStamp)}
            aria-label={tr((["north", "east", "south", "west"] as const)[i])}
          >
            {arrow}
          </button>
        ))}
        <Sprite look={state} pose={live ? "joy" : "think"} size={94} />
      </div>
      <div className="gb-charge">
        {route.map((_, idx) => (
          <i key={idx} data-on={idx < (live ? count : Math.ceil(beat / 2))} />
        ))}
      </div>
      <button
        className="gb-btn"
        disabled={!live}
        onClick={() => {
          hits.current.splice(hits.current.length - count, count);
          advance(0);
          tick(-1);
          warn(false);
        }}
      >
        {tr("replayPath")}
      </button>
    </div>
  );
}
