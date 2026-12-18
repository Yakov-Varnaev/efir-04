import {createRoot} from "react-dom/client";
import {useEffect,useState,useRef, type ReactNode} from "react";
import {BookOpen,Volume2,VolumeX,Lightbulb,LockKeyhole,Gift,Radio,Minus,Plus,X,Copy,RotateCcw,Check,RadioTower} from "lucide-react";
import {alphabet,morse,stations} from "./data";

type Entry={channel:number,answer:string}
type Panel="help"|"journal"|"reset"|"prize"|"success"|"";
const fmt=(n:number)=>(n/10).toFixed(1).replace(".",",");
const saveName=(token:string)=>"efir04:pages:v1:"+(token.slice(0,32)||"demo");
const range=(n:number)=>Array.from({length:n},(_,i)=>i);

function Wave({channel}:{channel:number}){
  return <svg className="wave" aria-hidden="true" viewBox="0 0 222 64" preserveAspectRatio="none">
    {range(111).map(i=>{
      const x=i/110;
      const bell=(p:number,w:number)=>Math.exp(-(((x-p)/w)**2));
      const h=Math.round(1+(5+23*bell(.27,.063)+14*bell(.56,.053)+30*bell(.74,.067)+11*bell(.43,.04))*(.35+.65*Math.abs(Math.sin(i*68.31+channel*.46+i*i*.053)))) ;
      return <rect key={i} x={i*2} y={32-h} width={1.4} height={h*2} />
    })}
  </svg>
}

function Dialog({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[]);
  return <dialog ref={ref} onCancel={close} aria-label={title} onClick={e=>{if(e.target===ref.current)close()}}>
    <section><div className="dialogHead"><h2>{title}</h2><button type="button" aria-label="Закрыть" onClick={close}><X/></button></div>{children}</section>
  </dialog>
}

import {request} from "./radio";

function Game(){
  const [panel,show]=useState<Panel>("");
  const [token,setToken]=useState("");
  const [channel,setChannel]=useState(924);
  const [ready,setReady]=useState(false);
  const [log,setLog]=useState<Entry[]>([]);
  const [decoded,setDecoded]=useState(false);
  const [answer,setAnswer]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [sound,setSound]=useState(false);
  const [hint,setHint]=useState(0);
  const [code,setCode]=useState("");

  const [copy,setCopy]=useState("");

  const audio=useRef<AudioContext|null>(null);
  const step=log.length, done=step===4;
  const station=stations[Math.min(step,3)];
  const hints=decoded?station.hints:station.tune;

  useEffect(()=>{
    const init=()=>{
      const fragment=location.hash;
      const id=fragment.startsWith("#g=")?fragment.slice(3)||"invalid":"";
      setToken(id);setAnswer("");setCode("");setError("");setHint(0);
      show("");
      let saved;
      try{saved=JSON.parse(localStorage.getItem(saveName(id))||"null")}catch{}
      setChannel(saved?.channel??924);setDecoded(!!saved?.decoded);setLog(saved?.log??[]);setReady(true);
    };
    init();window.addEventListener("hashchange",init);
    return ()=>window.removeEventListener("hashchange",init);
  },[]);
  useEffect(()=>{
    if(ready)try{localStorage.setItem(saveName(token),JSON.stringify({channel,decoded,log}))}catch{}
  },[ready,channel,decoded,log,token]);

  function beep(note:number,length=.07,force=false){
    if((!sound&&!force)||!window.AudioContext)return;
    try{
      const ctx=audio.current??=new AudioContext();
      void ctx.resume();
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="triangle";osc.frequency.value=note;
      osc.connect(gain);gain.connect(ctx.destination);
      gain.gain.setValueAtTime(.09,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+length);
      osc.start();osc.stop(ctx.currentTime+length);
    }catch{}
  }
  function change(n:number){
    setChannel(Math.max(880,Math.min(1080,n)));setError("");beep(n/3,.04);
  }
  function close(){

    show("");setCopy("");
  }
  async function submit(){
    if(busy||!ready)return;
    setBusy(true);setError("");
    try{
      const result=await request({action:done?"claim":decoded?"decode":"tune",log,channel,answer,token:done?token:undefined});
      if(done){setCode(result.code)}
      else if(decoded){
        setLog([...log,{channel,answer:result.answer}]);setAnswer("");setDecoded(false);show("success");
      }else setDecoded(true);
      beep(880,.35);setHint(0);
    }catch(e){setError(e instanceof Error&&e.message.match(/[а-я]/i)?e.message:"Нет связи со станцией. Повтори попытку.");beep(135,.3)}
    finally{setBusy(false)}
  }
  async function clipboard(value:string){
    try{await navigator.clipboard.writeText(value);setCopy("Скопировано")}catch{setCopy("Выдели и скопируй вручную")}
  }
  function reset(){
    setChannel(924);setLog([]);setHint(0);setDecoded(false);setCode("");setAnswer("");setError("");close();
  }
  const title=done?"Тайник PSN":decoded?station.name:"Поймай сигнал";
  return <div className="world">
    <header>
      <div className="brand"><img alt="" src="./favicon.svg" width="37" height="37"/>ЭФИР<span>04</span></div>
      <nav><button onClick={()=>show("journal")}><BookOpen size={19}/>Журнал</button>
      <button aria-label={sound?"Выключить звук":"Включить звук"} aria-pressed={sound} onClick={()=>{if(!sound)beep(600,.18,true);setSound(!sound)}}>{sound?<Volume2/>:<VolumeX/>}</button></nav>
    </header>
    <main>
      <div className="progress">{done?"ЭФИР ЗАВЕРШЁН":"СИГНАЛ 0"+(step+1)+" / 04"}</div>
      <h1 className={decoded?"long":""}>{title}</h1>
      <p className="riddle">{done?"Все четыре передачи расшифрованы.":decoded?station.text:station.riddle}</p>
      <form className={"radio"+(decoded||done?" alt":"")} onSubmit={event=>{event.preventDefault();submit()}}>
        {range(4).map(i=><i className={"screw s"+i} key={i}/>)}
        {done?<div className="final">
          <div className="display"><Gift size={38}/><strong>{code||"••••-••••-••••"}</strong></div>
          <p>{token?code?"Сохрани код и не передавай ссылку другим игрокам.":"Ключ собран. Расшифруй подарок на этом устройстве.":"Демоверсия. Тестовый код нельзя активировать."}</p>
          {code?<button type="button" className="primary" onClick={()=>clipboard(code)}><Copy size={19}/>{copy||"Скопировать код"}</button>:<button className="primary" disabled={busy}><LockKeyhole size={19}/>Открыть тайник</button>}
        </div>:decoded?<>
          <div className="display cipher"><span><RadioTower size={18}/> {fmt(channel)} МГц</span><b className={step===0?"dots":""}>{station.message}</b></div>
          <div className="controls"><input autoFocus placeholder="Твой ответ" aria-label="Твой ответ" maxLength={50} autoComplete="off" value={answer} onChange={e=>{setError("");setAnswer(e.target.value)}} required/>
          <button className="primary" disabled={busy}>Проверить</button></div>
        </>:<>
          <div className="display">
            <div className="readout">
              <div className="value"><div className="fm">FM</div><output htmlFor="dial">{(channel/10).toFixed(1)}</output><span>МГц</span></div>
              <Wave channel={channel}/>
            </div>
            <div className="track">
              <div className="scale" aria-hidden="true">{range(101).map(i=><i key={i} className={i%10===0?"major":i%5===0?"minor":""}>{i%10===0&&<span>{88+i/5}</span>}</i>)}</div>
              <div className="needle" style={{left:(channel-880)/2+"%"}}/>
              <input id="dial" disabled={busy} type="range" aria-label="Частота FM" aria-valuetext={fmt(channel)+" МГц"} min="880" max="1080" value={channel} onChange={e=>change(Number(e.target.value))}/>
            </div>
          </div>
          <div className="controls">
            <button type="button" disabled={busy||channel<=880} aria-label="Уменьшить частоту" onClick={()=>change(channel-1)}><Minus/></button>
            <button type="button" disabled={busy||channel>=1080} aria-label="Увеличить частоту" onClick={()=>change(channel+1)}><Plus/></button>
            <div className="speaker" aria-hidden="true"/>
            <button className="primary" disabled={busy}><Radio/>Принять</button>
          </div>
        </>}
      </form>
      {error&&<div role="alert">{error}</div>}
      {!done?<button className="help" onClick={()=>show("help")}><Lightbulb size={19}/>Подсказка</button>:<button className="help" onClick={()=>show("reset")}><RotateCcw size={17}/>Начать заново</button>}
    </main>
    <footer>
      <button className="locked" onClick={()=>show("prize")}><LockKeyhole size={17}/>Код PSN <span>{done?"Открыт": "•••• – •••• – ••••"}</span></button>
    </footer>

    {panel==="journal"&&<Dialog title="Журнал" close={close}>
      <p>Найди четыре частоты и расшифруй передачи. Записи сохраняются в этом браузере.</p>
      <ol>{stations.map((s,i)=><li key={i}><span>0{i+1}</span>{log[i]?<><span>{fmt(log[i].channel)} МГц</span><b>{log[i].answer}</b></>:i===step?(decoded?s.name:"Поиск частоты"):<LockKeyhole size={16}/>}</li>)}</ol>
      <details open={decoded&&step===0}><summary>Азбука Морзе</summary>
        <div className="morse">{[...alphabet].map((l,i)=><div key={l}>{l} <b>{morse[i].replaceAll(".","·").replaceAll("-","–")}</b></div>)}</div></details>
      <details open={decoded&&step===1}><summary>Алфавит без Ё</summary><p className="abc">{[...alphabet].join(" ")}</p></details>
      <button className="quiet" onClick={()=>show("reset")}><RotateCcw size={16}/>Начать заново</button>
    </Dialog>}
    {panel==="reset"&&<Dialog title="Начать заново?" close={close}><p>Все записи этого прохождения исчезнут из журнала. Ссылка на подарок останется действительной.</p><button className="primary" onClick={reset}>Очистить журнал</button></Dialog>}
    {panel==="help"&&<Dialog title="Подсказка" close={close}>
      {!decoded&&<p>Перетащи указатель на шкале. Кнопки «−» и «+» меняют частоту на 0,1 МГц. Когда найдёшь ответ, нажми «Принять».</p>}
      <p>{hints[0]}</p>{hint?<p>{hints[1]}</p>:<button className="quiet" onClick={()=>setHint(1)}><Lightbulb size={18}/>Ещё подсказка</button>}
      <button className="primary" onClick={close}>Вернуться к игре</button>
    </Dialog>}
    {panel==="success"&&<Dialog title="Сигнал принят" close={close}>
      <p>В журнале появилась запись</p><div className="entry"><Check/>{log[step-1].answer}</div>
      <button className="primary" onClick={close}>{done?"К тайнику":"Следующий сигнал"}</button>
    </Dialog>}
    {panel==="prize"&&<Dialog title="Код PSN" close={close}>
      <p>{token?"Расшифруй четыре передачи, чтобы получить подарок. Сохрани персональную ссылку в тайне.":"В демоверсии тебя ждёт тестовый код. Если тебе прислали персональную ссылку, открой игру по ней."}</p>
      <button className="primary" onClick={close}>Продолжить игру</button>
    </Dialog>}
  </div>
}

createRoot(document.getElementById("root")!).render(<Game/>);
