import {pool} from "@/db";
export async function prepare(){
 await pool.query(`CREATE TABLE IF NOT EXISTS gb_reminders (
   profile_id integer PRIMARY KEY REFERENCES user_profiles(id) ON DELETE CASCADE,
   endpoint text NOT NULL UNIQUE, keys jsonb NOT NULL, lang text NOT NULL,
   last_attempt date, week_of date, sent integer NOT NULL DEFAULT 0, cursor_no integer NOT NULL DEFAULT 0
 )`);
}
