import {compactCode} from "../src/compact";

const address="https://yakov-varnaev.github.io/efir-04/";
const seed=Uint8Array.from("__PRIVATE_SEED__".match(/../g)!,v=>parseInt(v,16));
const form=document.querySelector("form")!;
const input=document.querySelector("input")!;
const link=document.querySelector("textarea")!;
const note=document.querySelector<HTMLElement>("#status")!;
const section=document.querySelector("section")!;
const submit=form.querySelector("button")!;
const copy=document.querySelector<HTMLButtonElement>("#copy")!;
form.onsubmit=async event=>{
  event.preventDefault();
  const code=input.value.replace(/[\s-]/g,"").toUpperCase();
  if(!/^[A-Z0-9]{12}$/.test(code)){
    note.textContent="Нужно 12 латинских букв или цифр.";
    input.focus();return;
  }
  submit.disabled=true;
  try{
    const short=await compactCode(code,seed);
    const grouped=short.match(/.{5}/g)!.join("-");
    link.value=address+"#"+grouped;
    document.querySelector("#suffix")!.textContent="#"+grouped;
    form.reset();
    section.hidden=false;
    form.hidden=true;
    note.textContent="Готово. Сохрани ссылку перед закрытием файла.";
  }catch{
    note.textContent="Сохрани файл и открой его в Chrome, Safari или Firefox.";
  }finally{submit.disabled=false}
};
copy.onclick=async()=>{
  link.select();
  try{await navigator.clipboard.writeText(link.value);note.textContent="Ссылка скопирована."}
  catch{note.textContent="Скопируй выделенную ссылку вручную."}
};
document.querySelector<HTMLButtonElement>("#again")!.onclick=()=>{
  section.hidden=true;
  form.hidden=false;
  link.value="";
  document.querySelector("#suffix")!.textContent="";
  note.textContent="";
  input.focus();
};
