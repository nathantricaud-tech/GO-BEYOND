import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { after, NextRequest } from "next/server";
import { pool } from "@/db";
import { deliver } from "@/lib/gb-push";
import { alert, inbox, dispatchCrew } from "@/lib/connected/alerts-db";
import type { PoolClient } from "pg";
import { action, Fault, integer, limited, requireThat, uuid } from "@/lib/connected/db";
import { emblems, reactions } from "@/lib/connected/crew";
import { look } from "@/lib/connected/model";
import { exercises } from "@/lib/exercises-db";
import { direct, disconnect, inviteGroup, message, respondGroup } from "@/lib/connected/chat-db";
import { loggedSession } from "@/lib/connected/wrapped-db";
import { activeMs, clock } from "@/lib/connected/time";

const code = () => randomBytes(12).toString("base64url");
const visibleLook = `jsonb_build_object('robot',c.state->'robot','gear',c.state->'gear','stage',c.state->'stage')`;
async function media(data: unknown) {
  const input = limited(data, 3400000);
  const parts = /^data:(image\/(?:jpeg|png|webp)|video\/(?:webm|mp4));base64,([A-Za-z0-9+/=]+)$/.exec(input);
  requireThat(parts);
  const [, mime, base64] = parts,
    bytes = Buffer.from(base64, "base64");
  requireThat(bytes.length > 16 && bytes.length <= 2500000);
  if (mime.startsWith("image/")) {
    try {
      const image = sharp(bytes, { limitInputPixels: 16000000 });
      const info = await image.metadata();
      requireThat(["jpeg", "png", "webp"].includes(info.format));
      return {
        mime: "image/webp",
        bytes: await image
          .rotate()
          .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 79 })
          .toBuffer(),
      };
    } catch {
      throw new Fault(415);
    }
  }
  requireThat(
    mime === "video/mp4" ? bytes.toString("ascii", 4, 8) === "ftyp" : bytes.readUInt32BE(0) === 0x1a45dfa3,
    415,
  );
  const {
    Input,
    BufferSource,
    MP4,
    WEBM,
    Conversion,
    Output,
    WebMOutputFormat,
    Mp4OutputFormat,
    BufferTarget,
  } = await import("mediabunny");
  const video = new Input({ source: new BufferSource(bytes), formats: [mime === "video/mp4" ? MP4 : WEBM] });
  try {
    const track = await video.getPrimaryVideoTrack();
    requireThat(track, 415);
    const length = await video.computeDuration();
    requireThat(length > 0 && length <= 15.2, 415);
    requireThat((await track.getDisplayWidth()) * (await track.getDisplayHeight()) <= 2073600, 415);
    requireThat(["avc", "vp8", "vp9", "av1"].includes((await track.getCodec()) ?? ""), 415);
    // Only the main video stream is allowed. Discard audio, attachments and descriptive tags
    // even for devices that upload the original MP4 without client-side compression.
    const target = new BufferTarget();
    const output = new Output({
      target,
      format: mime === "video/mp4" ? new Mp4OutputFormat() : new WebMOutputFormat(),
    });
    const conversion = await Conversion.init({
      input: video,
      output,
      tracks: "primary",
      audio: { discard: true },
      tags: {},
      showWarnings: false,
    });
    requireThat(conversion.isValid, 415);
    await conversion.execute();
    const result = target.buffer;
    requireThat(result && result.byteLength > 16 && result.byteLength <= 2500000, 415);
    return { mime, bytes: Buffer.from(result) };
  } catch {
    throw new Fault(415);
  } finally {
    video.dispose();
  }
}
async function network(db: PoolClient, id: number) {
  const me = (await db.query("SELECT alias,code,reminders FROM gb_handles WHERE profile_id=$1", [id]))
    .rows[0];
  if (!me) return null;
  const links = (
    await db.query(
      `SELECT h.profile_id AS id,h.alias,l.sender,l.accepted,
   CASE WHEN l.accepted THEN CASE WHEN sender=$1 THEN from_sender ELSE from_recipient END END AS sent,
   CASE WHEN l.accepted THEN CASE WHEN sender=$1 THEN from_recipient ELSE from_sender END END AS received,
   l.accepted AND EXISTS(SELECT 1 FROM gb_direct_messages d WHERE d.recipient=$1 AND d.sender=h.profile_id
     AND NOT d.seen AND NOT d.hidden) AS unread,
   CASE WHEN l.accepted THEN ${visibleLook} END AS look FROM gb_links l
   JOIN gb_handles h ON h.profile_id=CASE WHEN sender=$1 THEN recipient ELSE sender END
   JOIN gb_companions c ON c.profile_id=h.profile_id WHERE $1 IN(sender,recipient)`,
      [id],
    )
  ).rows;
  const groups = (
    await db.query(
      `SELECT g.id,g.title,g.creator,g.emblem,g.expires,CASE WHEN g.creator=$1 THEN g.code END AS code,
     (SELECT count(*)::int FROM gb_members x WHERE x.crew=g.id) AS size
   FROM gb_crews g JOIN gb_members m ON m.crew=g.id WHERE m.member=$1 ORDER BY g.id`,
      [id],
    )
  ).rows;
  const blocked = (
    await db.query(
      "SELECT target AS id,alias FROM gb_blocks JOIN gb_handles ON target=profile_id WHERE actor=$1",
      [id],
    )
  ).rows;
  const invitations = (
    await db.query(
      `SELECT g.id,g.title,g.emblem,h.alias FROM gb_crew_invites i JOIN gb_crews g ON i.crew=g.id
     JOIN gb_handles h ON h.profile_id=g.creator WHERE i.invitee=$1 AND i.expires>now() ORDER BY i.expires`,
      [id],
    )
  ).rows;
  return { ...me, links, groups, blocked, invitations };
}
async function separate(db: PoolClient, id: number, other: number) {
  await db.query("DELETE FROM gb_links WHERE (sender=$1 AND recipient=$2) OR (sender=$2 AND recipient=$1)", [
    id,
    other,
  ]);
  await disconnect(db, id, other);
  // Leave the common room, or remove the other member when I am the owner.
  await db.query(
    `DELETE FROM gb_members m USING gb_crews g WHERE m.crew=g.id AND m.member=CASE WHEN g.creator=$1 THEN $2::int ELSE $1::int END
   AND EXISTS(SELECT 1 FROM gb_members WHERE crew=g.id AND member=$1)
   AND EXISTS(SELECT 1 FROM gb_members WHERE crew=g.id AND member=$2)`,
    [id, other],
  );
}
async function room(db: PoolClient, id: number, group: number) {
  const members = (
    await db.query(
      `SELECT m.member AS id,h.alias,${visibleLook} AS look FROM gb_members m JOIN gb_handles h ON h.profile_id=m.member
 JOIN gb_companions c ON c.profile_id=m.member WHERE m.crew=$1 ORDER BY m.joined`,
      [group],
    )
  ).rows;
  const posts = (
    await db.query(
      `SELECT p.id,p.author,p.kind,p.body,p.card,p.parent,p.starts,p.created,f.mime,
  (SELECT goal FROM gb_attendance WHERE post=p.id AND member=$2) AS goal,
  coalesce((SELECT json_agg(json_build_object('member',r.member,'reaction',r.reaction)) FROM gb_reactions r JOIN gb_members m ON m.member=r.member AND m.crew=p.crew WHERE post=p.id AND p.created>=m.joined),'[]') AS reactions,
  coalesce((SELECT json_agg(json_build_object('member',a.member,'response',a.response)) FROM gb_attendance a JOIN gb_members m ON a.member=m.member AND m.crew=p.crew WHERE post=p.id AND p.created>=m.joined),'[]') AS answers
  FROM gb_posts p JOIN gb_members author ON author.member=p.author AND author.crew=p.crew
  JOIN gb_members viewer ON viewer.crew=p.crew AND viewer.member=$2 LEFT JOIN gb_media f ON f.post=p.id
  WHERE p.crew=$1 AND NOT p.hidden AND p.created>=viewer.joined AND p.created>=author.joined
  AND (p.parent IS NULL OR EXISTS (SELECT 1 FROM gb_posts parent JOIN gb_members pm ON parent.author=pm.member AND pm.crew=p.crew WHERE parent.id=p.parent AND NOT parent.hidden AND parent.created>=viewer.joined AND parent.created>=pm.joined))
  ORDER BY (p.starts>now()) DESC NULLS LAST,p.id DESC LIMIT 100`,
      [group, id],
    )
  ).rows;
  const invited = (
    await db.query(
      `SELECT i.invitee AS id,h.alias FROM gb_crew_invites i JOIN gb_handles h ON h.profile_id=i.invitee
     JOIN gb_crews g ON i.crew=g.id WHERE i.crew=$1 AND g.creator=$2 AND i.expires>now()`,
      [group, id],
    )
  ).rows;
  return { members, posts, invited };
}
async function charge(db: PoolClient, { id }: { id: number }, b: Record<string, unknown>) {
  if (
    ["alerts", "readAlerts", "network", "room", "reminders", "enable", "uploads", "direct"].includes(
      limited(b.op, 24),
    )
  )
    return;
  const rate = await db.query(
    `INSERT INTO gb_limits(actor,bucket) SELECT profile_id,date_trunc('minute',now()) FROM gb_handles WHERE profile_id=$1
      ON CONFLICT(actor,bucket) DO UPDATE SET count=gb_limits.count+1 RETURNING count`,
    [id],
  );
  requireThat(rate.rowCount, 403);
  requireThat(rate.rows[0].count <= 30, 429);
}
export async function POST(req: NextRequest) {
  const queued: number[] = [];
  const response = await action(
    req,
    async (db, profile, b) => {
      const id = profile.id,
        op = limited(b.op, 24);
      if (op === "alerts") return inbox(db, id);
      if (op === "readAlerts") {
        requireThat(Array.isArray(b.ids) && b.ids.length > 0 && b.ids.length <= 60);
        const ids = b.ids.map((v) => integer(v));
        await db.query("DELETE FROM gb_crew_alerts WHERE recipient=$1 AND id=ANY($2::int[])", [id, ids]);
        return { ok: true };
      }
      if (op === "network") return network(db, id);
      if (["direct", "sendDirect", "deleteDirect", "reportDirect"].includes(op))
        return direct(db, id, op, b, queued);
      if (op === "uploads" || op === "eraseUpload") {
        // List only the author's metadata. This also lets them erase a media file
        // after leaving the room, or after a report, without regaining room access.
        if (op === "eraseUpload") {
          const removed = await db.query(
            `UPDATE gb_posts p SET hidden=true WHERE id=$1 AND author=$2 AND kind='media'
            AND EXISTS(SELECT 1 FROM gb_media f WHERE f.post=p.id) RETURNING id`,
            [integer(b.post), id],
          );
          requireThat(removed.rowCount, 403);
          await db.query("DELETE FROM gb_media WHERE post=$1", [b.post]);
        }
        return (
          await db.query(
            `SELECT p.id,p.created,g.title,f.mime FROM gb_posts p JOIN gb_media f ON f.post=p.id
             JOIN gb_crews g ON g.id=p.crew WHERE p.author=$1 AND p.id<$2 ORDER BY p.id DESC LIMIT 20`,
            [id, integer(b.before ?? 2147483647)],
          )
        ).rows;
      }
      if (op === "reminders") {
        return (
          (
            await db.query(
              `SELECT p.id,p.starts FROM gb_posts p JOIN gb_attendance a ON a.post=p.id AND a.member=$1
      JOIN gb_members m ON m.member=$1 AND m.crew=p.crew JOIN gb_handles h ON h.profile_id=$1
      JOIN gb_members host ON host.member=p.author AND host.crew=m.crew
      WHERE NOT p.hidden AND h.reminders AND a.response='yes' AND p.created>=host.joined AND p.created>=m.joined AND p.starts BETWEEN now() AND now()+interval '30 minutes'
      ORDER BY p.starts LIMIT 1`,
              [id],
            )
          ).rows[0] ?? null
        );
      }
      if (op === "enable") {
        const exists = await db.query("SELECT 1 FROM gb_companions WHERE profile_id=$1", [id]);
        requireThat(exists.rowCount);
        await db.query(
          "INSERT INTO gb_handles(profile_id,alias,code) VALUES($1,$2,$3) ON CONFLICT(profile_id) DO NOTHING",
          [id, message(b.alias, 22), code()],
        );
        return network(db, id);
      }
      const self = await db.query("SELECT 1 FROM gb_handles WHERE profile_id=$1", [id]);
      requireThat(self.rowCount, 403);
      if (
        [
          "invite",
          "accept",
          "remove",
          "block",
          "unblock",
          "join",
          "leave",
          "revoke",
          "renew",
          "create",
          "inviteGroup",
          "cancelInvite",
          "acceptGroup",
          "declineGroup",
        ].includes(op)
      ) {
        // Serialize graph updates so a friendship cannot be revoked while a group is being joined.
        await db.query("SELECT pg_advisory_xact_lock(72,0)");
      }
      if (op === "rotate") await db.query("UPDATE gb_handles SET code=$1 WHERE profile_id=$2", [code(), id]);
      else if (op === "friendCard" || op === "withdraw") {
        const other = integer(b.other);
        let card = null;
        if (op === "friendCard") {
          requireThat(b.consent === true);
          card = (
            await db.query("SELECT card FROM gb_memories WHERE id=$1 AND profile_id=$2", [
              integer(b.memory),
              id,
            ])
          ).rows[0]?.card;
          requireThat(card, 403);
        }
        const updated = await db.query(
          `UPDATE gb_links SET
          from_sender=CASE WHEN sender=$1 THEN $3 ELSE from_sender END,
          from_recipient=CASE WHEN recipient=$1 THEN $3 ELSE from_recipient END
          WHERE accepted AND ((sender=$1 AND recipient=$2) OR (sender=$2 AND recipient=$1))`,
          [id, other, card],
        );
        requireThat(updated.rowCount, 403);
      } else if (op === "remind") {
        requireThat(typeof b.enabled === "boolean");
        await db.query("UPDATE gb_handles SET reminders=$1 WHERE profile_id=$2", [b.enabled, id]);
      } else if (op === "invite") {
        const invite = await db.query(
          `INSERT INTO gb_links(sender,recipient)
      SELECT $1,profile_id FROM gb_handles h WHERE code=$2 AND profile_id<>$1 AND NOT EXISTS
      (SELECT 1 FROM gb_blocks WHERE (actor=$1 AND target=h.profile_id) OR (actor=h.profile_id AND target=$1))
      ON CONFLICT DO NOTHING RETURNING recipient`,
          [id, limited(b.code, 16, 16)],
        );
        requireThat(invite.rowCount, 403);
        await alert(db, queued, id, "friend", id, null, [invite.rows[0].recipient]);
      } else if (["accept", "remove", "block", "unblock"].includes(op)) {
        const other = integer(b.other);
        if (op === "accept") {
          requireThat(
            (
              await db.query(
                "UPDATE gb_links SET accepted=true WHERE sender=$1 AND recipient=$2 AND NOT accepted",
                [other, id],
              )
            ).rowCount,
            403,
          );
        } else if (op === "unblock") {
          await db.query("DELETE FROM gb_blocks WHERE actor=$1 AND target=$2", [id, other]);
        } else {
          const link = await db.query(
            "SELECT 1 FROM gb_links WHERE (sender=$1 AND recipient=$2) OR (sender=$2 AND recipient=$1)",
            [id, other],
          );
          if (!link.rowCount) {
            requireThat(op === "block" && id !== other, 403);
            const common = await db.query(
              `SELECT 1 FROM gb_members x JOIN gb_members y ON y.crew=x.crew
               WHERE x.member=$1 AND y.member=$2 LIMIT 1`,
              [id, other],
            );
            requireThat(common.rowCount, 403);
          }
          if (op === "block")
            await db.query("INSERT INTO gb_blocks(actor,target) VALUES($1,$2)", [id, other]);
          await separate(db, id, other);
        }
      } else if (op === "create") {
        const title = message(b.title, 32),
          emblem = limited(b.emblem, 4);
        requireThat(emblems.includes(emblem));
        const created = await db.query(
          "INSERT INTO gb_crews(creator,title,emblem,code) VALUES($1,$2,$3,$4) RETURNING id",
          [id, title, emblem, code()],
        );
        await db.query("INSERT INTO gb_members(crew,member) VALUES($1,$2)", [created.rows[0].id, id]);
        const group = created.rows[0].id;
        await inviteGroup(db, id, group, b.friends ?? [], queued);
        return { ...(await network(db, id)), openGroup: group };
      } else if (op === "acceptGroup" || op === "declineGroup") {
        const group = integer(b.group);
        await respondGroup(db, id, group, op === "acceptGroup");
        if (op === "acceptGroup") return { ...(await network(db, id)), openGroup: group };
      } else if (op === "join") {
        const crew = (
          await db.query("SELECT id FROM gb_crews WHERE code=$1 AND expires>now()", [limited(b.code, 16, 16)])
        ).rows[0];
        requireThat(crew, 403);
        const check = await db.query(
          `SELECT count(*) AS size,count(l.sender) AS friends FROM gb_members m
       LEFT JOIN gb_links l ON l.accepted AND ((l.sender=m.member AND l.recipient=$1) OR (l.sender=$1 AND l.recipient=m.member))
       WHERE crew=$2`,
          [id, crew.id],
        );
        requireThat(check.rows[0].size < 12 && check.rows[0].size === check.rows[0].friends, 403);
        await db.query("INSERT INTO gb_members(crew,member) VALUES($1,$2)", [crew.id, id]);
        await db.query("DELETE FROM gb_crew_invites WHERE crew=$1 AND invitee=$2", [crew.id, id]);
        return { ...(await network(db, id)), openGroup: crew.id };
      } else {
        const group = integer(b.group);
        const access = (
          await db.query(
            `SELECT g.creator,m.joined FROM gb_members m JOIN gb_crews g ON g.id=m.crew
      WHERE m.crew=$1 AND m.member=$2 FOR SHARE OF m`,
            [group, id],
          )
        ).rows[0];
        requireThat(access, 403);
        if (op === "inviteGroup" || op === "cancelInvite") {
          requireThat(access.creator === id, 403);
          if (op === "inviteGroup") await inviteGroup(db, id, group, b.friends, queued);
          else
            await db.query("DELETE FROM gb_crew_invites WHERE crew=$1 AND invitee=$2", [
              group,
              integer(b.other),
            ]);
          return room(db, id, group);
        } else if (op === "leave") {
          requireThat(access.creator !== id, 403);
          await db.query("DELETE FROM gb_members WHERE crew=$1 AND member=$2", [group, id]);
        } else if (op === "renew" || op === "revoke") {
          requireThat(access.creator === id, 403);
          await db.query("UPDATE gb_crews SET code=$1,expires=now()+interval '7 days' WHERE id=$2", [
            op === "renew" ? code() : null,
            group,
          ]);
        } else {
          if (op === "room") return room(db, id, group);
          const parent = b.post ? integer(b.post) : null;
          const target = parent
            ? (
                await db.query(
                  `SELECT p.* FROM gb_posts p JOIN gb_members a ON a.crew=p.crew AND a.member=p.author
       WHERE p.crew=$1 AND p.id=$2 AND p.created>=a.joined AND p.created>=(SELECT joined FROM gb_members WHERE member=$3 AND crew=$1) AND (NOT p.hidden OR ($4 AND p.author=$3)) FOR UPDATE OF p`,
                  [group, parent, id, op === "delete"],
                )
              ).rows[0]
            : null;
          if (parent) requireThat(target, 403);
          if (op === "delete" || op === "report") {
            requireThat(target);
            if (op === "report")
              await db.query("INSERT INTO gb_reports(post,member) VALUES($1,$2) ON CONFLICT DO NOTHING", [
                parent,
                id,
              ]);
            else requireThat(target.author === id || access.creator === id, 403);
            if (op === "delete") {
              await db.query("DELETE FROM gb_media WHERE post=$1", [parent]);
              await db.query("UPDATE gb_posts SET body='',card=NULL WHERE id=$1", [parent]);
            }
            await db.query("UPDATE gb_posts SET hidden=true WHERE id=$1", [parent]);
          } else if (op === "react") {
            requireThat(target && reactions.includes(limited(b.reaction, 3)));
            await db.query(
              "INSERT INTO gb_reactions(post,member,reaction) VALUES($1,$2,$3) ON CONFLICT(post,member) DO UPDATE SET reaction=excluded.reaction",
              [parent, id, b.reaction],
            );
          } else if (op === "answer") {
            requireThat(target?.kind === "plan" && (b.response === "yes" || b.response === "no"));
            await db.query(
              `INSERT INTO gb_attendance(post,member,response,goal) VALUES($1,$2,$3,$4)
         ON CONFLICT(post,member) DO UPDATE SET response=excluded.response,goal=excluded.goal`,
              [parent, id, b.response, limited(b.goal ?? "", 120, 0)],
            );
          } else if (op === "publish") {
            const kind = limited(b.kind, 16);
            let body = "",
              card = null,
              starts = null,
              file = null;
            requireThat(kind === "comment" ? target && !target.parent : !parent);
            if (kind === "chat" || kind === "comment") body = message(b.body);
            else if (kind === "plan") {
              starts = new Date(limited(b.starts, 32));
              requireThat(starts.getTime() > Date.now() && starts.getTime() < Date.now() + 366 * 86400000);
              requireThat(
                Array.isArray(b.list) &&
                  b.list.length > 0 &&
                  b.list.length <= 16 &&
                  b.list.every((ex) => exercises.some((e) => e.id === ex)),
              );
              body = b.list.join(",");
            } else if (kind === "challenge") {
              requireThat(b.mode === "score" || b.mode === "looks");
              body = b.mode;
            } else {
              requireThat(b.consent === true);
              if (kind === "share") {
                card = (
                  await db.query("SELECT card FROM gb_memories WHERE id=$1 AND profile_id=$2", [
                    integer(b.memory),
                    id,
                  ])
                ).rows[0]?.card;
                requireThat(card, 403);
              } else if (kind === "session") {
                // Only a finished, non-empty session owned by the sender can be shared.
                // No internal IDs, exact dates, exercises, goals or health metrics leave this query.
                const completed = (
                  await db.query(
                    `SELECT s.started,s.ended,s.rest_ms,
                    (SELECT count(*)::int FROM gb_receipts r JOIN workout_logs w
                      ON r.log_id=w.id AND w.profile_id=s.profile_id
                      WHERE r.session_id=s.id AND r.profile_id=s.profile_id) AS count
                   FROM gb_sessions s WHERE s.profile_id=$1 AND s.ended IS NOT NULL
                     AND ($2::uuid IS NULL OR s.id=$2) AND ${loggedSession}
                   ORDER BY s.ended DESC LIMIT 1`,
                    [id, b.sessionId == null ? null : uuid(b.sessionId)],
                  )
                ).rows[0];
                requireThat(completed);
                if (b.details === true) {
                  requireThat(b.sessionId);
                  body = completed.count + " " + clock(activeMs(completed));
                }
              } else if (kind === "media") {
                await db.query("SELECT pg_advisory_xact_lock(73,$1)", [id]);
                const quota = await db.query(
                  "SELECT count(*) AS n FROM gb_posts WHERE author=$1 AND kind='media' AND created>now()-interval '1 day'",
                  [id],
                );
                requireThat(quota.rows[0].n < 10, 429);
                file = await media(b.data);
              } else requireThat(false);
            }
            const res = await db.query(
              `INSERT INTO gb_posts(crew,author,kind,body,card,parent,starts)
          VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
              [group, id, kind, body, card, parent, starts],
            );
            if (kind !== "comment") {
              const category = kind === "challenge" || kind === "plan" || kind === "session" ? kind : "chat";
              await alert(db, queued, id, category, group, res.rows[0].id);
            }
            if (file)
              await db.query("INSERT INTO gb_media(post,mime,bytes) VALUES($1,$2,$3)", [
                res.rows[0].id,
                file.mime,
                file.bytes,
              ]);
            if (starts)
              await db.query("INSERT INTO gb_attendance(post,member,response) VALUES($1,$2,'yes')", [
                res.rows[0].id,
                id,
              ]);
          } else if (op === "contribute") {
            requireThat(target?.kind === "challenge" && b.consent === true);
            let card = null,
              body = "";
            if (target.body === "score") {
              const game = (
                await db.query(
                  "SELECT detail FROM gb_events WHERE profile_id=$1 AND kind='game' AND at>=$2 ORDER BY id DESC LIMIT 1",
                  [id, target.created],
                )
              ).rows[0];
              requireThat(game);
              body = game.detail.game + " " + game.detail.ms;
            } else {
              requireThat(
                !(
                  await db.query(
                    "SELECT 1 FROM gb_posts WHERE parent=$1 AND author=$2 AND kind='entry' AND NOT hidden",
                    [parent, id],
                  )
                ).rowCount,
                409,
              );
              const state = (await db.query("SELECT state FROM gb_companions WHERE profile_id=$1", [id]))
                .rows[0].state;
              card = { look: look(state), lines: [] };
            }
            await db.query(
              "INSERT INTO gb_posts(crew,author,kind,body,card,parent) VALUES($1,$2,'entry',$3,$4,$5)",
              [group, id, body, card, parent],
            );
          } else requireThat(false);
          return room(db, id, group);
        }
      }
      return network(db, id);
    },
    charge,
  );
  if (
    response.ok &&
    queued.length &&
    process.env.GB_VAPID_PUBLIC &&
    process.env.GB_VAPID_PRIVATE &&
    process.env.VERCEL_ENV !== "preview"
  ) {
    after(async () => {
      try {
        await dispatchCrew(pool, queued, (device, body) => deliver(device, body, true));
      } catch {
        console.error("Crew notification delivery failed");
      }
    });
  }
  return response;
}
