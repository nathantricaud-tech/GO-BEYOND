# GO BEYOND · The Connected Update

Go further. Together.

## 3.2 · Français

- Le calendrier revient en tête d’accueil. Le RoboLab réunit l’atelier, les groupes privés et les souvenirs. Six robots, quatre stades et des objets déblocables accompagnent les rangs existants.
- La rubrique Sport propose 49 démonstrations animées. Le compagnon suit la séance, les pauses et la fin. Les fiches donnent la priorité aux séries et répétitions ou au temps actif. Nutrition réunit menus et recettes.
- Le Wrapped s’ouvre automatiquement à la première visite du mois si le mois précédent comporte une activité sportive. En janvier, le bilan de décembre inclut aussi l’année. Le panneau de lancement manuel a été retiré. Les cartes enregistrées restent dans la galerie.
- L’alerte mensuelle est facultative. Les données sont privées par défaut. Les partages dépendent d’une action explicite. Les journaux, rangs et cartes sont conservés.
- Les estimations d’énergie et illustrations de mouvements sont indicatives. Les réponses aux invitations, médias, séances et cartes sont soumis à des contrôles d’accès.

## 3.2 · English

- Home opens on the calendar. RoboLab brings together the studio, private groups and memories. Six robots, four stages and unlockable items complement existing ranks.
- Training includes 49 animated demonstrations. The companion follows sessions, breaks and the finish. Exercise forms put sets and reps or active time first. Nutrition includes meal plans and recipes.
- Wrapped opens automatically on the first visit of the month when the previous month has workout activity. January’s December recap includes the year. Manual playback controls have been removed. Saved cards remain in the gallery.
- Monthly alerts are optional. Stats are private by default. Sharing requires an explicit action. Existing logs, ranks and cards carry over.
- Energy estimates and exercise illustrations are approximate. Access checks protect invitation responses, media, sessions and cards.

## Maintenance

Run `npm ci`, `npm run typecheck -- --incremental false`, `npm run lint` and `npm run build` with a configured database and session secret. Keep credentials outside version control. The Vercel release build applies the two additive SQL files in one transaction on the intended project. In case of failure the build stops. Roll back by restoring the previous ready deployment in Vercel. Keep the new tables for a later upgrade.

Run integration tests only on a dedicated, disposable loopback database. See `tests/database.mjs`, `tests/connected.mjs`, `tests/monthly.mjs`, `tests/monthly.py` and `tests/mobile.py`.
