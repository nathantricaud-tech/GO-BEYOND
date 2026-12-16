"use client";
import {useEffect,useState} from "react";
import {useLang} from "@/lib/i18n";
import {messages} from "@/lib/reminders";
import {Pixel} from "./Pixels";

async function request(action:string,profileId:number,lang:string,device?:PushSubscription){
 const res=await fetch("/api/reminders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,profileId,lang,device})});
 if(!res.ok)throw Error();
 return res.json();
}

export function RobotReminders({profileId}:{profileId:number}){
 const {lang}=useLang(),fr=lang==="fr";
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(true);
 const [notice,setNotice]=useState("");
 const [example,setExample]=useState(-1);
 useEffect(()=>{
   let active=true;
   async function sync(){
     if(!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)){
       if(active)setNotice(fr?"Notifications indisponibles ici. Sur iPhone, ouvre l’app depuis l’écran d’accueil.":"Notifications unavailable here. On iPhone, open the app from the Home Screen.");
       return;
     }
     const reg=await navigator.serviceWorker.getRegistration();
     const sub=await reg?.pushManager.getSubscription();
     if(sub){
       const data=await request("sync",profileId,lang,sub);
       if(active)setEnabled(data.enabled);
     }
   }
   sync().catch(()=>{if(active)setNotice(fr?"Vérification impossible.":"Could not check reminders.")}).finally(()=>{if(active)setBusy(false)});
   return ()=>{active=false};
 },[profileId,lang,fr]);
 async function toggle(){
   setBusy(true);setNotice("");
   try{
     if(enabled){
       await request("off",profileId,lang);
       setEnabled(false);setExample(-1);
       const reg=await navigator.serviceWorker.getRegistration();
       await (await reg?.pushManager.getSubscription())?.unsubscribe();
       return;
     }
     if(await Notification.requestPermission()!=="granted"){
       setNotice(fr?"Autorise les notifications dans ton navigateur pour les recevoir.":"Allow notifications in your browser to receive reminders.");return;
     }
     const {publicKey}=await (await fetch("/api/reminders")).json();
     if(!publicKey){setNotice(fr?"Rappels disponibles sur la version publique.":"Reminders are available in production.");return}
     const reg=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>setTimeout(reject,8000))]);
     const key=Uint8Array.from(atob(publicKey.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
     const sub=await reg.pushManager.getSubscription()??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
     await request("on",profileId,lang,sub);
     setEnabled(true);setExample(0);
   }catch{setNotice(fr?"Modification impossible. Vérifie les autorisations de ce navigateur.":"Could not update reminders. Check browser permissions.")}
   finally{setBusy(false)}
 }
 return <section className="glass p-4 space-y-3">
   <div className="flex items-center gap-3">
    <button className="gb-wave" aria-label={fr?"Aperçu du message suivant":"Preview next message"} onClick={()=>setExample((example+1)%5)}><Pixel name="bot" size={40}/></button>
    <h3 className="flex-1">{fr?"Rappels du robot":"Robot reminders"}</h3>
    <button type="button" className="btn-primary px-3 py-2" aria-pressed={enabled} disabled={busy || typeof window==="undefined" || !("Notification" in window && "PushManager" in window && "serviceWorker" in navigator)} onClick={toggle}>
     {enabled?(fr?"Désactiver":"Turn off"):(fr?"Activer":"Turn on")}
    </button>
   </div>
   <p className="text-sm text-gray-300">{fr?"Jusqu’à 3 rappels par semaine sur ton dernier appareil activé. Plus tu enregistres de jours de sport, moins tu reçois de rappels. Touche le robot pour un aperçu.":"Up to 3 reminders per week on your last enabled device. Log more workout days to get fewer reminders. Tap the robot to preview."}</p>
   {example>=0 && <p key={example} className="gb-bubble" aria-live="polite">{messages[lang][example]}</p>}
   {notice && <p role="status">{notice}</p>}
 </section>
}

export function RobotToast(){
 const [body,setBody]=useState("");
 useEffect(()=>{
   if(!("serviceWorker" in navigator))return;
   let timer:number;
   function show(text:string){
    setBody(text);clearTimeout(timer);timer=window.setTimeout(()=>setBody(""),8500);
   }
   function receive(e:MessageEvent){if(e.data?.type==="gb-reminder")show(e.data.body)}
   const url=new URL(location.href);
   if(url.searchParams.has("robot")){
    const id=Number(url.searchParams.get("robot"));
    if(Number.isInteger(id)&&id>=0&&id<5)show(messages[localStorage.getItem("gb_lang")==="en"?"en":"fr"][id]);
    url.searchParams.delete("robot");history.replaceState(null,"",url);
   }
   navigator.serviceWorker.addEventListener("message",receive);
   return ()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener("message",receive)};
 },[]);
 return body?<button className="gb-toast" onClick={()=>setBody("")}><span className="gb-wave"><Pixel name="bot" size={46}/></span><span className="gb-bubble">{body} ×</span></button>:null;
}
