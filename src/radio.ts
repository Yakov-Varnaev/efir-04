import { checks } from "./checks";

type Entry = { channel: number; answer: string };
type Command = { action: string; log: Entry[]; token?: string } & Entry;
const encode = (value:string) => new TextEncoder().encode(value);
const bytes = (hex:string) => Uint8Array.from(hex.match(/../g)!, s => parseInt(s,16));
const digest = async (value:string) => new Uint8Array(await crypto.subtle.digest("SHA-256", encode(value)));
const hash = async (value:string) => Array.from(await digest(value), b => b.toString(16).padStart(2,"0")).join("");
const clean = (text:string) => text.toUpperCase().replace(/[\s-]/g,"");

// Only encrypted gift data is carried in the link. Reconstruct the key from the solved journal.
async function openGift(token:string, log:Entry[]) {
  if(!/^[a-f0-9]{112}$/.test(token)) throw new Error("Ссылка неполная. Открой исходное сообщение с подарком.");
  const data = bytes(token);
  const solution = log.map(row => row.channel+":"+clean(row.answer)).join("/");
  const seed = await digest("efir04/v1/"+solution);
  return decrypt(data,seed);
}

// Existing gift links use the first edition's seed. Unlock it with the new journal.
export async function reveal(token:string,log:string[]) {
  if(!token)return "DEMO-ONLY-0000";
  if(!/^[a-f0-9]{112}$/.test(token))throw new Error("Ссылка неполная. Открой исходное сообщение с подарком.");
  const wrapped=bytes("8e3d99c2ef7b92864a5d92bd08927db31a1dee942762aaa125332009b8d63388974cfef4ae0e001eaefd4bfaf31aa63e0d3ceffbce9f8fa7ff6e97c8");
  const key=await crypto.subtle.importKey("raw",await digest("efir04/audio/"+log.join("/")),"AES-GCM",false,["decrypt"]);
  const seed=await crypto.subtle.decrypt({name:"AES-GCM",iv:wrapped.slice(0,12)},key,wrapped.slice(12));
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

export async function request({action,log,token,channel,answer}:Command):Promise<Record<string,string>> {
  if(!crypto.subtle) throw new Error("Открой игру по защищённой ссылке HTTPS.");
  const step = log.length;
  for(const [i,row] of log.entries()){
    if(await hash("decode:"+i+":"+row.channel+":"+clean(row.answer))!==checks[i]?.[1])
      throw new Error("Записи в журнале повреждены. Начни заново.");
  }
  if(action==="claim" && step===4) return {code:token ? await openGift(token,log) : "DEMO-ONLY-0000"};
  if(await hash("tune:"+step+":"+channel)!==checks[step]?.[0])
    throw new Error("На этой частоте только шум. Проверь расчёт и сдвинь шкалу.");
  if(action==="tune") return {};
  const value=clean(answer);
  if(await hash("decode:"+step+":"+channel+":"+value)!==checks[step][1])
    throw new Error("Шифр не совпал. Проверь порядок букв или открой подсказку.");
  return {answer:step===2?value.slice(0,8)+" "+value.slice(8):value};
}

import {envelope} from "./envelope";

export async function expandLink(fragment:string) {
  const spelling=fragment.toLowerCase().replaceAll("-","");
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
