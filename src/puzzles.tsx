import {useState,useRef,useEffect} from "react";
import {Chess,type Square} from "chess.js";
import {ChessKing, ChessKnight, ChessPawn, ChessQueen, ChessRook, ChessBishop, Cpu, Layers, Cog, Cable, Plus,Minus,Play, Square as Stop, Delete, RotateCcw, Zap, Activity} from "lucide-react";

type Props={win:(answer:string)=>void; sound:boolean};
const scale="CDEFGAB";
const freqs=[261.63,293.66,329.63,349.23,392,440,493.88];
const names=["До","Ре","Ми","Фа","Соль","Ля","Си"];
const score:[string,number][]=[["F",2],["G",1],["A",2],["B",1],["E",2],["D",1],["C",2],["G",2],["F",1],["E",2]];
const melody=score.filter(([,length])=>length===2).map(([n])=>n).reverse().join("");

export function Music({win,sound}:Props) {
  const [notes,type]=useState("");
  const [playing,play]=useState(-1);
  const [error,warn]=useState("");
  const [visual,show]=useState(false);
  const ctx=useRef<AudioContext|null>(null);
  const timers=useRef<number[]>([]);
  const active=playing>=0;
  function stop(){
    timers.current.forEach(window.clearTimeout);timers.current=[];
    if(ctx.current)void ctx.current.close().catch(()=>{});
    ctx.current=null; play(-1);
  }
  useEffect(()=>()=>{timers.current.forEach(window.clearTimeout);void ctx.current?.close()},[]);
  useEffect(()=>{if(!sound&&active)stop()},[sound]);
  function tone(index:number,start:number,duration:number){
    const ac=ctx.current??=new AudioContext();
    if(ac.state==="suspended")void ac.resume();
    const t=ac.currentTime+start;
    for(const [multiple,level] of [[1,.17],[2,.046],[3,.018]]){
      const osc=ac.createOscillator(),gain=ac.createGain();
      osc.frequency.value=freqs[index]*multiple;
      const amp=gain.gain;
      amp.setValueAtTime(.0001,t);amp.exponentialRampToValueAtTime(level,t+.014);
      amp.exponentialRampToValueAtTime(level*.52,t+duration*.75);
      amp.exponentialRampToValueAtTime(.0001,t+duration+.018);
      osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+duration+.04);
    }
  }
  function listen(){
    if(active){stop();return}
    warn("");let time=0;play(0);
    score.forEach(([letter,length],i)=>{
      if(sound)try{tone(scale.indexOf(letter),time,.29*length)}catch{show(true);warn("Звук недоступен. Читай ноты на экране.")}
      timers.current.push(window.setTimeout(()=>play(i),time*1000));
      time+=length*.29+.115;
    });
    timers.current.push(window.setTimeout(()=>play(-1),1000*time));
  }
  function key(i:number){
    if(active||notes.length>=6)return;
    if(sound)try{tone(i,0,.36)}catch{show(true)}
    type(notes+scale[i]);warn("");
  }
  function submit(){
    if(notes===melody)win(notes);
    else warn("Мотив не совпал. Короткие ноты пропусти, длинные читай с конца.");
  }
  useEffect(()=>{
    const press=(e:KeyboardEvent)=>{
      if(document.querySelector('dialog[open]')||e.metaKey||e.altKey||e.ctrlKey||e.repeat||active)return;
      const i=scale.indexOf(e.key.toUpperCase());
      if(i>=0)key(i);
      if(e.key==="Backspace"){type(notes.slice(0,-1));warn("")}
    };
    window.addEventListener("keydown",press);return()=>window.removeEventListener("keydown",press);
  });
  const chart=visual||!sound;
  return <>
    <div className="display console">
      <div className="screenrow">
        <button type="button" className="listen" onClick={listen}>{active?<Stop size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{active?"Стоп":sound?"Слушать":"Показать"}</button>
        <button type="button" className="scoreToggle" aria-pressed={chart} disabled={!sound} onClick={()=>show(!visual)}><Activity size={17}/>{chart&&sound?"Скрыть ноты":"Ноты"}</button>
      </div>
      <div className="staff" aria-label={chart?score.map(([n,length])=>n+(length===1?" короткая":" длинная")).join(", "):"Мелодия"}>
        {score.map(([n,length],i)=><div className={playing===i?"beat current":"beat"} key={i} style={{flex:length}}>
          <span style={{bottom:(scale.indexOf(n)*13+2)+"%"}}>{chart?n:""}</span>
        </div>)}
      </div>
      <div className="record" aria-label="Введённые ноты" aria-live="polite">
        {Array.from({length:6},(_,i)=><b key={i}>{notes[i]||"·"}</b>)}
      </div>
    </div>
    <div className="piano">{names.map((n,i)=><button key={n} type="button" aria-label={n+" "+scale[i]} disabled={active||notes.length===6} onClick={()=>key(i)}><b>{scale[i]}</b>{n}</button>)}</div>
    <div className="controls actions"><button type="button" aria-label="Стереть ноту" disabled={!notes||active} onClick={()=>{type(notes.slice(0,-1));warn("")}}><Delete/></button>
      <div className="speaker"/><button type="button" className="primary" disabled={active||notes.length!==6} onClick={submit}>Проверить</button></div>
    {error&&<div role="alert">{error}</div>}
  </>
}

const setup="5r1k/6pp/4Q2N/8/8/8/8/6K1 w - - 0 1";
const figures={k:ChessKing,q:ChessQueen,r:ChessRook,n:ChessKnight,b:ChessBishop,p:ChessPawn};
const titles={k:"король",q:"ферзь",r:"ладья",n:"конь",b:"слон",p:"пешка"};
export function Board({win}:Props){
  const [game,update]=useState(()=>new Chess(setup));
  const [first,remember]=useState("");
  const [picked,pick]=useState<Square|null>(null);
  const [info,tell]=useState("Ход белых");
  const [last,mark]=useState<string[]>([]);
  const locked=game.turn()==="b";
  const options=picked?game.moves({square:picked,verbose:true}).map(m=>m.to):[];
  function reset(){
    update(new Chess(setup));remember("");pick(null);tell("Ход белых");mark([]);
  }
  useEffect(()=>{
    if(!locked)return;
    const id=setTimeout(()=>{
      if(game.isCheckmate()){win(first.toUpperCase());return}
      const next=new Chess(game.fen());
      const reply=next.move(next.moves()[0]);update(next);
      tell("Ответ чёрных "+reply.from+"–"+reply.to+". Поставь мат.");
      mark([reply.from,reply.to]);
    },620);
    return ()=>clearTimeout(id);
  },[game]);
  function choose(square:Square){
    if(locked)return;
    if(game.get(square)?.color==="w"){pick(picked===square?null:square);return}
    if(!picked||!options.includes(square)){tell(picked?"Выбери отмеченную клетку.":"Сначала выбери белую фигуру.");return}
    const next=new Chess(game.fen());const played=next.move({from:picked,to:square});
    pick(null);
    if(!first){
      const replies=next.moves();
      const forced=replies.length>0&&replies.every(m=>{
        next.move(m);const mate=next.moves().some(move=>move.endsWith("#"));next.undo();return mate;
      });
      if(!forced){tell("После этого хода чёрные избегут мата. Попробуй ещё.");return}
    }else if(!next.isCheckmate()){tell("Это не мат. Попробуй другой ход.");return}
    remember(first+picked+square);update(next);mark([picked,square]);
    tell(next.isCheckmate()?"Мат!":played.san+" · Ход чёрных");
  }
  return <>
    <div className="display chessDisplay">
      <div className="board">
        {game.board().flat().map((piece,i)=>{
          const square=("abcdefgh"[i%8]+(8-Math.floor(i/8))) as Square;
          const Fig=piece?figures[piece.type]:null;
          return <button type="button" className={[(i+Math.floor(i/8))%2?"dark":"light",picked===square?"selected":"",options.includes(square)?"legal":"",last.includes(square)?"last":""].join(" ")}
            key={square} aria-label={square+(piece?" "+(piece.color==="w"?"белые":"чёрные")+" "+titles[piece.type]:"")} onClick={()=>choose(square)}>
              {i%8===0&&<small>{square[1]}</small>}{i>=56&&<small className="file">{square[0]}</small>}
              {Fig&&<Fig className={piece!.color}/>}
          </button>
        })}
      </div>
      <div className="turn" role="status">{info}</div>
    </div>
    <div className="controls actions"><button type="button" onClick={reset}><RotateCcw size={18}/>Вернуть позицию</button></div>
  </>
}

const rows=[
  {name:"Пластины",rate:13,icon:Layers},
  {name:"Шестерни",rate:5,icon:Cog},
  {name:"Кабель",rate:7,icon:Cable},
  {name:"Платы",rate:8,icon:Cpu}
];

export function Factory({win,target}:Props&{target:number}){
  const [count,set]=useState([1,1,1,1]);
  const [boost,select]=useState(-1);
  const [error,warn]=useState("");
  const total=count.reduce((a,b)=>a+b);
  const capacity=rows.map((r,i)=>r.rate*count[i]*(boost===i?2:1));
  function adjust(i:number,delta:number){
    const updated=count.slice();updated[i]+=delta;set(updated);warn("");
  }
  function run(){
    const needs=[target*7,target*2,target*9,target*3];
    const missing=rows.filter((r,i)=>capacity[i]<needs[i]);
    if(missing.length)warn("Не хватает мощности на линиях «"+missing.map(r=>r.name).join("», «")+"». Проверь расчёт на минуту.");
    else win(count.join("")+"."+boost);
  }
  return <>
    <div className="display plant">
      <div className="screenrow"><span>Станки <b>{total}/15</b></span><span><Zap size={16}/> Разгон ×2</span></div>
      {rows.map(({name,rate,icon:Icon},i)=><div className="line" key={i}>
        <Icon size={23}/><div className="item">{name}<small>{rate} шт./мин</small></div>
        <div className="counter">
          <button type="button" aria-label={"Убрать станок · "+name} disabled={!count[i]} onClick={()=>adjust(i,-1)}><Minus size={17}/></button>
          <b>{count[i]}</b>
          <button type="button" aria-label={"Добавить станок · "+name} disabled={total===15} onClick={()=>adjust(i,1)}><Plus size={17}/></button>
        </div>
        <button className="boost" type="button" aria-label={"Разогнать · "+name} aria-pressed={boost===i} onClick={()=>{select(boost===i?-1:i);warn("")}}><Zap size={18}/></button>
      </div>)}
      <div className="belt"/>
      <div className="recipe">
        <div>1 приёмник <b>2 шестерни + 3 платы</b></div>
        <div>1 шестерня <b>2 пластины</b></div>
        <div>1 плата <b>1 пластина + 3 кабеля</b></div>
      </div>
    </div>
    <div className="controls actions"><button type="button" aria-label="Сбросить фабрику" onClick={()=>{set([1,1,1,1]);select(-1);warn("")}}><RotateCcw size={20}/></button><div className="speaker"/><button type="button" className="primary" onClick={run}>Запустить</button></div>
    {error&&<div role="alert">{error}</div>}
  </>
}
