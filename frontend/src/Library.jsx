import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, Sun, ArrowUpRight, ChevronLeft, ChevronRight, X, Droplets, Sprout } from "lucide-react";
import { aliases, notes, routine } from "./plantGuides";
import { library, filters, profile } from "./catalog";
import { session } from "./ui";
import photos from "./plantPhotos.json";
import "./library.css";
function gallery(id) {
  return /^\d+$/.test(id) ? [{file:id+".jpg"}, ...photos[id]] : photos[id];
}

function PlantGuide({plant, dismiss}) {
  const [type,id,name,latin,light,care] = plant;
  const [water,feed] = routine(id,type);
  const {pilot,manual} = profile(plant);
  const user=session();
  const add="/plants/new?guide="+id;
  const dialog = useRef(null);
  const [index, show] = useState(0);
  const images = gallery(id);
  const move = step => show(n => (n+step+images.length)%images.length);
  useEffect(() => {
    const el = dialog.current;
    const previous = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => { el.close(); document.body.style.overflow = previous; };
  }, []);
  return <dialog ref={dialog} className="plant-reader" aria-labelledby="guide-name"
    onCancel={dismiss} onClick={e => { if(e.target===dialog.current) dismiss(); }}
    onKeyDown={e => {
      if (e.key==="ArrowLeft") move(-1);
      if (e.key==="ArrowRight") move(1);
    }}>
    <div className="reader-frame">
      <button className="bare guide-close" aria-label="Close plant guide" onClick={dismiss}><X /></button>
      <div className="reader-scroll">
        <div className="guide-gallery">
          <img key={index} src={"/plants/"+images[index].file} alt={name+" · view "+(index+1)} />
          <div className="guide-controls">
            <button className="bare" aria-label="Previous photo" onClick={()=>move(-1)}><ChevronLeft /></button>
            <span aria-live="polite">{index+1} / {images.length}</span>
            <button className="bare" aria-label="Next photo" onClick={()=>move(1)}><ChevronRight /></button>
          </div>
        </div>
        <article>
          <small>{type}</small>
          <h2 id="guide-name">{name}</h2>
          <em>{latin}</em>
          {aliases[id] && <div className="local-names">{aliases[id]}</div>}
          {user?.role!=="ADMIN" && <Link className="btn guide-add" to={user ? add : "/login"}
            state={user ? undefined : {next:add}}>{user ? "Add to My Garden" : "Sign in to add to My Garden"}</Link>}
          <p>{notes[id] || care}</p>
          <h3><Sun /> Growing conditions</h3>
          <p>{light}. {notes[id] ? care : "Use a pot with drainage holes or a well-drained bed. Keep roots out of standing water during the monsoon."}</p>
          <h3><Droplets /> When to water</h3>
          <p>{water}</p>
          <h3><Sprout /> Feeding</h3>
          <p>{feed}</p>
          <h3>Plant Doctor coverage</h3>
          <p>{pilot ? "Included in the experimental local model. Recognition can vary." : "No automatic local identification."}
            {" "}{manual ? "Manual crop check available." : ""}</p>
          <p>{pilot?.length || manual?.length ? "Local health labels · "+(manual || pilot).join(", ").replaceAll("_"," ")
            : "No local health labels for this plant."}</p>
          {user && user.role!=="ADMIN" && <Link className="btn outline" to="/doctor">Open Plant Doctor</Link>}
          <footer>Photography · {images.map((photo,n) => photo.link
            ? <span key={n}><a href={photo.link} target="_blank" rel="noreferrer">Photo {n+1}</a> {photo.credit} </span>
            : <span key={n}>Unsplash · </span>)}
            {images.some(photo=>photo.credit?.includes("CC BY")) &&
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY terms</a>}
          </footer>
        </article>
      </div>
    </div>
  </dialog>;
}
export const categories = [
  "Indoor plants",
  "Fruits",
  "Vegetables",
  "Flowering plants",
  "Succulents",
  "Herbs",
];
export function Explore() {
  const [params, setParams] = useSearchParams();
  const q=params.get("q") || "";
  const active=library.find(([,id])=>id===params.get("guide"));
  function update(key,value) {
    const next=new URLSearchParams(params);
    if (value) next.set(key,value);
    else next.delete(key);
    setParams(next,{replace:true,preventScrollReset:true});
  }
  const group = params.get("type") || "All";
  const visible = library.filter(
    ([type, id, name, latin, season, care]) =>
      (group === "All" || type === group) &&
      Object.keys(filters).every(key=>!params.get(key) || profile([type,id,name])[key].includes(params.get(key))) &&
      [name, latin, season, care, type, aliases[id]]
        .join(" ")
        .normalize().toLowerCase()
        .includes(q.trim().normalize().toLowerCase()),
  );
  return (
    <>
      <small>Plant library</small>
      <h1>Explore plants</h1>
      <p>Find a plant for your space and see how to care for it.</p>
      <label className="findPlant">
        <Search />
        <input
          type="search"
          aria-label="Search plant library"
          placeholder="Search by name or growing conditions"
          value={q}
          onChange={(e) => update("q",e.target.value)}
        />
      </label>
      <div className="row choices">
        {["All", ...categories].map((type) => (
          <button
            key={type}
            aria-pressed={group === type}
            className={type === group ? "" : "outline"}
            onClick={() => update("type",type==="All" ? "" : type)}
          >
            {type}
          </button>
        ))}
      </div>
      <div className="guide-filters">
        {Object.entries(filters).map(([key,[label,...options]])=>
          <label key={key}>{label}
            <select value={params.get(key)||""} onChange={e=>update(key,e.target.value)}>
              <option value="">Any</option>
              {options.map(option=><option key={option}>{option}</option>)}
            </select>
          </label>)}
        <button className="bare" onClick={()=>setParams({},{replace:true})}>Clear filters</button>
      </div>
      <p aria-live="polite">
        {visible.length
          ? visible.length + " " + (visible.length === 1 ? "plant" : "plants")
          : "No matches. Try another category or search term."}
      </p>
      <div className="library">
        {visible.map(plant => {
          const [type,id,name,latin,season]=plant;
          return <button key={id} className="bare guide-tile" aria-haspopup="dialog"
            aria-label={"Open "+name+" care guide"} onClick={()=>update("guide",id)}>
            <span className="guide-cover"><img src={"/plants/"+gallery(id)[0].file} loading="lazy" alt="" /></span>
            <small>{type}</small>
            <strong>{name}<ArrowUpRight aria-hidden="true"/></strong>
            <em>{latin}</em>
            <span className="guide-light"><Sun size={17}/>{season}</span>
          </button>;
        })}
      </div>
      {active && <PlantGuide key={active[1]} plant={active} dismiss={()=>update("guide","")} />}
    </>
  );
}
