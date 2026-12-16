export const messages={
 fr:["C’est le moment de bouger ? Une petite marche si ça te dit !","Ton objectif, ton rythme. Quel petit pas te ferait plaisir aujourd’hui ?","Pause écran ? Dégourdis-toi les jambes avec moi !","Un peu de musique et quelques pas de danse ?","On se retrouve sur GO BEYOND ? Aujourd’hui, tu peux aussi choisir de te reposer."],
 en:["Time to move? How about a short walk if you feel like it?","Your goal, your pace. What small step sounds good today?","Screen break? Stretch your legs with me!","How about a little music and a few dance moves?","See you on GO BEYOND? A rest day is always an option, too."]
};
export function due(active:number,day:number,sent:number){
 const limit=active>=3?1:active>0?2:3;
 return sent<limit && (day===3 || (limit>=2&&day===6) || (limit===3&&day===1));
}
