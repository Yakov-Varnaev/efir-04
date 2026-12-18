import {createRoot} from "react-dom/client";
import {useEffect,useState,useRef, type ReactNode} from "react";
import {BookOpen,Volume2,VolumeX,Lightbulb,LockKeyhole,Gift,X,Copy,RotateCcw,Check} from "lucide-react";
import {alphabet,morse} from "./data";

type Panel="rules"|"help"|"journal"|"reset"|"prize"|"success"|"";
const range=(n:number)=>Array.from({length:n},(_,i)=>i);

function Dialog({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog ref={ref} onCancel={close} aria-label={title} onClick={e=>{if(e.target===ref.current)close()}}>
    <section><div className="dialogHead"><h2>{title}</h2><button type="button" aria-label="Закрыть" onClick={close}><X/></button></div>{children}</section>
  </dialog>
}

import {Music,Morse,Lock} from "./puzzles";
import {reveal,expandLink,progressId} from "./radio";

const stages=[
  {title:"Подбери мелодию",task:"Послушай запись и повтори шесть нот на клавишах в том же порядке.",
    hints:["Сравнивай по одной ноте. Сначала найди первую клавишу, затем добавляй по одной. Кнопка «Мой вариант» проиграет даже неполную запись.","Нажми «1×», чтобы замедлить запись. Высота звука останется прежней. Клавиши на экране и в записи звучат одинаково."]},
  {title:"Обратный эфир",task:"Группы Морзе переданы в обратном порядке. Внутри каждой группы читай знаки слева направо.",
    hints:["Каждая группа — одна русская буква. Начни с группы справа. Открой «Азбуку», чтобы свериться с таблицей.","Два тире — М. Следующая группа из точки и тире даёт А. Ищи ориентир для кораблей."]},
  {title:"Шифр радиста",task:"У каждой буквы свой номер от 1 до 6. Восстанови номера по пяти попыткам и сыграй слово из эфира.",
    hints:["«На месте» — сколько цифр стоят под верными буквами. «Не там» — сколько других цифр есть в ключе, но стоят под чужими буквами. Все числа точные. В строках с нулём вычеркни каждый показанный вариант для его столбца.","Сравни первую и последнюю строки. Цифры 4 и 1 либо обе входят в ключ, либо обе лишние. То же верно для 5 и 3 по второй и последней строкам. Четвёртая строка оставляет только одну из этих пар."]}
];
function record(i:number,value:string){
  return i===1?value:value.split("").join(" ");
}
function Quest({token,id}:{token:string;id:string}){
  const slot="efir04:audio:"+id;
  const [log,setLog]=useState<string[]>(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(slot)||"[]");
      const formats=[/^[A-G]{6}$/, /^[А-Я]{4}$/, /^[A-G]{4}$/];
      if(Array.isArray(saved)&&saved.length<=3&&saved.every((s,i)=>typeof s==="string"&&formats[i].test(s)))return saved;
    }catch{}
    return [];
  });
  const [panel,show]=useState<Panel>("");
  const [sound,setAudio]=useState(true);
  const [extra,more]=useState(false);
  const [error,warn]=useState("");

  const [code,reward]=useState("");
  const [copied,copy]=useState("");
  const [busy,wait]=useState(false);
  const step=log.length,done=step===stages.length,stage=stages[step];
  useEffect(()=>{try{localStorage.setItem(slot,JSON.stringify(log))}catch{}},[log,slot]);
  function close(){show("")}
  function win(value:string){
    setLog([...log,value]);warn("");more(false);show("success");
  }
  function reset(){setLog([]);warn("");copy("");reward("");more(false);close()}
  async function submit(){
    if(busy)return;
    if(done){
      wait(true);warn("");
      try{reward(await reveal(token,log))}
      catch(e){warn(e instanceof Error&&/[а-я]/i.test(e.message)?e.message:"Не удалось открыть подарок. Проверь ссылку и записи в журнале.")}
      finally{wait(false)}
    }
  }
  const props={win,sound};
  return <div className={"world quest step"+step}>
    <header>
      <div className="brand"><img alt="" src="./favicon.svg" width="37" height="37"/>ЭФИР<span>04</span></div>
      <nav><button onClick={()=>show("journal")}><BookOpen size={19}/>Журнал</button>
      <button aria-label={sound?"Выключить звук":"Включить звук"} aria-pressed={sound} onClick={()=>setAudio(!sound)}>{sound?<Volume2/>:<VolumeX/>}</button></nav>
    </header>
    <main>
      <div className="progress">{done?"ЭФИР ЗАВЕРШЁН":"СИГНАЛ 0"+(step+1)+" / 03"}</div>
      <h1 className="long">{done?"Тайник PSN":stage.title}</h1>
      <p className="riddle">{done?"Мелодия подобрана, послание прочитано, шифр раскрыт.":stage.task}</p>
      {step===2&&<button type="button" className="rules" onClick={()=>show("rules")}>Как читать таблицу?</button>}
      <form key={step} className={step===1?"radio alt":"radio"} onSubmit={event=>{event.preventDefault();submit()}}>
        {range(4).map(i=><i className={"screw s"+i} key={i}/>)}
        {step===0&&<Music {...props}/>}
        {step===1&&<Morse {...props} reference={()=>show("journal")}/>}
        {step===2&&<Lock {...props} tune={log[0]} word={log[1]}/>}
        {done&&<div className="final">
          <div className="display"><Gift size={38}/><strong>{code||"••••-••••-••••"}</strong></div>
          <p>{token?code?"Сохрани код и не передавай ссылку другим игрокам.":"Все три ключа собраны. Подарок ждёт тебя.":"Демоверсия. Тестовый код нельзя активировать."}</p>
          {code?<button type="button" className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(code);copy("Скопировано")}catch{copy("Скопируй вручную")}}}><Copy size={19}/>{copied||"Скопировать код"}</button>:<button className="primary" disabled={busy}><LockKeyhole size={19}/>Открыть тайник</button>}
        </div>}
      </form>
      {error&&<div role="alert">{error}</div>}
      {done?<button className="help" onClick={()=>show("reset")}><RotateCcw size={17}/>Начать заново</button>:<button className="help" onClick={()=>show("help")}><Lightbulb size={19}/>Подсказка</button>}
    </main>
    <footer><button className="locked" onClick={()=>show("prize")}><LockKeyhole size={17}/>Код PSN <span>{code?"Открыт":"•••• – •••• – ••••"}</span></button></footer>
    {panel==="journal"&&<Dialog title="Журнал" close={close}>
      <p>Записи сохраняются в этом браузере. Мелодия и слово понадобятся для шифра.</p>
      <ol className="journal">{stages.map((s,i)=><li key={i}><span>0{i+1}</span><div>{s.title}{log[i]&&<b>{record(i,log[i])}</b>}</div>{i>step&&<LockKeyhole size={16}/>}</li>)}</ol>
      {step>=1&&<details open={step===1}><summary>Азбука Морзе</summary>
        <div className="morse">{[...alphabet].map((l,i)=><div key={l}>{l} <b>{morse[i].replaceAll(".","·").replaceAll("-","–")}</b></div>)}</div></details>}
      <button className="quiet" onClick={()=>show("reset")}><RotateCcw size={16}/>Начать заново</button>
    </Dialog>}
    {panel==="reset"&&<Dialog title="Начать заново?" close={close}><p>Записи этого прохождения исчезнут. Ссылка на подарок останется действительной.</p><button className="primary" onClick={reset}>Очистить журнал</button></Dialog>}
    {panel==="help"&&stage&&<Dialog title="Подсказка" close={close}>
      <p>{stage.hints[0]}</p>{extra?<p>{stage.hints[1]}</p>:<button className="quiet" onClick={()=>more(true)}><Lightbulb size={18}/>Ещё подсказка</button>}
      <button className="primary" onClick={close}>Вернуться к игре</button>
    </Dialog>}
    {panel==="success"&&<Dialog title={["Мотив пойман","Слово принято","Шифр раскрыт"][step-1]} close={close}>
      <div className="entry"><Check/>{record(step-1,log[step-1])}</div>
      <p>{["Мелодия записана в журнал. Теперь расшифруй позывной станции.","На замке буквы позывного стоят по алфавиту. Тебе нужно сыграть их в порядке слова.","Ты собрал ключ от тайника."][step-1]}</p>
      <button className="primary" onClick={close}>{done?"К тайнику":"Следующий сигнал"}</button>
    </Dialog>}
    {panel==="rules"&&<Dialog title="Как читать таблицу" close={close}>
      <p>Под четырьмя буквами спрятаны разные цифры от 1 до 6. Каждая строка — попытка открыть замок.</p>
      <p>«На месте» показывает число верных цифр под верными буквами. «Не там» — число верных цифр под другими буквами. Остальные цифры в ключ не входят.</p>
      <p>Например, в первой строке три цифры есть в ключе, и все три нужно переставить.</p>
      <p>Когда найдёшь цифры, замени их нотами по строке под таблицей. Сыграй буквы в порядке слова из журнала.</p>
      <button className="primary" onClick={close}>К замку</button>
    </Dialog>}
    {panel==="prize"&&<Dialog title="Код PSN" close={close}>
      <p>{token?"Пройди три испытания и открой тайник. Не передавай ссылку другим игрокам.":"В демоверсии тебя ждёт тестовый код. Если тебе прислали персональную ссылку, открой игру по ней."}</p>
      <button className="primary" onClick={close}>Продолжить игру</button>
    </Dialog>}
  </div>
}
const root=createRoot(document.getElementById("root")!);
let currentRequest=0;
async function render(){
  const serial=++currentRequest;
  // Discard the retired bookmark without dropping a query string.
  if(location.hash==="#classic")history.replaceState(null,"",location.pathname+location.search);
  const fragment=location.hash;
  let token="";
  if(fragment){
    root.render(<div className="world quest"><main><p role="status">Открываю ссылку…</p></main></div>);
    try{
      if(fragment.startsWith("#g=")){
        token=fragment.slice(3);
        if(!/^[0-9a-f]{112}$/.test(token))throw new Error("Invalid gift");
      }else token=await expandLink(fragment.slice(1));
    }catch{
      if(serial===currentRequest)root.render(<div className="world quest"><main>
        <h1 className="long">Проверь ссылку</h1>
        <p className="riddle">Проверь символы после #. В новой ссылке три группы по пять символов, в прежней — по четыре. Дефисы можно пропустить.</p>
      </main></div>);
      return;
    }
  }
  const id=await progressId(token);
  if(serial===currentRequest)root.render(<Quest key={id} id={id} token={token}/>);
}
render();
window.addEventListener("hashchange",render);
