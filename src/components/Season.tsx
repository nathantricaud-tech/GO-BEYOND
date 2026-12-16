"use client";
import { useEffect } from "react";

const seasons = ["winter","spring","summer","autumn"] as const;

export function useSeason() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const current = seasons[Math.floor(((new Date().getMonth()+1)%12)/3)];
      if (root.dataset.season !== current) root.dataset.season = current;
    };
    sync();
    const timer = window.setInterval(sync, 60000);
    document.addEventListener("visibilitychange",sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange",sync);
      delete root.dataset.season;
    };
  },[]);
}

export function Weather({home=false}:{home?:boolean}) {
  return <div aria-hidden className={home ? "bit-weather home" : "bit-weather"}>
    {Array.from({length:home ? 36 : 13},(_,i) =>
      <i key={i} style={{
        left: ((i*37+3)%100)+"%", width: (7+(i*7)%11)+"px",
        animationDuration: (9+(i*5)%9)+"s", animationDelay: -(i*3.71%17)+"s",
      }}><b/></i>)}
  </div>;
}
