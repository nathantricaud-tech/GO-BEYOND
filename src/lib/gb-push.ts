import {createECDH,createPrivateKey,hkdfSync,randomBytes,createCipheriv,sign} from "node:crypto";

type Keys={auth:string;p256dh:string};
export type Device={endpoint:string;keys:Keys};
export function validDevice(d:Device){
 try {
   const url=new URL(d.endpoint);
   if(url.protocol!=="https:"||url.port||url.username||url.password||url.hash||d.endpoint.length>2048)return false;
   if(!["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com","push.services.mozilla.com"].includes(url.hostname)
     && !url.hostname.endsWith(".notify.windows.com") && !url.hostname.endsWith(".push.apple.com"))return false;
   const pub=Buffer.from(d.keys.p256dh,"base64url");
   if(pub.length!==65||pub[0]!==4||Buffer.from(d.keys.auth,"base64url").length!==16)return false;
   const probe=createECDH("prime256v1");probe.generateKeys();probe.computeSecret(pub);
   return true;
 }catch{return false}
}

// RFC 8291 and RFC 8188: a fresh P-256 key and salt for each single-record message.
export function seal(keys:Keys,message:string){
 const key=createECDH("prime256v1"),local=key.generateKeys();
 const remote=Buffer.from(keys.p256dh,"base64url"), salt=randomBytes(16);
 const info=Buffer.concat([Buffer.from("WebPush: info\0"),remote,local]);
 const ikm=Buffer.from(hkdfSync("sha256",key.computeSecret(remote),Buffer.from(keys.auth,"base64url"),info,32));
 const derive=(s:string,n:number)=>Buffer.from(hkdfSync("sha256",ikm,salt,"Content-Encoding: "+s+"\0",n));
 const cipher=createCipheriv("aes-128-gcm",derive("aes128gcm",16),derive("nonce",12));
 const record=Buffer.concat([Buffer.from(message),Buffer.from([2])]);
 return Buffer.concat([salt,Buffer.from([0,0,16,0,65]),local,cipher.update(record),cipher.final(),cipher.getAuthTag()]);
}

export async function deliver(device:Device,message:string,immediate=false){
 if(!validDevice(device))return 410;
 const pub=process.env.GB_VAPID_PUBLIC!, raw=Buffer.from(pub,"base64url");
 const key=createPrivateKey({format:"jwk",key:{kty:"EC",crv:"P-256",x:raw.subarray(1,33).toString("base64url"),y:raw.subarray(33).toString("base64url"),d:process.env.GB_VAPID_PRIVATE!}});
 const encode=(x:object)=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const claims={aud:new URL(device.endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:"https://gooo-beyonddd-jet.vercel.app/"};
 const unsigned=encode({typ:"JWT",alg:"ES256"})+"."+encode(claims);
 const token=unsigned+"."+sign("sha256",Buffer.from(unsigned),{key,dsaEncoding:"ieee-p1363"}).toString("base64url");
 const response=await fetch(device.endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
   headers:{Authorization:"vapid t="+token+", k="+pub,TTL:immediate?"600":"10800","Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream",Urgency:immediate?"normal":"low"},
   body:new Uint8Array(seal(device.keys,message))});
 return response.status;
}