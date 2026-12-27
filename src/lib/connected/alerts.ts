export const alertText = {
  direct: ["Tu as reçu un message privé.", "You have a new private message."],
  friend: ["Tu as reçu une demande d’ami.", "You have a new friend request."],
  invite: ["Tu as reçu une invitation à un groupe.", "You have a new group invite."],
  chat: ["Nouveau message dans un groupe.", "New message in a group."],
  challenge: ["Un nouveau défi attend ton groupe.", "Your group has a new challenge."],
  plan: ["Ton groupe organise une séance.", "Your group is planning a session."],
  session: ["Une séance a été partagée dans ton groupe.", "A session was shared with your group."],
} as const;
export type AlertKind = keyof typeof alertText;
export type CrewAlert = { id: number; kind: AlertKind; topic: number; source: number | null };
export type Lane = "chats" | "sessions" | "challenges";
export function lane(kind: AlertKind): Lane | null {
  if (kind === "chat") return "chats";
  if (kind === "plan" || kind === "session") return "sessions";
  if (kind === "challenge") return "challenges";
  return null;
}
export function line(kind: AlertKind, lang: string) {
  return alertText[kind][lang === "en" ? 1 : 0];
}
