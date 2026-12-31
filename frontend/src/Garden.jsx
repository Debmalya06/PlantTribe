import { useState, useEffect, useRef } from "react";
import "./doctor.css";
import { Leaf, History as ClockBack, Stethoscope, Sprout, ClipboardCheck, TriangleAlert, RotateCcw, Camera, ImagePlus, CalendarDays, CalendarClock, CircleAlert, ChevronLeft, ChevronRight } from "lucide-react";
import "./calendar.css";
import { Link, useNavigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import { library, gardenDefaults, findGuide, doctorNames } from "./catalog";
import { act, Form, useData, Upload, LoadingState, Cards, Pager, notify } from "./ui";
const types = ["FLOWERING", "VEGETABLE", "HERB", "FRUIT", "SUCCULENT", "OTHER"],
  stages = ["SEEDLING", "VEGETATIVE", "FLOWERING", "FRUITING", "DORMANT"];
const fields = {
  name: "text",
  plantType: types,
  plantingDate: "date",
  currentStage: stages,
  description: "?area",
  location: "?text",
  wateringFrequency: "?number",
  fertilizerDays: "?number",
  fertilizerSchedule: "?text",
  expectedHarvestDate: "?date",
  careInstructions: "?area",
};
export function NextCare({tasks,plant,now}) {
  const next=tasks.filter(t=>String(t.plantId)===String(plant.id)).sort((a,b)=>a.due.localeCompare(b.due))[0];
  if(!next)return null;
  return <span className="next-care" data-late={next.due<now}>{next.kind} · {next.due<now?"Overdue":next.due===now?"Today":pretty(next.due)}</span>
}
export function Garden() {
  const reminders=useData("/reminders"), account=useData("/me",{}), garden=useData("/plants?size=500",null);
  const [q, search] = useState(
      new URLSearchParams(location.search).get("q") || "",
    ),
    [type, T] = useState(""),
    [stage, S] = useState(""),
    [sort, order] = useState("Newest"),
    [list, L] = useState(false);
  if(!garden)return <LoadingState label="Loading garden…"/>;
  let plants = garden.filter(
    (p) =>
      p.name.toLowerCase().includes(q.toLowerCase()) &&
      (!type || p.plantType === type) &&
      (!stage || p.currentStage === stage),
  );
  if (sort === "Name") plants.sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className="row between">
        <h1>My garden</h1>
        <Link className="btn" to="/plants/new">
          Add plant
        </Link>
      </div>
      <div className="filters">
        <input
          aria-label="Search plants"
          value={q}
          placeholder="Search plants"
          onChange={(e) => search(e.target.value)}
        />
        {[
          [types, T, "All types"],
          [stages, S, "All stages"],
          [["Name"], order, "Newest"],
        ].map(([opts, set, title]) => (
          <select
            aria-label={title}
            value={set===T?type:set===S?stage:sort==="Newest"?"":sort}
            key={title}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">{title}</option>
            {opts.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ))}
        <button onClick={() => L(!list)}>{list ? "Grid" : "List"}</button>
      </div>
      <Pager
        items={plants}
        empty={garden.length?<div className="empty-state"><p>No plants match those filters.</p><button className="outline" onClick={()=>{search("");T("");S("");order("Newest")}}>Clear filters</button></div>:<div className="empty-state"><h2>Start your garden</h2><p>Add your first plant above or find a care guide to get started.</p><Link to="/explore">Explore plants</Link></div>}
        render={(items) =>
          list ? (
            items.map((p) => (
              <Link className="line between" to={"/plants/" + p.id} key={p.id}>
                {p.name} <small>{p.currentStage}</small>
              </Link>
            ))
          ) : (
            <Cards items={items} plants care={p=><NextCare tasks={reminders} plant={p} now={today(account.timezone)}/>}/>
          )
        }
      />
    </>
  );
}
export function History({ id, doctor }) {
  const [all,expand]=useState(false);
  let rows = useData("/activity").filter(
    (x) => (!id || x.plantId == id) && (!doctor || x.kind === "Diagnosis"),
  );
  if(doctor)return <section className="health-history" id="health-history">
    <div><ClockBack/><h2>Recent diagnosis history</h2>{rows.length>2&&<button className="bare" onClick={()=>expand(!all)}>{all?"Show less":"View all"}</button>}</div>
    {!rows.length&&<p>Your saved checks will appear here.</p>}
    {rows.slice(0,all?rows.length:2).map(x=><details key={x.id}>
      <summary>{x.imageUrl?<img src={x.imageUrl} alt=""/>:<Leaf/>}<b>{x.name||"Plant check"}</b><time>{new Date(x.createdAt).toLocaleDateString()}</time></summary>
      {x.details?.startsWith("Model prediction")&&<strong>Earlier prediction without a crop check. It may identify the wrong plant.</strong>}
      <p>{x.details}</p>{x.imageUrl&&<img className="thumb" alt="Diagnosis" src={x.imageUrl}/>}
    </details>)}
  </section>
  return (
    <>
      <h2>Activity timeline</h2>
      {!rows.length && <p>Your records will appear here.</p>}
      {rows.map((x) => (
        <article className="line journal-entry" key={x.id}>
          <small>
            {new Date(x.createdAt).toLocaleString()} · {x.name}
          </small>
          <h3>{x.kind}</h3>
          {x.kind === "Diagnosis" && x.details?.startsWith("Model prediction") ? (
            <details>
              <summary>Earlier prediction without a crop check. It may identify the wrong plant.</summary>
              {x.details}
            </details>
          ) : x.details}
          {x.imageUrl && (
            <img className="thumb" alt={x.kind} src={x.imageUrl} />
          )}
        </article>
      ))}
    </>
  );
}
export function Plant() {
  const [params]=useSearchParams();
  const guide=library.find(([,key])=>key===params.get("guide"));
  const route=useLocation();
  const { id } = useParams(),
    fresh = id === "new",
    url = "/plants/" + id,
    p = useData(fresh ? null : url, null),
    nav = useNavigate(),
    [edit, E] = useState(false);
  if (!fresh && !p) return <p>Opening plant…</p>;
  function record(kind) {
    return act(url + "/care", { kind }, "post", () =>
      notify(kind + " recorded"),
    );
  }
  if (fresh || edit)
    return (
      <>
        <h1>{fresh ? "Add plant" : "Edit plant"}</h1>
        {fresh && guide && <p>From Explore · {guide[2]}. Choose the planting date, stage and location for your plant.</p>}
        <p>Leave intervals and harvest date blank to skip automatic reminders. Entering an interval in days schedules that task when you save.</p>
        <Form
          key={id}
          fields={fields}
          initial={fresh ? {...gardenDefaults(guide), ...route.state?.plantDraft} : p}
          onSave={(data) =>
            act(fresh ? "/plants" : url, data, fresh ? "post" : "put", (r) => {
              E(false);
              nav("/plants/" + r.id, {state:{offerReminder:fresh}});
            })
          }
        />
      </>
    );
  return (
    <>
      <h1>{p.name}</h1>
      {route.state?.offerReminder && <aside className="care-offer">
        <h2>Plan the first check-in</h2>
        <p>Choose a date to check the soil. This optional check is only added when you save the reminder.</p>
        <div className="row">
          <Link className="btn" to={"/calendar?plant="+id}>Review reminder</Link>
          <button className="outline" onClick={()=>nav(url,{replace:true,state:null})}>Not now</button>
        </div>
      </aside>}
      <div className="feature">
        <div>
          {p.imageUrl && <img src={p.imageUrl} alt={p.name} />}
          <Upload url={url + "/image"} />
        </div>
        <div>
          <small>
            {p.plantType} · {p.currentStage}
          </small>
          <p>{p.description}</p>
          {p.careInstructions && <p className="saved-care">{p.careInstructions}</p>}
          {p.fertilizerSchedule && <p>{p.fertilizerSchedule}</p>}
          <p>
            Planted {p.plantingDate} ·{" "}
            {Math.floor((Date.now() - Date.parse(p.plantingDate)) / 86400000)}{" "}
            days old · {p.location}
          </p>
          <p>
            {p.wateringFrequency &&
              "Water every " + p.wateringFrequency + " days. "}
            {p.fertilizerDays &&
              "Fertilise every " + p.fertilizerDays + " days. "}
          </p>
          {p.expectedHarvestDate && <p>Harvest {p.expectedHarvestDate}</p>}
          <div className="row">
            <button onClick={() => record("Water")}>Mark as watered</button>
            <button onClick={() => record("Fertilise")}>
              Record fertiliser
            </button>
            <Link className="btn outline" to={"/doctor?plant=" + id}>
              Diagnose
            </Link>
            <button className="outline" onClick={() => E(true)}>
              Edit plant
            </button>
            <button
              className="outline"
              onClick={() =>
                confirm("Delete this plant and its history?") &&
                act(url, {}, "delete", () => nav("/plants"))
              }
            >
              Delete
            </button>
          </div>
        </div>
      </div>
      <Form
        fields={{ details: "area" }}
        submit="Add note"
        onSave={(data) => act(url + "/care", { ...data, kind: "Note" })}
      />
      <Form
        fields={{ kind: "text", due: "date" }}
        submit="Schedule reminder"
        onSave={(data) =>
          act(url + "/care", data, "post", () => notify("Reminder scheduled"))
        }
      />
      <History id={id} />
    </>
  );
}
export function today(zone) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone || "Asia/Kolkata",
  }).format(new Date());
}
const iso = (date) => date.toISOString().slice(0, 10);
function shift(date, days) {
  return iso(new Date(Date.parse(date) + days * 86400000));
}
function pretty(
  date,
  opts = { weekday: "short", day: "numeric", month: "short" },
) {
  return new Date(date).toLocaleDateString("en-IN", {
    ...opts,
    timeZone: "UTC",
  });
}
function Planner({ all, filtered, filters, setFilters, day, choose, period, change, me, now, children }) {
  const [params, setParams]=useSearchParams();
  const target=params.get("plant");
  const plants = useData("/plants?size=500");
  const [editing, setEdit] = useState(Boolean(target)),
    [kind, K] = useState(target ? "Custom" : "Water"),
    [busy, B] = useState(false);
  const start = day.slice(0, 7) + "-01",
    first = new Date(start),
    offset = (first.getUTCDay() + 6) % 7;
  const move = (n) =>
    iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)));
  const days = new Date(shift(move(1), -1)).getUTCDate();
  const counts = new Map();
  filtered.forEach(t=>counts.set(t.due,(counts.get(t.due)||0)+1));
  const grid=useRef(null), focusDate=useRef(false);
  useEffect(()=>{
    if(focusDate.current) grid.current?.querySelector('[tabindex="0"]')?.focus();
    focusDate.current=false;
  },[day]);
  function navigate(event) {
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
    if(!delta)return;
    event.preventDefault();
    focusDate.current=true;
    choose(shift(day,delta));
    change("Day");
  }
  const summaries=[
    ["Overdue",CircleAlert, t=>t.due<now],
    ["Due today",CalendarDays,t=>t.due===now],
    ["Next 7 days",CalendarClock,t=>t.due>now && t.due<=shift(now,7)]
  ];
  async function add(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      id = f.get("plant"),
      due = f.get("date"),
      task = kind === "Custom" ? f.get("custom").trim() : kind;
    if (!plants.some(p=>String(p.id)===id)) return notify("Choose a plant from your garden");
    if (!task) return notify("Enter a task name");
    const old = all.find(
      (t) => t.plantId == id && t.kind.toLowerCase() === task.toLowerCase(),
    );
    if (
      old &&
      !confirm(
        "Replace the existing " +
          old.kind +
          " reminder for " +
          old.name +
          " on " +
          old.due +
          "?",
      )
    )
      return;
    B(true);
    const ok = await act("/plants/" + id + "/care", {
      kind: old?.kind || task,
      due,
    });
    B(false);
    if (ok) {
      setFilters({plant:"",kind:""});
      if (target) setParams({},{replace:true});
      choose(due);
      change("Day");
      setEdit(false);
      notify("Reminder saved for " + due);
    }
  }
  return (
    <>
      <div className="row between">
        <h1>Care calendar</h1>
        <button onClick={() => {
          if (target && editing) setParams({},{replace:true});
          setEdit(!editing);
        }} aria-expanded={editing}>
          {editing ? "Cancel" : "+ Add reminder"}
        </button>
      </div>
      {editing &&
        (plants.length ? (
          <form className="taskForm" onSubmit={add}>
            <label>
              Plant
              <select name="plant" required defaultValue={target||plants[0].id}>
                {target && !plants.some(p=>String(p.id)===target) && <option value={target} disabled>Choose a plant</option>}
                {plants.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Care task
              <select value={kind} onChange={(e) => K(e.target.value)}>
                {["Water", "Fertilise", "Repot", "Harvest", "Custom"].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </label>
            {kind === "Custom" && (
              <label>
                Task name
                <input name="custom" required maxLength={100} defaultValue={target ? "Check soil moisture" : ""} />
              </label>
            )}
            <label>
              Reminder date
              <input
                name="date"
                key={day}
                type="date"
                required
                defaultValue={target ? shift(now,1) : day}
              />
            </label>
            <button disabled={busy}>Save reminder</button>
          </form>
        ) : (
          <p>
            <Link to="/plants/new">Add a plant</Link> to schedule your first
            care task.
          </p>
        ))}
      <div className="care-filters">
        <label>Filter by plant
          <select value={filters.plant} onChange={e=>setFilters({...filters,plant:e.target.value})}>
            <option value="">All plants</option>
            {plants.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>Filter by task
          <select value={filters.kind} onChange={e=>setFilters({...filters,kind:e.target.value})}>
            <option value="">All tasks</option>
            {[...new Set([...all.map(t=>t.kind),filters.kind].filter(Boolean))].sort().map(k=><option key={k}>{k}</option>)}
          </select>
        </label>
        {(filters.plant || filters.kind) && <button className="bare" onClick={()=>setFilters({plant:"",kind:""})}>Clear filters</button>}
      </div>
      <div className="care-totals">
        {summaries.map(([title,Icon,matches])=>
          <button className="bare" key={title} aria-pressed={period===title || (title==="Due today" && period==="Day" && day===now)}
            onClick={()=>{choose(now);change(title==="Due today"?"Day":title)}}>
            <Icon size={20} aria-hidden="true"/><span>{title}</span>
            <strong>{filtered.filter(matches).length}</strong>
          </button>)}
      </div>
      <div className="care-layout">
      <div>
      <div className="month">
        <div className="row between">
          <button className="bare" aria-label="Previous month" onClick={()=>{choose(move(-1));change("Month")}}>
            <ChevronLeft />
          </button>
          <h3 aria-live="polite">{pretty(day, { month: "long", year: "numeric" })}</h3>
          <button className="bare" aria-label="Next month" onClick={()=>{choose(move(1));change("Month")}}>
            <ChevronRight />
          </button>
        </div>
        <div className="dates" ref={grid} onKeyDown={navigate}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
            <span key={x}>{x}</span>
          ))}
          {Array.from({ length: days }, (_, i) => {
            let d = shift(start, i),
              count = counts.get(d)||0;
            return (
              <button
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                key={d}
                tabIndex={day===d?0:-1}
                data-overdue={count>0 && d<now}
                aria-current={d === now ? "date" : undefined}
                aria-pressed={day === d}
                aria-label={d + ", " + count + " tasks"}
                onClick={() => {
                  choose(d);
                  change("Day");
                }}
              >
                {i + 1}
                {count > 0 && <b>{count}</b>}
              </button>
            );
          })}
        </div>
      </div>
      <p className="calendarNote">
        {me.timezone || "Asia/Kolkata"} ·{" "}
        <Link to="/settings">
          {me.emailAlerts && me.verified ? "Manage email reminders" : "Set up email reminders"}
        </Link>
      </p>
      </div>
      <section className="care-agenda">
      <div className="row between choices">
        <button
          className="outline"
          onClick={() => {
            choose(now);
            change("Day");
          }}
        >
          Today
        </button>
        <div className="row">
          {["Day", "Week", "Month", "Agenda"].map((r) => (
            <button
              className={period === r ? "" : "outline"}
              aria-pressed={period === r}
              key={r}
              onClick={() => change(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      {children}
      </section>
      </div>
    </>
  );
}
export function Tasks({ overview = false, notifications = false }) {
  const all = useData("/reminders"),
    me = useData("/me", {}),
    now = today(me.timezone),
    [selected, choose] = useState(""),
    day = selected || now,
    [period, change] = useState("Day");
  const compact = overview || notifications;
  const [filters,setFilters]=useState({plant:"",kind:""});
  const filtered=all.filter(t=>(!filters.plant || String(t.plantId)===filters.plant) &&
    (!filters.kind || t.kind===filters.kind));
  const from =
    period === "Month"
      ? day.slice(0, 7) + "-01"
      : period === "Week"
        ? shift(day, -((new Date(day).getUTCDay() + 6) % 7))
        : day;
  const end =
    period === "Month"
      ? shift(from, 32).slice(0, 7) + "-01"
      : shift(from, period === "Week" ? 7 : 1);
  const tasks = filtered.filter(t=>{
    if(compact) return t.due<=now;
    if(period==="Overdue")return t.due<now;
    if(period==="Next 7 days")return t.due>now && t.due<=shift(now,7);
    if(period==="Agenda")return true;
    return t.due>=from && t.due<end;
  }).sort((a,b)=>a.due.localeCompare(b.due)||a.name.localeCompare(b.name));
  const list = (
    <>
      <h2 aria-live="polite">
        {overview
          ? "Due today and overdue"
          : notifications
            ? "Notifications"
            : period==="Agenda" ? "All scheduled tasks"
            : ["Overdue","Next 7 days"].includes(period) ? period : "To do · " +
              (period === "Day"
                ? pretty(day)
                : period === "Week"
                  ? pretty(from) + " – " + pretty(shift(end, -1))
                  : pretty(day, { month: "long" }))}
      </h2>
      {!tasks.length && <p>{filters.kind || filters.plant ? "No matching tasks. Try clearing the filters." : "No care tasks due in this period."}</p>}
      {tasks.map((t,i) => {
        const path = "/plants/" + t.plantId + "/care";
        const update = (due) =>
          act(path, { kind: t.kind, due }, "post", () => {
            notify(due ? "Rescheduled for " + due : "Completed · " + t.kind);
            if (due && !compact) {choose(due);change("Day");}
          });
        return (
          <div key={t.id}>
          {!compact && period!=="Day" && tasks[i-1]?.due!==t.due &&
            <h3 className="agenda-day">{pretty(t.due,{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</h3>}
          <article className="line between todo">
            <div className="row">
              <button
                className="outline checkTask"
                aria-label={"Complete " + t.kind + " for " + t.name}
                onClick={() => update(null)}
              >
                ✓
              </button>
              <Link to={"/plants/" + t.plantId}>
                {t.kind} · {t.name}
                <small>
                  {t.due < now ? "Overdue · " : ""}
                  {t.due}
                </small>
              </Link>
            </div>
            <div className="row">
              <button
                className="outline"
                onClick={() => update(shift(t.due > now ? t.due : now, 1))}
              >
                Snooze 1 day
              </button>
              <details>
                <summary>Reschedule</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    update(new FormData(e.currentTarget).get("due"));
                  }}
                >
                  <input
                    type="date"
                    name="due"
                    required
                    aria-label="New date"
                    defaultValue={t.due}
                  />
                  <button>Save date</button>
                </form>
              </details>
            </div>
          </article>
          </div>
        );
      })}
    </>
  );
  return compact ? list : <Planner {...{all,filtered,filters,setFilters,day,choose,period,change,me,now}}>{list}</Planner>;
}
function ConfirmedLinks({chosen, linked}) {
  const guide=findGuide(chosen);
  const draft=guide ? undefined : {plantDraft:{name:chosen.common||chosen.scientific,
    description:chosen.scientific||"",plantType:"OTHER",currentStage:"VEGETATIVE"}};
  return <div className="row">
    <Link className="btn outline" to={guide ? "/explore?guide="+guide[1] :
      "/explore?q="+encodeURIComponent(chosen.common||chosen.scientific)}>{guide ? "View plant guide" : "Search library"}</Link>
    {linked ? <Link className="btn" to={"/plants/"+linked}>Back to my plant</Link> :
      <Link className="btn" state={draft} to={"/plants/new"+(guide ? "?guide="+guide[1] : "")}>Add to My Garden</Link>}
  </div>;
}
function PhotoCare({ result }) {
  const lily = /spathiphyllum|peace lily/i.test(
    [result.chosen.common, result.chosen.scientific].join(" "),
  );
  const [symptom, setSymptom] = useState("");
  const checks = {
    "Yellow or brown leaves": "One older leaf may be aging. Several changing together can point to moisture stress. Check below the surface. If wet, empty any standing water and check drainage. If dry, check the plant’s watering needs before watering.",
    "Spots or dry patches": "Pale, crisp patches facing a window may be scorch. Check exposure to direct sun. If dark spots are spreading, keep leaves dry, improve airflow and inspect nearby plants.",
    "Drooping or wilting": "Dry soil and waterlogged roots can both cause wilting. If the soil stays wet, check for blocked drainage and soft roots before adding water.",
    "Sticky leaves or webbing": "Pests may be present. Separate the plant and inspect new growth and leaf undersides with a magnifier before choosing treatment.",
  };
  return (
    <div className="photo-care">
      <h3>What to do next</h3>
      {result.care ? <p>{result.care}</p> : (
        <p>{lily && "Keep peace lilies in indirect light and let excess water drain. "}
          Trim fully dead leaves with clean scissors. Keep green leaves and pause fertilizer if the plant is stressed.</p>
      )}
      <label>What do you see?
        <select value={symptom} onChange={(e) => setSymptom(e.target.value)}>
          <option value="">Choose a symptom for more guidance</option>
          {Object.keys(checks).map(label => <option key={label}>{label}</option>)}
        </select>
      </label>
      {symptom && <p role="status"><strong>Possible causes and checks · </strong>{checks[symptom]}</p>}
    </div>
  );
}

export function Doctor() {
  const status = useData("/doctor/status", {}),
    plants = useData("/plants?size=500"),
    [cropName, setCropName] = useState(""),
    [leaf, setLeaf] = useState(null),
    [consent, setConsent] = useState(false),
    [photoResult, setPhotoResult] = useState(""),
    [selected, selectCandidate] = useState(null),
    [id, I] = useState(new URLSearchParams(location.search).get("plant") || ""),
    [file, F] = useState(null),
    [src, S] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    if (!file) return;
    let u = URL.createObjectURL(file);
    S(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const url = id ? "/plants/" + id + "/diagnose" : "/diagnose";
  const manual = Boolean(cropName);
  function resetPhotoResult() {
    selectCandidate(null);
    setConsent(false);
    setPhotoResult("");
  }
  const [scanning, scan] = useState(false);
  async function analyse() {
    scan(true);
    B(true);
    resetPhotoResult();
    try {
      const data = new FormData();
      data.append("file", file, "leaf.jpg");
      if (manual) data.append("crop", cropName);
      else {
        data.append("consent", String(consent));
        if (leaf) data.append("leaf", leaf);
      }
      await act(url + (manual ? "-image" : "-plant"), data, "post", (result) =>
        setPhotoResult(Array.isArray(result.candidates)
          ? {...result, candidates: result.candidates.map(doctorNames)}
          : result),
      );
    } finally {
      scan(false);
      B(false);
    }
  }
  async function confirmPlant() {
    if (selected === null || busy) return;
    B(true);
    try {
      const chosen = photoResult.candidates[selected];
      await act(
        url + "-plant/confirm",
        { token: photoResult.token, index: selected },
        "post",
        (result) =>
          setPhotoResult({ ...result, chosen, source: photoResult.source }),
      );
    } finally {
      B(false);
    }
  }
  function crop() {
    let img = document.querySelector("#preview"),
      size = Math.min(img.naturalWidth, img.naturalHeight),
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas
      .getContext("2d")
      .drawImage(
        img,
        (img.naturalWidth - size) / 2,
        (img.naturalHeight - size) / 2,
        size,
        size,
        0,
        0,
        size,
        size,
      );
    canvas.toBlob(F, "image/jpeg", 0.9);
  }

  const [symptoms, setSymptoms] = useState(""),
    [notes, setNotes] = useState("");
  const report = useRef(null);
  const sample =
    !file && !photoResult && !busy && !symptoms.trim() && !notes.trim();
  function clearCheck() {
    resetPhotoResult();
    F(null);
    setLeaf(null);
    setCropName("");
    setSymptoms("");
    setNotes("");
    I("");
    document
      .querySelector(".health-heading")
      ?.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    if (photoResult && window.matchMedia?.("(max-width:900px)")?.matches)
      report.current?.scrollIntoView?.({ block: "start" });
  }, [photoResult]);
  return (
    <div className="health-room">
      <div className="health-heading">
        <small>Plant health tool</small>
        <h1>Plant Doctor</h1>
        <p>
          Upload a clear plant photo or describe the symptoms. Your checks are
          saved in diagnosis history.
        </p>
      </div>
      <div className="doctor-grid">
        <div>
          <div className="doctor-capture">
            <div className="scan-preview" aria-busy={scanning}>
              {file ? (
                <img id="preview" alt="Plant preview" src={src} />
              ) : (
                <img
                  src="/plants/36.jpg"
                  alt="Example of golden pothos foliage"
                />
              )}
              {!file && <span>Sample photo</span>}
              {scanning && (
                <>
                  <i aria-hidden="true" />
                  <span role="status">Checking your photo…</span>
                </>
              )}
            </div>
            <div className="photo-sources">
              {[false, true].map((c) => (
                <label key={String(c)}>
                  {c ? <Camera /> : <ImagePlus />}
                  {c
                    ? file
                      ? "Retake"
                      : "Use camera"
                    : file
                      ? "Replace photo"
                      : "Choose a JPEG or PNG"}
                  <input
                    type="file"
                    accept={c ? "image/*" : "image/png,image/jpeg"}
                    capture={c ? "environment" : undefined}
                    disabled={busy}
                    onChange={(e) => {
                      if (!e.target.files?.[0]) return;
                      resetPhotoResult();
                      F(e.target.files[0]);
                      setLeaf(null);
                      setCropName("");
                      e.target.value = "";
                    }}
                  />
                </label>
              ))}
            </div>
            <label>
              Save with plant
              <select
                value={id}
                disabled={busy}
                onChange={(e) => {
                  resetPhotoResult();
                  I(e.target.value);
                  setCropName("");
                  setLeaf(null);
                }}
              >
                <option value="">No plant selected</option>
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {status.speciesReady === false && (
              <p>
                Automatic local identification is unavailable.
                {status.available && " You can still check a known crop."}
                {status.plantId
                  ? " Optional cloud analysis is available."
                  : " You can describe symptoms below."}
              </p>
            )}

            {file && (
              <>
                <button
                  className="bare remove-picture"
                  disabled={busy}
                  onClick={() => {
                    resetPhotoResult();
                    F(null);
                    setLeaf(null);
                    setCropName("");
                  }}
                >
                  Remove photo
                </button>
                {!manual && (
                  <label>
                    Affected leaf from the same plant (optional)
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      disabled={busy}
                      onChange={(e) => {
                        resetPhotoResult();
                        setLeaf(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                    {leaf && leaf.name}
                  </label>
                )}
                {leaf && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      setLeaf(null);
                      resetPhotoResult();
                    }}
                  >
                    Remove close-up
                  </button>
                )}
                {status.available && (
                  <details>
                    <summary>
                      {manual
                        ? "Known crop · " + cropName
                        : "Already know the crop?"}
                    </summary>
                    <label>
                      Legacy crop check (uses the first photo and stores it when
                      Cloudinary is enabled)
                      <select
                        value={cropName}
                        disabled={busy}
                        onChange={(e) => {
                          resetPhotoResult();
                          setLeaf(null);
                          setCropName(e.target.value);
                        }}
                      >
                        <option value="">Automatic identification</option>
                        {status.crops?.map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                  </details>
                )}
                {!manual && status.experimental && (
                  <p>
                    Experimental local model runs first. Check the plant name
                    before acting on any health suggestion.
                  </p>
                )}
                {!manual && status.plantId && (
                  <label className="cloud-check">
                    <input
                      type="checkbox"
                      checked={consent}
                      disabled={busy}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    If the local check is inconclusive or unavailable, send
                    these photos to Kindwise Plant.id for this analysis only.
                    Uses up to two credits.
                  </label>
                )}
                {!manual && !status.speciesReady && (
                  <p role="status" id="analysis-requirements">
                    {status.plantId
                      ? consent
                        ? "This check will use Plant.id because local identification is unavailable."
                        : "Allow photo sharing above to enable Plant.id for this check."
                      : status.available
                        ? "Only known crops can be checked right now. Choose a crop only if it matches your plant. For jade or other unlisted plants, use Check symptoms. Automatic checks require an approved local model or Plant.id with a key and credit budget."
                        : "Photo checks are unavailable. Try Check symptoms or check the AI service connection."}
                  </p>
                )}
                <div className="row">
                  <button
                    disabled={busy}
                    onClick={() => {
                      resetPhotoResult();
                      crop();
                    }}
                  >
                    Square crop
                  </button>
                  <button
                    aria-describedby={
                      !manual && !status.speciesReady
                        ? "analysis-requirements"
                        : undefined
                    }
                    disabled={
                      busy ||
                      (!manual &&
                        !status.speciesReady &&
                        !(status.plantId && consent))
                    }
                    onClick={analyse}
                  >
                    {busy
                      ? "Analysing…"
                      : manual
                        ? "Check known crop"
                        : "Analyse plant"}
                  </button>
                </div>
              </>
            )}
            <form
              className="symptom-form"
              onSubmit={async (event) => {
                event.preventDefault();
                if (!symptoms.trim() || busy) return;
                B(true);
                resetPhotoResult();
                try {
                  await act(
                    url,
                    {
                      symptoms:
                        symptoms.trim() +
                        (notes.trim() ? "\nNotes · " + notes.trim() : ""),
                    },
                    "post",
                    (result) => setPhotoResult({ ...result, textCheck: true }),
                  );
                } finally {
                  B(false);
                }
              }}
            >
              <label>
                Symptoms
                <textarea
                  required
                  name="symptoms"
                  value={symptoms}
                  disabled={busy}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Small brown spots with yellow edges…"
                />
              </label>
              <label>
                Notes (optional)
                <textarea
                  value={notes}
                  disabled={busy}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="When it started, watering, light or recent changes…"
                />
              </label>
              <button disabled={busy || !symptoms.trim()}>
                Check symptoms
              </button>
              <p>Text check only. Your photo is analysed separately.</p>
            </form>
          </div>
          <History doctor />
        </div>
        <section
          className="doctor-text"
          ref={report}
          aria-label="Diagnosis result"
        >
          <div className="report-title">
            <Leaf />
            <h2>Diagnosis result</h2>
            {sample && <b>Example</b>}
          </div>
          {sample ? (
            <SampleReport />
          ) : busy ? (
            <p role="status">
              {scanning ? "Analysing your plant…" : "Preparing your result…"}
            </p>
          ) : !photoResult ? (
            <p>
              {file
                ? "Ready to check. Use Analyse plant for the photo or Check symptoms for a text assessment."
                : "Choose Check symptoms to review your description."}
            </p>
          ) : null}
          {!busy && (
            <>
              {Array.isArray(photoResult.candidates) &&
              photoResult.candidates.length > 0 &&
              photoResult.token &&
              photoResult.candidates.every(
                (c) => c && typeof c === "object",
              ) ? (
                <fieldset className="plant-options" disabled={busy}>
                  <legend>Which plant is yours?</legend>
                  <p>
                    {photoResult.source === "local"
                      ? "Experimental local model"
                      : "Plant.id"}
                    {" · "}
                    {photoResult.reliable
                      ? "Choose a match to see the health check."
                      : "Uncertain match. Confirm only if you recognise the plant."}
                  </p>
                  {photoResult.limitations && <p>{photoResult.limitations}</p>}
                  {photoResult.cloud === "cached" &&
                    photoResult.candidates[0].score == null && (
                      <p>
                        This older result has no saved scores or alternatives.
                        Use a new photo for a fresh ranking.
                      </p>
                    )}
                  {photoResult.candidates.map((c, i) => (
                    <label key={i} className="plant-option">
                      <input
                        type="radio"
                        name="plant-match"
                        checked={selected === i}
                        onChange={() => selectCandidate(i)}
                      />
                      <span>
                        <strong>{c.common || "Name unavailable"}</strong>
                        {c.local && <span lang="bn">{c.local}</span>}
                        {c.scientific !== c.common && <em>{c.scientific}</em>}
                      </span>
                      <span>
                        {c.score == null
                          ? "Score unavailable"
                          : (c.score * 100).toFixed(1) + "%"}
                      </span>
                    </label>
                  ))}
                  <p>
                    Confidence scores are estimates. A different choice won’t
                    inherit the first plant’s diagnosis.
                  </p>
                  <div className="row">
                    <button
                      disabled={selected === null || busy}
                      onClick={confirmPlant}
                    >
                      Confirm plant
                    </button>
                    <button
                      className="outline"
                      onClick={() => {
                        resetPhotoResult();
                        setPhotoResult({
                          details:
                            "No match saved. Choose a different photo or describe the symptoms.",
                        });
                      }}
                    >
                      None of these
                    </button>
                  </div>
                </fieldset>
              ) : (
                photoResult && (
                  <section className="doctor-result" role="status">
                    {photoResult.chosen && (
                      <div className="plant-id-strip">
                        <img src={src} alt="" />
                        <div>
                          <small>Plant identification</small>
                          <h3>
                            {photoResult.chosen.common ||
                              photoResult.chosen.scientific}
                          </h3>
                          {photoResult.chosen.local && <div lang="bn">{photoResult.chosen.local}</div>}
                          {photoResult.chosen.scientific !== photoResult.chosen.common &&
                            <em>{photoResult.chosen.scientific}</em>}
                        </div>
                      </div>
                    )}
                    <h3>
                      <Stethoscope />{" "}
                      {photoResult.textCheck
                        ? "Symptom assessment"
                        : "Diagnosis summary"}
                    </h3>
                    {photoResult.chosen && (
                      <small>
                        {photoResult.source}
                        {photoResult.chosen.score != null &&
                          " · " +
                            (photoResult.chosen.score * 100).toFixed(1) +
                            "% plant match"}
                      </small>
                    )}
                    <p>
                      {photoResult.summary || photoResult.details ||
                        "No reliable match found. Try a clearer whole-plant photo."}
                    </p>
                    {photoResult.chosen && (
                      <>
                        <PhotoCare result={photoResult} />
                        <ConfirmedLinks chosen={photoResult.chosen} linked={id} />
                      </>
                    )}
                    {photoResult.limitations && (
                      <p>{photoResult.limitations}</p>
                    )}
                    {photoResult.species && (
                      <small>
                        Identification by {photoResult.idSource}
                        {photoResult.condition &&
                          ` · Health check by ${photoResult.healthSource}`}
                      </small>
                    )}
                    {photoResult.cloud === "not_requested" &&
                      status.plantId && (
                        <p>
                          To try Plant.id, allow photo sharing and analyse
                          again.
                        </p>
                      )}
                  </section>
                )
              )}
            </>
          )}
          <aside>
            <strong>
              <TriangleAlert /> Important note
            </strong>
            <p>
              {sample
                ? "This example illustrates a possible care plan. Upload your own photo or enter symptoms for a personal check."
                : "A plant check is an estimate. Verify symptoms and seek expert advice if damage spreads."}
            </p>
          </aside>
          <div className="report-actions">
            <a className="btn" href="#health-history">
              <ClockBack /> View history
            </a>
            <button disabled={busy} className="outline" onClick={clearCheck}>
              <RotateCcw /> Check another plant
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
function SampleReport() {
  return (
    <>
      <div className="plant-id-strip">
        <img src="/plants/36-0.jpg" alt="" />
        <div>
          <small>Plant identification</small>
          <h3>Money plant / Pothos</h3>
          <em>Epipremnum aureum</em>
        </div>
      </div>
      <div className="report-row">
        <Stethoscope />
        <div>
          <h3>Diagnosis summary</h3>
          <p>
            For a pothos with yellowing leaves and brown spots, start by
            checking soil moisture and drainage.
          </p>
        </div>
      </div>
      <div className="report-row">
        <Sprout />
        <div>
          <h3>Possible causes</h3>
          <ul>
            <li>Soil staying wet between waterings</li>
            <li>Strong direct sun on tender leaves</li>
            <li>Persistent moisture on the foliage</li>
          </ul>
        </div>
      </div>
      <div className="report-row">
        <ClipboardCheck />
        <div>
          <h3>Recommended care actions</h3>
          <ul>
            <li>Feel the top layer of soil before watering.</li>
            <li>Empty standing water from the saucer.</li>
            <li>Keep the plant in bright, indirect light.</li>
            <li>Watch new leaves for changes over the next week.</li>
          </ul>
        </div>
      </div>
    </>
  );
}
