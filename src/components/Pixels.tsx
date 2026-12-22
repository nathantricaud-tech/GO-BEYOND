// Layered 16 × 16 sprites, shared by the dock, dashboard and arcade.
const art = {
  dashboard: ["M2 7h12v8H2z","M1 7h2V5h2V3h2V1h2v2h2v2h2v2h2v2h-3V7h-2V5H6v2H4v2H1z","M6 10h4v5H6zm5 0h2v2h-2z"],
  training: ["M0 6h16v4H0z","M1 4h2v8H1zm3-2h2v12H4zm6 0h2v12h-2zm3 2h2v8h-2z","M4 3h2v2H4zm6 0h2v2h-2zM6 7h4v1H6z"],
  nutrition: ["M3 5h10v2h2v5h-2v2H9v-1H7v1H3v-2H1V7h2z","M7 2h2v4H7zm2 0h2V1h3v2h-2v1H9z","M3 7h3v1H5v2H3z"],
  lab: ["M1 5h2V3h10v2h2v7h-2v2H3v-2H1z","M3 6h10v5H3zM7 1h2v3H7zM0 7h1v3H0zm15 0h1v3h-1z","M5 7h2v3H5zm4 0h2v3H9zM3 4h3v1H3z"],
  recipes: ["M2 4h12v8h-2v2H4v-2H2z","M0 5h16v2H0zm3-2h10v2H3zm3-2h4v2H6z","M4 8h2v3H4zm3 0h2v1H7z"],
  progress: ["M1 9h3v5H1zm5-3h3v8H6zm5-4h3v12h-3z","M0 14h16v1H0zM1 5h2V3h2v2H3v2H1z","M1 9h3v1H1zm5-3h3v1H6zm5-4h3v1h-3z"],
  weight: ["M2 1h12v1h1v12h-1v1H2v-1H1V2h1z","M4 3h8v4H4zM3 9h3v4H3zm7 0h3v4h-3z","M7 5h1V4h2v1H9v2H7z"],
  rank: ["M4 1h8v7h-2v2H9v3h3v2H4v-2h3v-3H6V8H4z","M1 2h3v2H2v2h2v2H2V7H0V2zm11 0h4v5h-2v1h-2V6h2V4h-2zM4 13h8v2H4z","M5 2h2v4H5zm3 0h3v1H8z"],
  gallery: ["M1 4h3V2h6v2h5v10H1z","M5 6h6v6H5zM2 5h2v2H2z","M6 7h4v4H6zm6-2h2v1h-2z"],
  bot: ["M2 4h12v2h2v5h-2v2H2v-2H0V6h2zM7 2h2v2H7z","M5 0h6v2H5zM2 13h4v2H2zm8 0h4v2h-4zM3 6h10v5H3z","M5 7h2v3H5zm5 0h2v3h-2z"],
  circuit: ["M1 1h6v6H1zm8 8h6v6H9z","M9 1h6v6H9zm-8 8h6v6H1z","M3 3h2v2H3zm8 8h2v2h-2zM3 11h2v2H3zm8-8h2v2h-2z"],
  colors: ["M1 2h6v6H1z","M9 2h6v6H9z","M5 9h6v6H5z"],
  dots: ["M3 1h10v2h2v10h-2v2H3v-2H1V3h2z","M5 3h6v2h2v6h-2v2H5v-2H3V5h2z","M6 6h4v4H6z"],
  fire: ["M7 0h2v3h2v4h2V5h1v7h-2v2h-2v1H6v-1H4v-2H2V7h2V4h1v3h2z","M7 7h2v2h2v4H9v2H7v-2H5v-3h2z","M7 11h2v3H7z"],
  drop: ["M7 1h2v3h2v3h2v2h1v4h-2v2H4v-2H2V9h1V7h2V4h2z","M4 8h2v4H4z","M6 5h2v2H6z"],
  timer: ["M4 4h8v2h2v7h-2v2H4v-2H2V6h2z","M5 0h6v2H9v2H7V2H5zm7 3h2v2h-2z","M7 6h2v4h3v1H7z"],
  star: ["M7 1h2v3h2v2h4v2h-2v2h-2v2H9v3H7v-3H5v-2H3V8H1V6h4V4h2z","M6 6h4v4H6z","M7 6h2v2H7z"],
  flag: ["M2 1h2v14H2zM4 2h11v8H4z","M4 2h3v4H4zm6 0h3v4h-3zM7 6h3v4H7zm6 0h2v4h-2z","M1 14h5v1H1z"],
};
export type Sprite = keyof typeof art;
const palette: Partial<Record<Sprite,string[]>> = {
  bot:["#88ffe3","#643697","#fff79b"], fire:["#f05955","#ffac39","#ffefac"],
  colors:["#ff5257","#54abff","#ffdb37"],dots:["#ff647f","#fff4bf","#763294"],
  lab:["#97f3ff","#292446"],nutrition:["#ff7b78","#77f3ab"],rank:["#ffca4f","#f28042"],drop:["#56baff","#c2faff"],
  star:["#ffc455","#ffea81"],flag:["#ffefcc","#3f255b"],weight:["#83ddff","#7145ac"]
};
export function Pixel({ name, size=24 }: { name:Sprite; size?:number }) {
  const tones = palette[name];
  return <svg aria-hidden className="bit" viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
    {art[name].map((d,i)=><path key={i} d={d} fill={tones?.[i] ?? ["var(--bit-ink,#92fbd3)","var(--bit-trim,#ff9e74)","#fff3cc"][i]}/>)}
  </svg>;
}

export function ArcadeTrack({ step, total,player }: {step?: number; total:number;player?:React.ReactNode}) {
  return <div aria-hidden className={step == null ? "bit-track idle" : "bit-track"}>
    {Array.from({length:total},(_,i)=><i key={i} style={{animationName:"pellet-"+i}} className={step != null && i < step ? "picked" : ""}/>)}
    <span style={{left: ((step ?? 0)/total*100)+"%"}}>{player??<Pixel name="bot" size={22}/>}</span>
    <b><Pixel name="star" size={16}/></b>
  </div>;
}
