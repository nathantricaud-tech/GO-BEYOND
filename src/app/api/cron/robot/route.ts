import {NextRequest,NextResponse} from "next/server";
import {pool} from "@/db";
import {prepare} from "@/lib/reminder-db";
import {deliver} from "@/lib/gb-push";
import {due,messages} from "@/lib/reminders";
export const maxDuration=60;
export async function GET(req:NextRequest){
 if(!process.env.CRON_SECRET||req.headers.get("authorization")!=="Bearer "+process.env.CRON_SECRET)return new Response(null,{status:401});
 const day=new Date().getUTCDay();
 if(![1,3,6].includes(day))return NextResponse.json({sent:0});
 await prepare();
 const {rows}=await pool.query(`SELECT r.*,CASE WHEN week_of=date_trunc('week',current_date)::date THEN sent ELSE 0 END AS used,
   (SELECT count(DISTINCT log_date)::int FROM workout_logs WHERE profile_id=r.profile_id AND log_date BETWEEN current_date-6 AND current_date) AS active
   FROM gb_reminders r WHERE last_attempt IS DISTINCT FROM current_date AND NOT EXISTS
   (SELECT 1 FROM workout_logs WHERE profile_id=r.profile_id AND log_date=current_date)`);
 let sent=0,failed=0;
 const jobs=rows.filter(r=>due(r.active,day,r.used));
 await Promise.all(Array.from({length:Math.min(10,jobs.length)},async()=>{
   while(jobs.length){
     const r=jobs.pop();
     const ids=[r.profile_id,r.endpoint];
     const claim=await pool.query("UPDATE gb_reminders SET last_attempt=current_date WHERE profile_id=$1 AND endpoint=$2 AND last_attempt IS DISTINCT FROM current_date",ids);
     if(!claim.rowCount)continue;
     const lang=r.lang==="en"?"en":"fr";
     const status=await deliver(r,JSON.stringify({id:r.cursor_no%5,body:messages[lang][r.cursor_no%5]})).catch(()=>0);
     if(status===404||status===410)await pool.query("DELETE FROM gb_reminders WHERE profile_id=$1 AND endpoint=$2",ids);
     else if(status>=200&&status<300){
       await pool.query("UPDATE gb_reminders SET week_of=date_trunc('week',current_date)::date,sent=$3,cursor_no=cursor_no+1 WHERE profile_id=$1 AND endpoint=$2",[...ids,r.used+1]);
       sent++;
     }else failed++;
   }
 }));
 return NextResponse.json({sent,failed});
}
