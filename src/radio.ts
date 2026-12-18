import {readCompact,validateCompact} from "./compact";
import {envelope} from "./envelope";

const encode = (value:string) => new TextEncoder().encode(value);
const bytes = (hex:string) => Uint8Array.from(hex.match(/../g)!, s => parseInt(s,16));
const digest = async (value:string) => new Uint8Array(await crypto.subtle.digest("SHA-256", encode(value)));

// Store progress under a fingerprint, never under the complete short link.
export async function progressId(token:string){
  if(token.length!==15)return token.slice(0,32)||"demo";
  const hash=await digest("efir04/slot/"+token);
  return Array.from(hash.slice(0,16),b=>b.toString(16).padStart(2,"0")).join("");
}

// Keep previously issued gifts readable with the three-stage journal.
export async function reveal(token:string,log:string[]) {
  if(!token)return "DEMO-ONLY-0000";
  if(token.length!==15&&!/^[a-f0-9]{112}$/.test(token))throw new Error("Ссылка неполная. Открой исходное сообщение с подарком.");
  const wrapped=bytes("8e3d99c2ef7b92864a5d92bd08927db31a1dee942762aaa125332009b8d63388974cfef4ae0e001eaefd4bfaf31aa63e0d3ceffbce9f8fa7ff6e97c8");
  const key=await crypto.subtle.importKey("raw",await digest("efir04/audio/"+log.join("/")),"AES-GCM",false,["decrypt"]);
  const seed=await crypto.subtle.decrypt({name:"AES-GCM",iv:wrapped.slice(0,12)},key,wrapped.slice(12));
  if(token.length===15)return readCompact(token,new Uint8Array(seed));
  return decrypt(bytes(token),new Uint8Array(seed));
}

async function decrypt(data:Uint8Array<ArrayBuffer>,seed:Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey("raw",seed,"PBKDF2",false,["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    {name:"PBKDF2",salt:data.slice(0,16),iterations:600000,hash:"SHA-256"},
    base,{name:"AES-GCM",length:256},false,["decrypt"]
  );
  try {
    const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(16,28)},key,data.slice(28));
    return new TextDecoder().decode(plain).match(/.{4}/g)!.join("-");
  } catch {
    throw new Error("Не удалось открыть тайник. Проверь ссылку и записи в журнале.");
  }
}

export async function expandLink(fragment:string) {
  const spelling=fragment.toLowerCase().replaceAll("-","");
  if(spelling.length===15)return validateCompact(spelling);
  if(!/^[a-z0-9]{12}$/.test(spelling))throw new Error("Invalid length");
  const data=bytes(envelope);
  const input=await crypto.subtle.importKey("raw",encode(spelling),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey(
    {name:"PBKDF2",hash:"SHA-256",iterations:600000,salt:data.slice(0,16)},
    input,{name:"AES-GCM",length:256},false,["decrypt"]
  );
  const opened=await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(16,28)},key,data.slice(28));
  return Array.from(new Uint8Array(opened),n=>n.toString(16).padStart(2,"0")).join("");
}
