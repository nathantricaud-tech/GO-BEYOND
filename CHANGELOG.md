# GO BEYOND · The Connected Update

Go further. Together.

## 3.3.1 · Français

- Les filtres Tout, Photos, Robots et Cartes s’appliquent à toute la galerie. La prise de photo et l’historique personnel apparaissent uniquement dans Tout et Photos.
- On peut supprimer une photo depuis sa miniature ou l’image ouverte après confirmation. Le serveur vérifie le propriétaire et la version de la photo. Une image remplacée sur un autre appareil est protégée. L’original du téléphone reste intact.
- Une cloche dans RoboLab → Équipe permet de régler les alertes dans l’appli et d’activer séparément les notifications sur chaque appareil compatible. Les messages, demandes d’amis, invitations, défis et séances des groupes sont pris en charge. Les alertes externes ne contiennent ni nom ni contenu privé. Sur iPhone, utiliser Go Beyond depuis l’écran d’accueil et autoriser les notifications.
- Deux tables supplémentaires gèrent les alertes en attente et les appareils inscrits. Les rappels du robot restent indépendants.

## 3.3.1 · English

- All, Photos, Robots and Cards now filter the entire gallery. Monthly photos and personal photo history appear only under All and Photos.
- Delete an uploaded photo from a thumbnail or the viewer after confirmation. Ownership and version checks protect photos replaced on a different device. Your phone’s original stays intact.
- Use the bell in RoboLab → Crew to manage in-app alerts and opt into notifications per compatible device. Alerts cover messages, requests, invitations, challenges and group sessions. Lock-screen messages contain no names or private content. On iPhone, launch the app from the Home Screen and allow notifications.
- Two new tables store pending alerts and device subscriptions separately from robot reminders.

## 3.3 · Français

- Dans RoboLab → Équipe, ajoute un ami avec son code. Après acceptation, ouvre son profil puis choisis « Message » pour discuter en privé. Un point signale les nouveaux messages.
- Nomme un groupe et coche les amis à inviter. Chacun choisit de rejoindre le groupe. Les discussions, défis et séances ont chacun leur onglet. Le code des groupes existants reste utilisable.
- Partage une séance terminée depuis son récapitulatif ou depuis l’onglet Séances du groupe. Seuls la durée et le nombre d’exercices peuvent être ajoutés sur demande. Les journaux restent privés.
- Supprime tes captures de robot depuis Galerie ou Souvenirs après confirmation. Les cartes Wrapped et les copies déjà partagées sont conservées. Le bouton des jeux ne recouvre plus l’onglet Galerie par défaut.
- Les messages peuvent être supprimés ou signalés. Le blocage reste possible entre membres d’un groupe sans lien d’amitié. Deux nouvelles tables conservent les conversations privées et les invitations de groupe.

## 3.3 · English

- In RoboLab → Crew, add friends by code. Once accepted, open a friend’s profile and tap Message to chat privately. A dot marks unread messages.
- Name a group and select friends to invite. Each person chooses whether to join. Chat, challenges and sessions have their own tabs. Existing group codes still work.
- Share a completed session from the recap or the group’s Sessions tab. Optionally include its duration and exercise count. Personal logs stay private.
- Confirm deletion of your robot snapshots from Gallery or Memories. Wrapped cards and previously shared copies stay intact. The game button no longer covers the Gallery tab by default.
- Messages can be deleted or reported. Group members can block each other even if they are not friends. Two new tables store private conversations and group invites.

## 3.2.1 · Français

- Depuis chaque fiche, on peut démarrer ou reprendre une séance sans perdre sa saisie. Seule la quête du jour peut être validée à part. Elle conserve ses points et ses kcal estimées sans créer de séance ni colorer le calendrier en rouge.
- L’accueil additionne les chronos des séances avec exercice à la seconde, pauses déduites. Les séances terminées sont rattachées à leur date de fin en UTC. Les anciens journaux sont conservés.
- Le total quotidien reprend toutes les estimations enregistrées, même au-delà de 50 exercices. Les souvenirs indiquent aussi les kcal de chaque séance. Aucune modification du schéma de données.

## 3.2.1 · English

- Start or resume a session on the exercise screen without losing your input. Only the daily quest can be completed separately. It keeps its points and estimated energy without creating a session or marking the calendar red.
- Home adds the timers of sessions with exercises to the second, excluding pauses. Completed sessions use their UTC end date. Historical logs are preserved.
- Daily energy totals include all recorded estimates, even beyond 50 entries. Memories also shows the estimate for each session. No database schema changes.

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

Run `npm ci`, `npm run typecheck -- --incremental false`, `npm run lint` and `npm run build` with a configured database and session secret. Keep credentials outside version control. The Vercel release build applies the four additive SQL files in one transaction on the intended project. In case of failure the build stops. Roll back by restoring the previous ready deployment in Vercel. Keep the new tables for a later upgrade.

Run integration tests only on a dedicated, disposable loopback database. See `tests/database.mjs`, `tests/connected.mjs`, `tests/monthly.mjs`, `tests/monthly.py`, `tests/session.py`, `tests/mobile.py` and `tests/alerts.py`.
