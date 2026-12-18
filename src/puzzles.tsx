import {useState,useRef,useEffect} from "react";
import {Play, Square as Stop, Delete, RotateCcw, Headphones, BookOpen} from "lucide-react";
import {stations,alphabet,morse} from "./data";
import {rows,unlock} from "./logic";

type Props={win:(answer:string)=>void; sound:boolean};
const scale="CDEFGAB";
const freqs=[261.63,293.66,329.63,349.23,392,440,493.88];
const names=["До","Ре","Ми","Фа","Соль","Ля","Си"];
const melody=[2,4,1,5,3,0].map(i=>scale[i]).join("");

// The player sees only their own input. Playback never lights a key or draws pitch.
function usePlayer(sound:boolean){
  const ctx=useRef<AudioContext|null>(null);
  const timer=useRef<number|undefined>(undefined);
  const [playing,mark]=useState("");
  const [issue,report]=useState("");
  function cancel(){
    clearTimeout(timer.current);
    if(ctx.current)void ctx.current.close().catch(()=>{});
    ctx.current=null;
  }
  function stop(){cancel();mark("")}
  useEffect(()=>cancel,[]);
  useEffect(()=>{if(!sound)stop()},[sound]);
  function tone(hz:number,delay:number,duration:number){
    const ac=ctx.current??=new AudioContext();
    if(ac.state==="suspended")void ac.resume().catch(()=>report("Разреши воспроизведение звука в браузере."));
    const t=ac.currentTime+delay+.02;
    for(const [multiple,level] of [[1,.18],[2,.045],[3,.014]]){
      const osc=ac.createOscillator(),gain=ac.createGain();
      osc.frequency.value=hz*multiple;
      const amp=gain.gain;
      amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(level,t+.016);
      amp.exponentialRampToValueAtTime(level*.52,t+duration*.72);
      amp.exponentialRampToValueAtTime(.0001,t+duration+.018);
      osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+duration+.04);
    }
  }
  function play(id:string,sequence:[number,number,number][]){
    if(playing){stop();return}
    if(!sound)return;
    try{
      report("");
      for(const [hz,start,len] of sequence)tone(hz,start,len);
      const [,last,duration]=sequence[sequence.length-1];
      if(id){
        mark(id);
        timer.current=window.setTimeout(()=>mark(""),(last+duration+.1)*1000);
      }
    }catch{stop();report("Не удалось включить звук. Открой игру в браузере с поддержкой Web Audio.")}
  }
  return {play,playing,issue};
}

function useKeys(onNote:(n:string)=>void,erase:()=>void){
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(document.querySelector("dialog[open]")||e.metaKey||e.altKey||e.ctrlKey||e.repeat)return;
      if(/^Key[A-G]$/.test(e.code))onNote(e.code.slice(-1));
      if(e.key==="Backspace"){e.preventDefault();erase()}
    }
    window.addEventListener("keydown",handle);
    return ()=>window.removeEventListener("keydown",handle);
  });
}

export function Music({win,sound}:Props){
  const [notes,type]=useState("");
  const [slow,tempo]=useState(false);
  const [error,warn]=useState("");
  const {play,playing,issue}=usePlayer(sound);
  const busy=!!playing;
  function listen(id:string,keys:string){
    const beat=slow?.84:.49;
    play(id,[...keys].map((n,i)=>[freqs[scale.indexOf(n)],i*beat,.78*beat]));
  }
  function key(n:string){
    if(busy||notes.length>=6||!sound)return;
    play("",[[freqs[scale.indexOf(n)],0,.36]]);
    type(notes+n);warn("");
  }
  function edit(all=false){
    if(!busy){type(all?"":notes.slice(0,-1));warn("")}
  }
  useKeys(key,()=>edit());
  return <>
    <div className="display console">
      <div className="screenrow">
        <button type="button" className="listen" disabled={!sound||playing==="own"} onClick={()=>listen("tape",melody)}>
          {playing==="tape"?<Stop size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}
          {playing==="tape"?"Стоп":"Слушать"}
        </button>
        <button type="button" className="speed" disabled={busy} onClick={()=>tempo(!slow)} aria-label="Замедлить воспроизведение" aria-pressed={slow}>{slow?"0,6×":"1×"}</button>
        <button type="button" className="compare" disabled={!notes||!sound||playing==="tape"} onClick={()=>listen("own",notes)}>
          <Headphones size={16}/>{playing==="own"?"Стоп":"Мой вариант"}
        </button>
      </div>
      <div className={"tape"+(busy?" running":"")} aria-hidden="true">
        <i/><div className="tapeWindow"/><i/>
      </div>
      <div className="record" aria-label="Введённые ноты" aria-live="polite">
        {Array.from({length:6},(_,i)=><b key={i}>{notes[i]||"·"}</b>)}
      </div>
    </div>
    <div className="piano">{names.map((n,i)=><button key={n} type="button" aria-label={n+" "+scale[i]} disabled={!sound||busy||notes.length===6} onClick={()=>key(scale[i])}><b>{scale[i]}</b>{n}</button>)}</div>
    <div className="controls actions">
      <button type="button" aria-label="Стереть ноту" disabled={!notes||busy} onClick={()=>edit()}><Delete/></button>
      <button type="button" aria-label="Очистить мелодию" disabled={!notes||busy} onClick={()=>edit(true)}><RotateCcw size={19}/></button>
      <div className="speaker"/><button type="button" className="primary" disabled={!sound||busy||notes.length!==6} onClick={()=>notes===melody?win(notes):warn("Мелодии отличаются. Сравни свою запись с оригиналом на медленной скорости.")}>Проверить</button>
    </div>
    {!sound?<div role="status" className="notice">Включи звук вверху страницы, чтобы услышать мелодию.</div>:(issue||error)&&<div role="alert">{issue||error}</div>}
  </>
}

export function Morse({win,sound,reference}:Props&{reference:()=>void}){
  const [value,enter]=useState("");
  const [error,warn]=useState("");
  const {play,playing,issue}=usePlayer(sound);
  const message=stations[0].message;
  function listen(){
    let time=0;
    const pulses:[number,number,number][]=[];
    for(const group of message.split(" / ")){
      for(const sign of group){
        const duration=sign==="·"?.115:.345;
        pulses.push([650,time,duration]);time+=duration+.115;
      }
      time+=.3;
    }
    play("morse",pulses);
  }
  function submit(){
    const word=value.trim().toUpperCase();
    const coded=[...word].reverse().map(c=>morse[alphabet.indexOf(c)]).join(" / ");
    if(coded===message.replaceAll("·",".").replaceAll("–","-"))win(word);
    else warn("Слово не совпало. Проверь направление чтения групп.");
  }
  return <>
    <div className="display cipher">
      <b className="dots">{message}</b>
      <div className="telegraph">
        <button type="button" disabled={!sound} onClick={listen}>{playing?<Stop size={16}/>:<Play size={16}/>}{playing?"Стоп":"Слушать"}</button>
        <button type="button" onClick={reference}><BookOpen size={17}/>Азбука</button>
      </div>
    </div>
    <div className="controls">
      <input aria-label="Слово" placeholder="Слово на русском" autoComplete="off" maxLength={16} value={value} onChange={e=>{enter(e.target.value);warn("")}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();submit()}}}/>
      <button type="button" className="primary" disabled={!value.trim()} onClick={submit}>Проверить</button>
    </div>
    {(issue||error)&&<div role="alert">{issue||error}</div>}
  </>
}

export function Lock({win,sound,word,tune}:Props&{word:string;tune:string}){
  const [notes,type]=useState("");
  const [error,warn]=useState("");
  const {play}=usePlayer(sound);
  function key(n:string){
    if(!tune.includes(n)||notes.includes(n)||notes.length===4)return;
    if(sound)play("",[[freqs[scale.indexOf(n)],0,.3]]);
    type(notes+n);warn("");
  }
  function erase(){type(notes.slice(0,-1));warn("")}
  useKeys(key,erase);
  return <>
    <div className="display matrix">
      <table>
        <thead><tr>{[...word].sort().map(l=><th key={l}>{l}</th>)}<th>На месте</th><th>Не там</th></tr></thead>
        <tbody>{rows.map(([guess,a,b])=><tr key={guess}>{[...guess].map(n=><td key={n}>{n}</td>)}<td>{a}</td><td>{b}</td></tr>)}</tbody>
      </table>
      <div className="keyMap">{[...tune].map((n,i)=><span key={n}>{i+1} = <b>{n}</b></span>)}</div>
    </div>
    <div className="solution">{[...word].map((letter,i)=><span key={letter}>{letter}<b>{notes[i]||"·"}</b></span>)}</div>
    <div className="pads">{[...scale].filter(n=>tune.includes(n)).map(n=><button key={n} type="button" disabled={notes.includes(n)||notes.length===4} onClick={()=>key(n)}>{n}</button>)}</div>
    <div className="controls actions">
      <button type="button" aria-label="Стереть ноту" disabled={!notes} onClick={erase}><Delete/></button>
      <div className="speaker"/>
      <button type="button" className="primary" disabled={notes.length!==4} onClick={()=>unlock(notes,tune,word)?win(notes):warn("Ключ не подошёл. Сверь подсказки и порядок букв в слове.")}>Проверить</button>
    </div>
    {error&&<div role="alert">{error}</div>}
  </>
}
