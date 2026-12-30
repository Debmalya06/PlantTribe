import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Droplets, Leaf, Plus, Search, Sprout, Stethoscope, Sun } from "lucide-react";
import { Tasks, History, today, NextCare } from "./Garden";
import { useData, Cover, LoadingState } from "./ui";
import { findGuide } from "./catalog";
import photos from "./plantPhotos.json";
import "./overview.css";

const format = (date, options) => new Date(date).toLocaleDateString("en-IN", {timeZone:"UTC",...options});
const dayLabel = date => format(date,{weekday:"short",day:"numeric",month:"short"});
function Week({now,tasks}) {
  const [selected,set] = useState("");
  const week = Array.from({length:7},(_,i)=>new Date(Date.parse(now)+(i+1)*86400000).toISOString().slice(0,10));
  const upcoming = tasks.filter(t=>t.due>now).sort((a,b)=>a.due.localeCompare(b.due));
  const active = week.includes(selected) ? selected : "";
  const visible = active ? upcoming.filter(t=>t.due===active) : upcoming.slice(0,4);
  return <section className="ov-panel ov-week">
    <div className="ov-row"><h2>Coming up</h2><Link to="/calendar">Calendar <ArrowUpRight/></Link></div>
    <div className="ov-days" aria-label="Next seven days">
      {week.map(date=>{
        const count=upcoming.filter(t=>t.due===date).length;
        return <button key={date} aria-pressed={active===date} aria-label={dayLabel(date)+", "+count+" tasks"}
          onClick={()=>set(date===active?"":date)}>
          {format(date,{weekday:"short"})}<b>{Number(date.slice(-2))}</b><i data-due={count>0}/>
        </button>;
      })}
    </div>
    <div aria-live="polite">
      {active && <button className="bare ov-reset" onClick={()=>set("")}>All upcoming tasks</button>}
      {!visible.length && <p>{active ? "No tasks on "+dayLabel(active)+"." : "Your next reminders will appear here."}</p>}
      {visible.map(t=><Link className="ov-event" to={"/plants/"+t.plantId} key={t.id}>
        {t.kind==="Water"?<Droplets/>:<Sprout/>}<span>{t.kind} · {t.name}</span><time dateTime={t.due}>{dayLabel(t.due)}</time>
      </Link>)}
    </div>
  </section>;
}

export default function GardenOverview({children}) {
  const me=useData("/me",{}), plants=useData("/plants?size=500",null), tasks=useData("/reminders",null);
  const navigate=useNavigate();
  const now=today(me.timezone);
  if(!plants || !tasks) return <LoadingState label="Loading your garden…"/>;
  const due=tasks.filter(t=>t.due<=now);
  const metrics=[
    [Leaf,plants.length,"Plants","/plants"],
    [CalendarDays,new Set(due.map(t=>t.plantId)).size,"Need care","#care"],
    [Droplets,due.filter(t=>t.kind==="Water").length,"To water","#care"],
  ];
  return <div className="garden-overview">
    <section className="ov-hero">
      <div className="ov-date"><Sun/>{format(now,{weekday:"long",day:"numeric",month:"long"})}</div>
      <h1>Welcome{me.firstName ? ", "+me.firstName : ""}</h1>
      <p>{!plants.length ? "Add a plant to start tracking its care." : !due.length ? "You’re all caught up for today." :
      due.length===1 ? "One care task is waiting for you." : due.length+" care tasks are waiting for you."}</p>
      <div className="ov-links">
        <Link className="btn" to="/plants/new"><Plus/>{plants.length?"Add plant":"Add your first plant"}</Link>
        <Link to={plants.length?"/doctor":"/explore"}>{plants.length?<><Stethoscope/>Plant Doctor</>:<><Sprout/>Explore plants</>}</Link>
      </div>
    </section>
    <div className="ov-summary">
      {metrics.map(([Icon,n,label,to])=><Link key={label} to={to} onClick={to==="#care"?e=>{e.preventDefault();document.getElementById("care").scrollIntoView();}:undefined}>
        <Icon/><strong>{n}</strong><span>{label}</span>
      </Link>)}
      <form role="search" onSubmit={e=>{e.preventDefault();navigate("/plants?q="+encodeURIComponent(e.currentTarget.elements.term.value.trim()));}}>
        <input type="search" aria-label="Search your garden" placeholder="Search your garden" name="term"/>
        <button aria-label="Search"><Search/></button>
      </form>
    </div>
    {children}
    <div id="care" className="ov-columns">
      <section className="ov-panel ov-care">
        <Tasks overview/>
        {!due.length && <Link className="ov-more" to={plants.length?"/calendar":"/explore"}>{plants.length?"Plan your next reminder":"Browse plant guides"} <ArrowUpRight/></Link>}
      </section>
      <Week now={now} tasks={tasks}/>
    </div>
    {!!plants.length && <>
      <div className="ov-row"><h2>Recent plants</h2><Link to="/plants">My garden <ArrowUpRight/></Link></div>
      <div className="ov-plants">{plants.slice(0,4).map(p=>{
        const id=findGuide({common:p.name})?.[1];
        const imageUrl=p.imageUrl || (id && "/plants/"+(photos[id]?.[0]?.file || id+".jpg"));
        return <Link key={p.id} to={"/plants/"+p.id}><Cover item={{...p,imageUrl}}/><div>
          <strong>{p.name}</strong><span>{p.currentStage?.toLowerCase()}</span><NextCare tasks={tasks} plant={p} now={now}/>
          {!p.imageUrl && imageUrl && <span>Guide photo</span>}</div><ArrowUpRight/></Link>;
      })}</div>
      <details className="ov-history"><summary>Activity timeline</summary><History/></details>
    </>}
  </div>;
}
