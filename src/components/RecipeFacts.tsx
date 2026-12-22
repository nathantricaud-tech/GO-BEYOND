"use client";
import { useCopy } from "./connected/Hub";
import batches from "@/lib/recipe-portions.json";
import { ingredientNames } from "@/lib/portion-copy";
export default function RecipeFacts({ id }: { id: string }) {
  const { lang, tr } = useCopy(),
    ref = batches[id as keyof typeof batches];
  if (!ref) return null;
  return (
    <div className="gb-facts">
      <p>
        {tr("yield")} · {ref.servings} {tr(ref.servings === 1 ? "serving" : "servings")}
      </p>
      <details>
        <summary>{tr("portionDetails")}</summary>
        <p>{tr("assumptions")}</p>
        <ul>
          {Object.entries(ref.grams).map(([k, g]) => (
            <li key={k}>
              {ingredientNames[k][lang === "fr" ? 0 : 1]} · {g} g
            </li>
          ))}
        </ul>
        <a
          className="underline"
          href="https://fdc.nal.usda.gov/data-documentation.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          USDA FoodData Central · SR Legacy
        </a>
      </details>
    </div>
  );
}
