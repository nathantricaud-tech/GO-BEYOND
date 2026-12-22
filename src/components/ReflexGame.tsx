"use client";
import {ui} from "@/lib/ui-copy";
import Circuit from "./connected/Circuit";
import {useCopy,useHub} from "./connected/Hub";
import Sprite from "./connected/Sprite";
import { ArcadeTrack, Pixel } from "./Pixels";

import { useState, useRef, useCallback,useEffect } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/lib/i18n";

const ROUNDS = 12;
const COLORS = [
  { key: "red", bg: "#ef4444", label:"ReflexGame.red" as const },
  { key: "blue", bg: "#3b82f6", label:"ReflexGame.blue" as const },
  { key: "yellow", bg: "#eab308", label:"ReflexGame.yellow" as const },
];

type GameKey = "colors" | "dots" | "circuit";
type Screen = "picker" | "rules" | "playing" | "results";

interface RoundResult {
  label: string;
  ms: number;
}

interface BestScore {
  avgMs: number;
  totalMs: number;
}

function pickColor(exclude?: string) {
  let c = COLORS[Math.floor(Math.random() * COLORS.length)];
  let tries = 0;
  while (exclude && c.key === exclude && tries < 10) {
    c = COLORS[Math.floor(Math.random() * COLORS.length)];
    tries++;
  }
  return c;
}

function randomDotPosition() {
  // keep the dot within a safe inset of the play area so it's never clipped
  const x = 10 + Math.random() * 80; // % 
  const y = 10 + Math.random() * 80; // %
  return { x, y };
}

export default function ReflexGame({ profileId,tab }: { profileId: number;tab:string }) {
  const { lang } = useLang();
  const {state,send}=useHub();
  const {tr}=useCopy();

  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<Screen>("picker");
  useEffect(()=>{
    function launch(){setOpen(true);void send("visit",{place:"arcade"})}
    window.addEventListener("gb-arcade",launch);
    return ()=>window.removeEventListener("gb-arcade",launch)
  },[send]);
  const [game, setGame] = useState<GameKey | null>(null);

  // colors game state
  const [current, setCurrent] = useState<{ key: string; bg: string } | null>(null);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  // dots game state
  const [dotPos, setDotPos] = useState<{ x: number; y: number } | null>(null);

  const [round, setRound] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [bestByGame, setBestByGame] = useState<Record<GameKey, BestScore | null>>(() => {
    try {
      return {
        colors:JSON.parse(localStorage.getItem("gb-reflex-best-colors-"+profileId)||"null"),
        circuit:JSON.parse(localStorage.getItem("gb-reflex-best-circuit-"+profileId)||"null"),
        dots:JSON.parse(localStorage.getItem("gb-reflex-best-dots-"+profileId)||"null"),
      };
    } catch {return {colors:null,dots:null,circuit:null}}
  });
  const roundStartRef = useRef<number>(0);

  const startGame = useCallback((g: GameKey) => {
    setGame(g);
    setResults([]);
    setRound(0);
    if (g === "colors") {
      setCurrent(pickColor());
    } else if (g==="dots") {
      setDotPos(randomDotPosition());
    }
    roundStartRef.current = performance.now();
    setScreen("playing");
  }, []);

  const finishGame = useCallback((finalResults: RoundResult[], g: GameKey) => {
    const totalMs = finalResults.reduce((s, r) => s + r.ms, 0);
    const avgMs = totalMs / finalResults.length;
    void send("game",{game:g,ms:Math.round(avgMs)});
    setBestByGame((prev) => {
      const prevBest = prev[g];
      const next = !prevBest || avgMs < prevBest.avgMs ? { avgMs, totalMs } : prevBest;
      try { localStorage.setItem(`gb-reflex-best-${g}-${profileId}`, JSON.stringify(next)); } catch {}
      return { ...prev, [g]: next };
    });
    setCurrent(null);
    setDotPos(null);
    setScreen("results");
  }, [profileId,send]);

  const handleColorAnswer = useCallback((colorKey: string) => {
    if (screen !== "playing" || !current) return;
    if (colorKey !== current.key) {
      setWrongFlash(colorKey);
      setTimeout(() => setWrongFlash(null), 200);
      return;
    }
    const elapsed = performance.now() - roundStartRef.current;
    const newResults = [...results, { label: colorKey, ms: elapsed }];
    setResults(newResults);

    if (newResults.length >= ROUNDS) {
      finishGame(newResults, "colors");
      return;
    }
    setCurrent(pickColor(colorKey));
    setRound(newResults.length);
    roundStartRef.current = performance.now();
  }, [screen, current, results, finishGame]);

  const handleDotHit = useCallback(() => {
    if (screen !== "playing" || !dotPos) return;
    const elapsed = performance.now() - roundStartRef.current;
    const newResults = [...results, { label: `${Math.round(dotPos.x)},${Math.round(dotPos.y)}`, ms: elapsed }];
    setResults(newResults);

    if (newResults.length >= ROUNDS) {
      finishGame(newResults, "dots");
      return;
    }
    setDotPos(randomDotPosition());
    setRound(newResults.length);
    roundStartRef.current = performance.now();
  }, [screen, dotPos, results, finishGame]);

  if (typeof document==="undefined") return null;

  const closeGame = () => {
    setOpen(false);
    setScreen("picker");
    setGame(null);
    setCurrent(null);
    setDotPos(null);
    setResults([]);
  };

  const backToPicker = () => {
    setScreen("picker");
    setGame(null);
    setCurrent(null);
    setDotPos(null);
    setResults([]);
  };

  const colorLabel = (key: string) => {
    const c = COLORS.find((x) => x.key === key);
    if (!c) return key;
    return ui(lang,c.label);
  };

  const gameTitle = (g: GameKey) => {
    if(g==="circuit")return "Circuit";
    if (g === "colors") return ui(lang,"ReflexGame.flash_reflex");
    return ui(lang,"ReflexGame.hit_the_target");
  };

  const gameEmoji = (g: GameKey) => <Pixel name={g} size={34}/>;

  return createPortal(
    <>
      {!open && tab!=="lab" && tab!=="nutrition" && tab!=="training" && <GameDock key={profileId} profileId={profileId} launch={() => {setOpen(true);void send("visit",{place:"arcade"})}} />}
      {/* Game modal */}
      {open && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={closeGame}>
          <div className="bit-arcade glass-strong rounded-3xl w-full max-w-sm max-h-[85dvh] overflow-y-auto p-6 relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={closeGame} className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-gray-300 z-10">✕</button>

            {screen === "picker" && (
              <div className="pt-4">
                <ArcadeTrack player={<Sprite look={state} size={26}/>} total={ROUNDS} />
                <h3 className="text-xl font-bold text-white text-center mb-5">{ui(lang,"ReflexGame.mini_games")}</h3>
                <div className="space-y-3">
                  {(["colors", "dots","circuit"] as GameKey[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => { setGame(g); setScreen("rules"); }}
                      className="w-full glass rounded-2xl p-4 flex items-center gap-4 text-left hover:bg-white/5 transition-all"
                    >
                      <span className="text-3xl">{gameEmoji(g)}</span>
                      <div className="flex-1">
                        <p className="text-white font-semibold">{gameTitle(g)}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {bestByGame[g] ? `${ui(lang,"ReflexGame.best")} : ${Math.round(bestByGame[g]!.avgMs)} ms` : (ui(lang,"ReflexGame.no_record_yet"))}
                        </p>
                      </div>
                      <span className="text-gray-500">›</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {screen === "rules" && game && (
              <div className="text-center pt-4">
                <p className="text-4xl mb-3">{gameEmoji(game)}</p>
                <h3 className="text-xl font-bold text-white mb-3">{gameTitle(game)}</h3>
                {game==="circuit"?<p className="text-sm mb-3">{tr("circuitRules")}</p>:game === "colors" ? (
                  <p className="text-sm text-gray-400 mb-2">
                    {ui(lang,"ReflexGame.a_colored_circle_appears_in_the")}
                  </p>
                ) : (
                  <p className="text-sm text-gray-400 mb-2">
                    {ui(lang,"ReflexGame.a_dot_appears_at_a_random")}
                  </p>
                )}
                <p className="text-sm text-gray-400 mb-5">
                  {game==="circuit"?tr("threeRounds"):ui(lang,"ReflexGame.rounds").replace("{n}",String(ROUNDS))}
                </p>
                {bestByGame[game] && (
                  <div className="glass rounded-xl px-4 py-3 mb-5 inline-block">
                    <p className="text-[11px] text-gray-500 uppercase tracking-wide">{ui(lang,"ReflexGame.best_average")}</p>
                    <p className="text-lg font-bold text-primary-400">{Math.round(bestByGame[game]!.avgMs)} ms</p>
                  </div>
                )}
                <button onClick={() => startGame(game)} className="w-full py-3.5 btn-primary rounded-xl text-white font-semibold mb-2">
                  {ui(lang,"ReflexGame.start")}
                </button>
                <button onClick={backToPicker} className="w-full py-2.5 text-gray-400 text-sm">
                  {ui(lang,"ReflexGame.choose_another_game")}
                </button>
              </div>
            )}

            {screen==="playing"&&game==="circuit"&& <Circuit finish={hits=>{setResults(hits);finishGame(hits,"circuit")}}/>}
            {screen === "playing" && game === "colors" && current && (
              <div className="text-center pt-4 flex flex-col min-h-[55vh]">
                <p className="text-xs text-gray-500 mb-4">{ui(lang,"ReflexGame.round")} {round + 1} / {ROUNDS}</p>
                <ArcadeTrack player={<Sprite look={state} size={26}/>} total={ROUNDS} step={round} />
                <div className="flex justify-center mb-8">
                  <div
                    key={round} role="img" aria-label={colorLabel(current.key)}
                    className="gb-target bit-orb w-32 h-32 rounded-full shadow-lg"
                    style={{ background: current.bg, boxShadow: `0 0 40px ${current.bg}66` }}
                  />
                </div>
                <div className="bit-keys grid grid-cols-3 gap-3 mt-auto pb-1">
                  {COLORS.map((c) => (
                    <button
                      key={c.key}
                      onClick={() => handleColorAnswer(c.key)}
                      className={`h-16 rounded-2xl font-bold text-white transition-transform active:scale-90 ${wrongFlash === c.key ? "gb-wrong ring-4 ring-white/80" : ""}`}
                      style={{ background: c.bg }}
                    >
                      {ui(lang,c.label)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {screen === "playing" && game === "dots" && dotPos && (
              <div className="pt-4 flex flex-col min-h-[65vh]">
                <p className="text-xs text-gray-500 mb-2 text-center">{ui(lang,"ReflexGame.round")} {round + 1} / {ROUNDS}</p>
                <ArcadeTrack player={<Sprite look={state} size={26}/>} total={ROUNDS} step={round} />
                <div className="gb-field relative flex-1 rounded-2xl bg-white/5 overflow-hidden">
                  <button
                    onClick={handleDotHit}
                    style={{ left: `${dotPos.x}%`, top: `${dotPos.y}%`, transform: "translate(-50%, -50%)" }}
                    className="absolute w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 shadow-lg active:scale-90 transition-transform"
                    aria-label={ui(lang,"ReflexGame.hit_the_target_alt")}
                  ><span key={round} className="gb-dot absolute inset-0 pointer-events-none"><Sprite look={state} size={48}/></span></button>
                </div>
              </div>
            )}

            {screen === "results" && game && (
              <div className="pt-4">
                <p className="gb-score text-3xl text-center mb-2"><Pixel name="flag" size={36}/></p>
                <ArcadeTrack player={<Sprite look={state} size={26}/>} total={ROUNDS} step={ROUNDS} />
                <h3 className="text-lg font-bold text-white text-center mb-4">{ui(lang,"ReflexGame.results")} — {gameTitle(game)}</h3>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="glass rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-primary-400">{Math.round(results.reduce((s, r) => s + r.ms, 0))} ms</p>
                    <p className="text-[11px] text-gray-500">{ui(lang,"ReflexGame.total_time")}</p>
                  </div>
                  <div className="glass rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-amber-400">{Math.round(results.reduce((s, r) => s + r.ms, 0) / results.length)} ms</p>
                    <p className="text-[11px] text-gray-500">{ui(lang,"ReflexGame.average_time")}</p>
                  </div>
                </div>

                {bestByGame[game] && (
                  <p className="text-center text-xs text-gray-500 mb-4">
                    {ui(lang,"ReflexGame.best_average")}: <span className="text-primary-400 font-semibold">{Math.round(bestByGame[game]!.avgMs)} ms</span>
                  </p>
                )}

                <div className="space-y-1.5 max-h-40 overflow-y-auto mb-5">
                  {results.map((r, i) => (
                    <div key={i} className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg text-sm">
                      <span className="text-gray-400 flex items-center gap-2">
                        {game==="circuit"?r.label:game === "colors" ? (
                          <>
                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS.find((c) => c.key === r.label)?.bg }} />
                            {ui(lang,"ReflexGame.round")} {i + 1} · {colorLabel(r.label)}
                          </>
                        ) : (
                          <>{ui(lang,"ReflexGame.round")} {i + 1}</>
                        )}
                      </span>
                      <span className="text-white font-medium">{Math.round(r.ms)} ms</span>
                    </div>
                  ))}
                </div>

                <button onClick={() => startGame(game)} className="w-full py-3.5 btn-primary rounded-xl text-white font-semibold mb-2">
                  {ui(lang,"ReflexGame.play_again")}
                </button>
                <button onClick={backToPicker} className="w-full py-2.5 text-gray-400 text-sm">
                  {ui(lang,"ReflexGame.choose_another_game")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

function GameDock({profileId,launch}:{profileId:number;launch:()=>void}) {
  const {lang}=useLang();
  const {state}=useHub();
  const key="gb-dock-v2-"+profileId;
  const [pos,setPos]=useState(()=>{
    try {
      const p=JSON.parse(localStorage.getItem(key) || "null");
      if(p && typeof p.left==="boolean" && typeof p.fold==="boolean" && p.y>=0 && p.y<=1)
        return {left:Boolean(p.left),fold:Boolean(p.fold),y:Number(p.y),pinned:true};
    } catch {}
    return {left:false,fold:false,y:.06,pinned:false};
  });
  const drag=useRef<{id:number;x:number;y:number;cx:number;cy:number;moved:boolean}|null>(null);
  const ignore=useRef(false);
  function save(value:Omit<typeof pos,"pinned">) {
    const p={...value,pinned:true};
    setPos(p);
    try { localStorage.setItem(key,JSON.stringify(p)); } catch {}
  }
  function finish(e:React.PointerEvent<HTMLButtonElement>,cancel=false) {
    const d=drag.current;
    if(!d || d.id!==e.pointerId) return;
    drag.current=null;
    const b=e.currentTarget;
    b.style.removeProperty("transition");
    b.style.removeProperty("transform");
    if(cancel || !d.moved) return;
    ignore.current=true;
    const x=d.cx+e.clientX-d.x, y=d.cy+e.clientY-d.y;
    const left=x<innerWidth/2;
    const edge=left?x:innerWidth-x;
    save({left,fold:edge<23,y:Math.max(0,Math.min(1,(y-124)/Math.max(1,innerHeight-264)))});
  }
  return <button className="gb-play" data-default={!pos.pinned} data-fold={pos.fold} data-left={pos.left}
    aria-label={pos.fold?(ui(lang,"ReflexGame.expand_games")):(ui(lang,"ReflexGame.open_games"))}
    title={ui(lang,"ReflexGame.drag_to_move_drag_to_the")}
    style={{top:"calc(92px + "+pos.y+" * max(0px, 100dvh - 264px))"}}
    onPointerDown={e=>{
      if(!e.isPrimary || e.button!==0) return;
      ignore.current=false;
      const b=e.currentTarget,r=b.getBoundingClientRect();
      b.setPointerCapture(e.pointerId);
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,cx:r.left+r.width/2,cy:r.top+r.height/2,moved:false};
    }}
    onPointerMove={e=>{
      const d=drag.current;
      if(!d || e.pointerId!==d.id) return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(!d.moved && Math.hypot(dx,dy)<6) return;
      d.moved=true;
      const b=e.currentTarget;
      b.style.transition="none";
      b.style.transform="translate3d("+Math.max(14-d.cx,Math.min(innerWidth-14-d.cx,dx))+"px,"+Math.max(124-d.cy,Math.min(innerHeight-140-d.cy,dy))+"px,0)";
    }}
    onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}
    onKeyDown={e=>{
      if(!["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Escape"].includes(e.key))return;
      e.preventDefault();
      if(e.key==="Escape") save({...pos,fold:true});
      else if(e.key==="ArrowLeft"||e.key==="ArrowRight") save({...pos,left:e.key==="ArrowLeft",fold:false});
      else save({...pos,y:Math.min(1,Math.max(0,pos.y+(e.key==="ArrowUp"?-.1:.1)))});
    }}
    onClick={e=>{
      if(ignore.current && e.detail){ignore.current=false;return}
      if(pos.fold)save({...pos,fold:false});else launch();
    }}>
    <Sprite look={state} size={pos.fold?22:40}/>
    <span>{pos.fold?(pos.left?"›":"‹"):(ui(lang,"ReflexGame.play"))}</span>
  </button>
}
