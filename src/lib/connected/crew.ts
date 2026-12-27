import type { Card, Look } from "./model";
export type Person = { id: number; alias: string; look: Look | null };
export type Link = Person & {
  unread: boolean;
  sender: number;
  accepted: boolean;
  sent: Card | null;
  received: Card | null;
};
export type Group = {
  id: number;
  creator: number;
  size: number;
  title: string;
  code: string | null;
  emblem: string;
  expires: string;
};
export type Post = {
  id: number;
  author: number;
  kind: "chat" | "share" | "plan" | "challenge" | "media" | "comment" | "session" | "entry";
  body: string;
  card: Card | null;
  parent: number | null;
  starts: string | null;
  created: string;
  mime: string | null;
  goal: string;
  reactions: { member: number; reaction: string }[];
  answers: { member: number; response: string }[];
};
export type Room = { members: Person[]; posts: Post[]; invited: Pick<Person, "id" | "alias">[] };
export type ChatLine = Pick<Post, "id" | "author" | "body" | "created">;
export type Thread = { items: ChatLine[]; more: boolean };
export type Run = (op: string, data?: Record<string, unknown>) => Promise<boolean>;
export type Network = {
  alias: string;
  code: string;
  reminders: boolean;
  links: Link[];
  groups: Group[];
  invitations: (Pick<Group, "id" | "title" | "emblem"> & { alias: string })[];
  blocked: Person[];
};
export const emblems = ["✦", "☀", "☾", "❖", "✿"];
export const reactions = ["♥", "★", "✦"];
export const crewText = {
  notifications: ["Notifications Crew", "Crew notifications"],
  inApp: ["Alertes dans l’appli", "In-app alerts"],
  onDevice: ["Notifications sur cet appareil", "Device notifications"],
  alertHelp: [
    "Messages, invitations, défis et séances. Aucun nom ni texte de message sur l’écran verrouillé.",
    "Messages, invites, challenges and sessions. No names or message text on your lock screen.",
  ],
  deviceHelp: [
    "Sur iPhone, ajoute Go Beyond à l’écran d’accueil depuis Safari, puis ouvre l’app depuis son icône. Les alertes dans l’appli restent disponibles.",
    "On iPhone, add Go Beyond to your Home Screen in Safari, then launch it from its icon. In-app alerts still work.",
  ],
  pushBlocked: [
    "Autorise les notifications dans les réglages de ton appareil.",
    "Allow notifications in your device settings.",
  ],
  activate: ["Activer", "Enable"],
  deactivate: ["Désactiver", "Disable"],
  unread: ["Nouveautés dans Crew", "Crew updates"],
  addFriend: ["Ajouter un ami", "Add friend"],
  inviteCode: ["Code de ton ami", "Friend code"],
  copyCode: ["Copier", "Copy"],
  copied: ["Copié", "Copied"],
  copyHelp: ["Sélectionne le code pour le copier.", "Select the code to copy it."],
  manage: ["Réglages de l’équipe", "Crew settings"],
  back: ["Retour", "Back"],
  options: ["Options", "Options"],
  requests: ["Invitations", "Invites"],
  friendsHint: [
    "Ajoute un ami avec son code pour discuter.",
    "Add a friend with their code to start chatting.",
  ],
  noGroups: ["Crée un groupe avec tes amis.", "Create a group with your friends."],
  privateChat: ["Message", "Message"],
  privateNote: ["Discussion privée", "Private chat"],
  directInput: ["Message privé", "Direct message"],
  older: ["Messages précédents", "Earlier messages"],
  newMessage: ["Nouveau message", "New message"],
  startChat: ["Envoie le premier message.", "Send the first message."],
  messageHint: ["Écrire un message…", "Write a message…"],
  directWarning: [
    "Garde tes coordonnées et tes informations de santé privées.",
    "Keep contact and health details private.",
  ],
  newGroup: ["Nouveau groupe", "New group"],
  groupInfo: ["Infos du groupe", "Group info"],
  chooseFriends: ["Choisir des amis", "Choose friends"],
  groupHelp: [
    "Chacun reçoit une invitation et voit les nouveaux messages après avoir rejoint le groupe.",
    "Friends receive an invite and see new messages once they join.",
  ],
  pendingGroup: ["Invitation envoyée", "Invite sent"],
  inviteMore: ["Inviter des amis", "Invite friends"],
  joinByCode: ["Rejoindre avec un code", "Join with a code"],
  joinWarning: [
    "Ton pseudo et ton robot seront visibles par les autres membres, y compris les amis de la personne qui t’invite.",
    "Members, including the host’s other friends, will see your alias and robot.",
  ],
  expired: ["La liste a changé. Actualise et réessaie.", "The list changed. Refresh and try again."],
  challenges: ["Défis", "Challenges"],
  sessions: ["Séances", "Sessions"],
  newPlan: ["Organiser une séance", "Plan a session"],
  scheduleHint: [
    "Choisis une date à venir dans les douze prochains mois.",
    "Pick a future date within the next twelve months.",
  ],
  shareSession: ["Partager une séance", "Share a session"],
  shareThis: ["Partager cette séance", "Share this session"],
  toGroup: ["Choisir le groupe", "Choose a group"],
  noSession: ["Aucune séance terminée avec un exercice.", "No completed sessions with exercises yet."],
  noDestination: [
    "Rejoins un groupe dans Beyond Crew pour partager ta séance.",
    "Join a group in Beyond Crew to share your session.",
  ],
  includeDetails: [
    "Ajouter la durée active et le nombre d’exercices",
    "Include active time and exercise count",
  ],
  previewShare: ["Aperçu du partage", "Share preview"],
  posted: ["Séance partagée", "Session shared"],
  capture: ["Souvenir", "Memory"],
  challengeDone: ["Robot ajouté", "Robot added"],
  reactions: ["Réactions et commentaires", "Reactions and comments"],
  intro: [
    "Partage ton code seulement avec des personnes que tu connais. Tes amis et coéquipiers voient ton pseudo et ton robot.",
    "Only give your code to people you know. Friends and teammates see your alias and robot.",
  ],
  alias: ["Pseudo sans nom réel", "Alias without your real name"],
  enable: ["Activer Beyond Crew", "Enable Beyond Crew"],
  sendCard: ["Envoyer à un ami", "Send to a friend"],
  selectFriend: ["Choisir un ami", "Choose a friend"],
  cardConsent: [
    "Cet ami verra la carte ci-dessus. Elle remplacera celle que tu lui as envoyée auparavant. Tu peux la retirer dans Beyond Crew.",
    "This friend will see the card above. It replaces the one you previously sent them. You can withdraw it in Beyond Crew.",
  ],
  sent: ["Carte envoyée", "Card sent"],
  received: ["Carte reçue", "Card received"],
  withdraw: ["Retirer ma carte", "Withdraw my card"],
  noFriends: [
    "Ajoute un ami dans Beyond Crew pour lui envoyer ta carte.",
    "Add a friend in Beyond Crew to send them a card.",
  ],
  uploads: ["Mes médias partagés", "My shared media"],
  uploadHelp: [
    "Tu peux supprimer tes photos et vidéos même après avoir quitté le groupe.",
    "You can delete your photos and videos even after leaving a group.",
  ],
  friends: ["Amis", "Friends"],
  code: ["Mon code ami", "My friend code"],
  rotate: ["Nouveau code", "New code"],
  invite: ["Envoyer une invitation", "Send invite"],
  accept: ["Accepter", "Accept"],
  deny: ["Refuser", "Decline"],
  pending: ["En attente", "Pending"],
  unfriend: ["Retirer", "Remove"],
  block: ["Bloquer", "Block"],
  unblock: ["Débloquer", "Unblock"],
  groups: ["Groupes privés", "Private groups"],
  create: ["Créer un groupe", "Create group"],
  group: ["Nom du groupe", "Group name"],
  join: ["Rejoindre", "Join"],
  entry: ["Code d’invitation", "Invite code"],
  leave: ["Quitter le groupe", "Leave group"],
  exit: ["Mes groupes", "My groups"],
  revoke: ["Révoquer", "Revoke"],
  member: ["Membres", "Members"],
  chats: ["Discussion", "Chat"],
  feed: ["Fil", "Feed"],
  calendar: ["Agenda", "Calendar"],
  message: ["Message privé au groupe", "Private group message"],
  send: ["Envoyer", "Send"],
  delete: ["Supprimer", "Delete"],
  report: ["Signaler et masquer", "Report and hide"],
  reply: ["Commenter", "Comment"],
  plan: ["Programme partagé", "Shared plan"],
  schedule: ["Inviter le groupe", "Invite group"],
  goal: ["Objectif privé (facultatif)", "Private goal (optional)"],
  yes: ["Présent", "Going"],
  no: ["Absent", "Declined"],
  joinSession: ["Rejoindre la séance", "Join session"],
  share: ["Partager au groupe", "Share with group"],
  consent: [
    "J’ai l’accord des personnes concernées et je veux partager avec ce groupe.",
    "I have everyone’s consent and want to share with this group.",
  ],
  safe: [
    "Garde tes coordonnées et tes données de santé privées. Photos et vidéos courtes uniquement, sans preuve de performance.",
    "Keep contact details and health data private. Photos and short videos only. No proof of performance needed.",
  ],
  limit: [
    "Image jusqu’à 8 Mo, vidéo sans son jusqu’à 15 s et 2,5 Mo après compression.",
    "Image up to 8 MB, muted video up to 15 s and 2.5 MB after compression.",
  ],
  rules: [
    "Le code est valable 7 jours. Chaque membre doit être ami avec les autres. Un blocage sépare les groupes communs.",
    "Codes last 7 days. All members must be friends. Blocking separates shared groups.",
  ],
  empty: ["Rien ici pour le moment.", "Nothing here yet."],
  invalid: [
    "Vérifie le code, les amitiés et les champs. Les liens et coordonnées sont interdits.",
    "Check the code, friendships and fields. Links and contact details are not allowed.",
  ],
  rate: ["Trop de demandes. Réessaie dans une minute.", "Too many requests. Try again in a minute."],
  forbidden: ["Accès refusé ou invitation expirée.", "Access denied or invite expired."],
  media: ["Photo ou vidéo", "Photo or video"],
  challenge: ["Défi coopératif", "Co-op challenge"],
  challengeText: [
    "Un look par membre. Partagez vos robots pour compléter le tableau !",
    "One look per member. Share your robots to complete the collection!",
  ],
  contribute: ["Ajouter mon robot", "Add my robot"],
  session: ["J’ai terminé une séance avec mon robot.", "I finished a session with my robot."],
  sessionShare: ["Partager ma dernière séance sans détails", "Share my latest session without details"],
  remind: ["Rappels dans l’appli pour les séances acceptées", "In-app reminders for accepted sessions"],
  select: ["Choisir une carte", "Choose a card"],
  confirm: ["Confirmer", "Confirm"],
  score: ["Défi de réflexes", "Reflex challenge"],
  best: ["Partager ma dernière partie", "Share my last round"],
  scheduled: ["Séance de groupe à venir", "Upcoming group session"],
  add: ["Ajouter un exercice", "Add exercise"],
  at: ["Date et heure locales", "Local date and time"],
  expires: ["Expire le", "Expires"],
  confirmLeave: [
    "En quittant le groupe, tes publications et médias ne seront plus visibles, même si tu reviens. Continuer ?",
    "If you leave, your posts and media will stay hidden even if you come back. Continue?",
  ],
  confirmRemove: [
    "Retirer cet ami efface votre conversation privée et vous sépare dans les groupes communs. Continuer ?",
    "Removing this friend clears your private chat and separates you in shared groups. Continue?",
  ],
  confirmBlock: [
    "Bloquer cette personne efface votre conversation privée et vous sépare dans les groupes communs. Continuer ?",
    "Blocking clears your private chat and separates you in shared groups. Continue?",
  ],
  confirmMessage: ["Supprimer ce message pour vous deux ?", "Delete this message for both of you?"],
  confirmDelete: ["Supprimer cette publication et son média ?", "Delete this post and its media?"],
  invalidMedia: [
    "Média trop grand, trop long ou format non pris en charge.",
    "Media too large, too long or unsupported format.",
  ],
  notice: [
    "Les invitations ne donnent aucun accès aux journaux personnels.",
    "Invitations never grant access to personal logs.",
  ],
} as const;
