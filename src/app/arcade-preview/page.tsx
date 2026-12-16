"use client";
import {useState} from "react";
import {RANKS,translateRankName} from "@/lib/ranks";
import {useLang} from "@/lib/i18n";
import {Celebration,lengths} from "@/components/RankCinema";
export default function ArcadePreview(){
 const [level,setLevel]=useState(0);
 const {lang,setLang}=useLang();
 return <main className="bg-mesh min-h-screen text-white p-6">
 <div className="mx-auto max-w-md space-y-4">
 <button className="float-right glass p-2" onClick={()=>setLang(lang==="fr"?"en":"fr")}>FR / EN</button>
 <h1 className="text-2xl text-gradient">GO BEYOND</h1>
 <h2>{lang==="fr"?"Cinématiques de rang":"Rank cinematics"}</h2>
 {RANKS.slice(1).map((r,i)=><button key={r.key} className="btn-primary w-full p-3 flex justify-between" onClick={()=>setLevel(i+1)}><span>{r.emoji} {translateRankName(r,lang)}</span><span>▶ {lengths[i+1]} s</span></button>)}
 <a className="block text-center" href="/">← GO BEYOND</a>
 {level>0 && <Celebration level={level} close={()=>setLevel(0)}/>}
 </div></main>
}