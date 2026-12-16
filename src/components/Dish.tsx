// Map by source ID so language changes never swap the artwork.
const dishes: Record<string,string> = {
  b1: "pancake",  g4: "pancake",  n12: "pancake",  n19: "pancake",  b2: "toastEgg",
  q6: "toastEgg",  g5: "toastEgg",  n10: "toastEgg",  n17: "toastEgg",  b3: "berries",
  s3: "berries",  q3: "berries",  g36: "berries",  g62: "berries",  n11: "berries",
  n68: "berries",  b4: "oats",  n14: "oats",  n76: "oats",  b5: "omelet",
  q2: "omelet",  g2: "omelet",  g8: "omelet",  n3: "omelet",  b6: "berryBowl",
  g1: "berryBowl",  g40: "berryBowl",  n1: "berryBowl",  n6: "berryBowl",  b7: "wrapEgg",
  g10: "wrapEgg",  n5: "wrapEgg",  b8: "dairy",  g34: "dairy",  n62: "dairy",
  n64: "dairy",  b9: "banana",  s12: "banana",  g3: "banana",  g6: "banana",
  g9: "banana",  g42: "banana",  n16: "banana",  n66: "banana",  n78: "banana",
  b10: "shak",  g44: "shak",  l1: "saladChicken",  g12: "saladChicken",  g48: "saladChicken",
  n28: "saladChicken",  l2: "bowl",  l3: "quinoa",  g46: "quinoa",  n51: "quinoa",
  l4: "wrapTurkey",  n39: "wrapTurkey",  l5: "tuna",  q1: "tuna",  g49: "tuna",
  l6: "wrapChicken",  q4: "wrapChicken",  g47: "wrapChicken",  n15: "wrapChicken",  l7: "saladBeef",
  l8: "soup",  d1: "salmon",  d6: "salmon",  g13: "salmon",  g26: "salmon",
  g52: "salmon",  n40: "salmon",  n41: "salmon",  n52: "salmon",  d2: "steak",
  g25: "steak",  g55: "steak",  n54: "steak",  d3: "chicken",  g11: "chicken",
  n21: "chicken",  n32: "chicken",  d4: "cod",  g22: "cod",  g56: "cod",
  n44: "cod",  n57: "cod",  d5: "meatball",  d7: "taco",  d8: "pepper",
  d9: "shrimpPasta",  n49: "shrimpPasta",  d10: "curry",  g27: "curry",  g54: "curry",
  n47: "curry",  d11: "roast",  g23: "roast",  g53: "roast",  n42: "roast",
  n53: "roast",  d12: "tofu",  g24: "tofu",  g31: "tofu",  n29: "tofu",
  n45: "tofu",  n55: "tofu",  s1: "balls",  s2: "apple",  g33: "apple",
  g59: "apple",  n61: "apple",  s4: "hummus",  n65: "hummus",  s5: "pineapple",
  s6: "nuts",  g35: "nuts",  g63: "nuts",  n69: "nuts",  s7: "avocado",
  n8: "avocado",  n75: "avocado",  s8: "edamame",  g61: "edamame",  n67: "edamame",
  n79: "edamame",  s9: "shake",  q7: "shake",  g32: "shake",  g39: "shake",
  n9: "shake",  n80: "shake",  s10: "chocolate",  s11: "bites",  s13: "skewer",
  s14: "peas",  q5: "pasta",  q8: "miso",  g50: "miso",  g7: "nutsDairy",
  g60: "nutsDairy",  n4: "nutsDairy",  n7: "nutsDairy",  n20: "nutsDairy",  n77: "nutsDairy",
  g14: "beef",  g19: "beef",  n35: "beef",  n43: "beef",  n60: "beef",
  g15: "wrapTuna",  n26: "wrapTuna",  g16: "chickenPasta",  n59: "chickenPasta",  g17: "peasSalad",
  n25: "peasSalad",  g18: "poke",  g20: "lentil",  g51: "lentil",  n27: "lentil",
  n38: "lentil",  g21: "shrimp",  g30: "shrimp",  n24: "shrimp",  g28: "turkey",
  n48: "turkey",  n56: "turkey",  g29: "chili",  g57: "chili",  n46: "chili",
  g37: "egg",  n63: "egg",  n73: "egg",  g38: "cucumber",  g41: "salmonEgg",
  g43: "honey",  n13: "honey",  n70: "honey",  g45: "muffin",  g58: "bar",
  n72: "bar",  n2: "bananaToast",  n18: "greenShake",  n22: "saladTuna",  n23: "wrapBeef",
  n30: "saladTurkey",  n31: "tunaPasta",  n33: "wrapPea",  n34: "saladShrimp",  n36: "eggSalad",
  n37: "pork",  n50: "pork",  n58: "pork",  n71: "pinkShake",  n74: "appleSauce",

};

export default function Dish({ id }: { id: string }) {
  const kind = dishes[id] ?? "bowl";
  const k = kind.toLowerCase();
  const cream = "#fff2bf", red = "#f45159", lime = "#95db57", gold = "#ffb43f", brown = "#994b37";
  const main = /salmon|shrimp|poke/.test(k) ? "#ff805a" : /tuna/.test(k) ? "#ed647c" :
    /beef|steak|pork|chili|meatball|lentil/.test(k) ? brown : /cod|tofu|turkey|miso/.test(k) ? cream : gold;
  const path = (d:string,fill:string) => <path d={d} fill={fill}/>;
  const egg = <><ellipse cx="16" cy="12" rx="7" ry="5" fill="#ffffeb"/><circle cx="17" cy="11" r="3" fill={gold}/></>;
  const plate = <><ellipse cx="16" cy="18" rx="15" ry="7" fill="#9481c2"/><ellipse cx="16" cy="16" rx="15" ry="7" fill="#fff5df"/><ellipse cx="16" cy="16" rx="12" ry="5" fill="#e1c9da"/></>;
  const dots = (colors:string[], y=10) => Array.from({length:12},(_,i)=>
    <rect key={i} x={6+i%6*3.4+(i%2)} y={y+Math.floor(i/6)*3-i%3} width="3" height="3" rx="1" fill={colors[i%colors.length]}/>);
  function food() {
    if(k.includes("shake")) return <>
      {path("M17 11V2H26V4H20V11","#fcce85")}
      {path("M7 6H25L22 25H10Z","#fff5dd")}
      {path("M9 10H23L21 23H11Z", k==="greenshake"?lime:k==="pinkshake"?red:"#db8c65")}
      {path("M11 11H13V19H11Z","#fff5dd")}<circle cx="8" cy="7" r="4" fill={gold}/>
    </>;
    if(k==="pancake") return <>{plate}{[17,13,9].map(y=><g key={y}><ellipse cx="16" cy={y+2} rx="12" ry="4" fill={brown}/><ellipse cx="16" cy={y} rx="12" ry="4" fill="#ffc965"/></g>)}
      {path("M10 8H23V12H21V18H18V12H14V14H11Z","#cf6a28")}{path("M13 6H20V9H13Z",cream)}</>;
    if(k.startsWith("wrap")||k==="taco") return <>{plate}<g transform="rotate(26 16 15)">
      {path("M6 9H26L22 25H10Z","#e6994a")}{path("M7 5H25V13H7Z",lime)}{dots([main,red,lime,main],7)}
      {path("M6 9L25 16L22 24H11Z",cream)}{path("M26 10L13 22L22 24Z","#f6c478")}</g></>;
    if(/toast|avocado|honey|cucumber/.test(k)) return <>{plate}
      {path("M5 10V6H8V4H24V6H27V12H25V22H7V12H5Z",brown)}
      {path("M7 7H25V11H23V20H9V11H7Z","#ffcb7a")}
      {path("M9 8H23V18H9Z",k==="honey"?cream:k==="bananatoast"?"#c87531":lime)}
      {k==="toastegg"?egg:[11,16,21].map(x=><circle key={x} cx={x} cy={13} r="2" fill={k==="cucumber"?"#287a50":k==="honey"?gold:cream}/>)}</>;
    if(k==="apple") return <>{plate}<circle cx="12" cy="14" r="8" fill={red}/><circle cx="19" cy="14" r="8" fill="#ff6850"/>{path("M15 8V2H17V8M17 5L22 1H26L23 5Z","#599238")}{path("M7 11H10V15H7Z",cream)}</>;
    if(/^(egg|omelet|shak|salmonegg)$/.test(k)) return <>{plate}<ellipse cx="16" cy="15" rx="13" ry="6" fill={k==="shak"?red:k==="salmonegg"?"#ff8558":gold}/>{k==="omelet"?dots([lime,red,gold],12):egg}</>;
    if(/chocolate|^bar$|muffin/.test(k)) return <>{plate}{path("M5 8H27V20H5Z",k==="chocolate"?"#502637":brown)}{dots([gold,"#d28a43"],11)}{k==="muffin"&&<ellipse cx="16" cy="8" rx="11" ry="6" fill="#e79a50"/>}</>;
    if(k==="skewer"||k==="bites"||k==="balls") return <>{plate}
      {path("M2 14H30V16H2Z",gold)}{[7,16,25].map((x,i)=><circle key={x} cx={x} cy="15" r="4" fill={k==="balls"?brown:k==="bites"?lime:[red,cream,lime][i]}/>)}</>;
    const sweet = /berry|berries|dairy|banana|oats|nuts|pineapple|applesauce/.test(k);
    const green = /salad|peas|quinoa|edamame|hummus/.test(k);
    const base = /soup|chili|curry/.test(k)?"#dd672d":green?"#55a344":k.includes("pasta")?gold:cream;
    return <>
      {path("M1 12H31V17H29V20H26V23H22V25H10V23H6V20H3V17H1Z","#422551")}
      {path("M3 14H29V17H27V19H24V21H8V19H5V17H3Z","#7867af")}
      {path("M5 16H13V18H5Z","#bba9ed")}
      <ellipse cx="16" cy="12" rx="15" ry="6" fill="#fff4dd"/><ellipse cx="16" cy="12" rx="13" ry="5" fill={base}/>
      {k==="dairy"?null:dots(sweet?(/berr/.test(k)?[red,"#56449d",red,cream]:k.includes("nut")?[brown,gold,cream]:[cream,gold]):k==="edamame"?[lime,"#64ae30"]:[lime,main,red,main,cream])}
      {/salmon|cod|steak|chicken|turkey|roast|pork|beef/.test(k) && <g transform="rotate(-12 16 10)">
        {path("M7 7H10V5H24V7H26V13H7Z",main)}
        <path d="M11 7L13 12M16 7L18 12M21 7L23 12" stroke={k==="salmon"?cream:brown} strokeWidth="1.5"/></g>}
      {k.includes("shrimp")&&<path d="M6 9a4 4 0 1 1 5 5M17 9a4 4 0 1 1 5 5" fill="none" stroke="#ff754d" strokeWidth="3"/>}
      {k==="hummus"&&path("M9 13V2H12V13M16 13L20 2H23L19 13",gold)}
      {k==="eggsalad"&&egg}
      {k==="pepper"&&path("M8 6H24V16H8Z",red)}
    </>;
  }
  return <svg className="gb-dish" aria-hidden viewBox="0 0 32 28" shapeRendering="crispEdges">{food()}</svg>;
}
