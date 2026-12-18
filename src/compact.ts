import {FF1} from "@noble/ciphers/ff1.js";

// 31 unambiguous lower-case characters. 36^12 fits into 31^13.
const alphabet="23456789abcdefghjkmnpqrstuvwxyz";
const voucherDigits="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const radix=alphabet.length;
const context=new TextEncoder().encode("efir04/compact/v1");

function convert(input:number[],from:number,to:number,length:number){
  let value=0n;
  for(const digit of input)value=value*BigInt(from)+BigInt(digit);
  const digits=Array<number>(length).fill(0);
  for(let i=length-1;i>=0;i--){
    digits[i]=Number(value%BigInt(to));
    value/=BigInt(to);
  }
  if(value!==0n)throw new Error("Invalid range");
  return digits;
}

// Two transcription checks over a prime-size alphabet, not a signature.
function checks(digits:number[]){
  let sum=0,weighted=0;
  digits.forEach((n,i)=>{sum+=n;weighted+=(i+1)*n});
  return [sum%radix,weighted%radix];
}

async function cipher(seed:Uint8Array<ArrayBuffer>){
  const base=await crypto.subtle.importKey("raw",seed,"HKDF",false,["deriveBits"]);
  const derived=await crypto.subtle.deriveBits(
    {name:"HKDF",hash:"SHA-256",salt:new Uint8Array(32),info:context},base,256
  );
  return FF1(36,new Uint8Array(derived),context);
}

export async function compactCode(code:string,seed:Uint8Array<ArrayBuffer>){
  if(!/^[A-Z0-9]{12}$/.test(code))throw new Error("Invalid code");
  const encrypted=(await cipher(seed)).encrypt([...code].map(n=>voucherDigits.indexOf(n)));
  const digits=convert(encrypted,36,radix,13);
  return [...digits,...checks(digits)].map(n=>alphabet[n]).join("");
}

function parse(text:string){
  const digits=[...text].map(n=>alphabet.indexOf(n));
  const data=digits.slice(0,13);
  if(digits.length!==15||digits.includes(-1)||checks(data).some((n,i)=>n!==digits[13+i]))
    throw new Error("Invalid link");
  return convert(data,radix,36,12);
}

export function validateCompact(text:string){
  parse(text);
  return text;
}

export async function readCompact(text:string,seed:Uint8Array<ArrayBuffer>){
  const plain=(await cipher(seed)).decrypt(parse(text));
  return plain.map(n=>voucherDigits[n]).join("").match(/.{4}/g)!.join("-");
}
