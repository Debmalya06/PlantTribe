import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { act, Form, useData, Upload, Cards, Pager, notify } from "./ui";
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
export function Garden() {
  const [q, search] = useState(
      new URLSearchParams(location.search).get("q") || "",
    ),
    [type, T] = useState(""),
    [stage, S] = useState(""),
    [sort, order] = useState("Newest"),
    [list, L] = useState(false);
  let plants = useData("/plants?size=500").filter(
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
        render={(items) =>
          list ? (
            items.map((p) => (
              <Link className="line between" to={"/plants/" + p.id} key={p.id}>
                {p.name} <small>{p.currentStage}</small>
              </Link>
            ))
          ) : (
            <Cards items={items} plants />
          )
        }
      />
    </>
  );
}
export function History({ id, doctor }) {
  let rows = useData("/activity").filter(
    (x) => (!id || x.plantId == id) && (!doctor || x.kind === "Diagnosis"),
  );
  return (
    <>
      <h2>{doctor ? "Diagnosis history" : "Activity timeline"}</h2>
      {!rows.length && <p>Your records will appear here.</p>}
      {rows.map((x) => (
        <article className="line" key={x.id}>
          <small>
            {new Date(x.createdAt).toLocaleString()} · {x.name}
          </small>
          <h3>{x.kind}</h3>
          {x.details}
          {x.imageUrl && (
            <img className="thumb" alt={x.kind} src={x.imageUrl} />
          )}
        </article>
      ))}
    </>
  );
}
export function Plant() {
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
        <p>Enter watering frequency and fertiliser interval in days.</p>
        <Form
          key={id}
          fields={fields}
          initial={p || {}}
          onSave={(data) =>
            act(fresh ? "/plants" : url, data, fresh ? "post" : "put", (r) => {
              E(false);
              nav("/plants/" + r.id);
            })
          }
        />
      </>
    );
  return (
    <>
      <h1>{p.name}</h1>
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
            {p.fertilizerSchedule} {p.careInstructions}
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
function Planner({ all, day, choose, period, change, me, now }) {
  const plants = useData("/plants?size=500");
  const [editing, setEdit] = useState(false),
    [kind, K] = useState("Water"),
    [busy, B] = useState(false);
  const start = day.slice(0, 7) + "-01",
    first = new Date(start),
    offset = (first.getUTCDay() + 6) % 7;
  const move = (n) =>
    iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + n, 1)));
  const days = new Date(shift(move(1), -1)).getUTCDate();
  async function add(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      id = f.get("plant"),
      due = f.get("date"),
      task = kind === "Custom" ? f.get("custom").trim() : kind;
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
        <button onClick={() => setEdit(!editing)} aria-expanded={editing}>
          {editing ? "Cancel" : "+ Add reminder"}
        </button>
      </div>
      {editing &&
        (plants.length ? (
          <form className="taskForm" onSubmit={add}>
            <label>
              Plant
              <select name="plant" required>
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
                <input name="custom" required maxLength={100} />
              </label>
            )}
            <label>
              Reminder date
              <input
                name="date"
                key={day}
                type="date"
                required
                defaultValue={day}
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
      <p className="calendarNote">
        In-app reminders · {me.timezone} ·{" "}
        <Link to="/settings">
          {me.emailAlerts && me.verified
            ? "Manage email reminders"
            : "Set up email reminders"}
        </Link>
      </p>
      <div className="month">
        <div className="between">
          <button
            className="bare"
            aria-label="Previous month"
            onClick={() => choose(move(-1))}
          >
            ‹
          </button>
          <h3>{pretty(day, { month: "long", year: "numeric" })}</h3>
          <button
            className="bare"
            aria-label="Next month"
            onClick={() => choose(move(1))}
          >
            ›
          </button>
        </div>
        <div className="dates">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
            <span key={x}>{x}</span>
          ))}
          {Array.from({ length: days }, (_, i) => {
            let d = shift(start, i),
              count = all.filter((t) => t.due === d).length;
            return (
              <button
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                key={d}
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
          {["Day", "Week", "Month"].map((r) => (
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
  const tasks = all.filter((t) =>
    compact ? t.due <= now : t.due < end && (t.due >= from || day === now),
  );
  return (
    <>
      {!compact && (
        <Planner {...{ all, day, choose, period, change, me, now }} />
      )}
      <h2>
        {overview
          ? "Due today and overdue"
          : notifications
            ? "Notifications"
            : "To do · " +
              (period === "Day"
                ? pretty(day)
                : period === "Week"
                  ? pretty(from) + " – " + pretty(shift(end, -1))
                  : pretty(day, { month: "long" }))}
      </h2>
      {!tasks.length && <p>No care tasks due in this period.</p>}
      {tasks.map((t) => {
        const path = "/plants/" + t.plantId + "/care";
        const update = (due) =>
          act(path, { kind: t.kind, due }, "post", () => {
            notify(due ? "Rescheduled for " + due : "Completed · " + t.kind);
            if (due && !compact) choose(due);
          });
        return (
          <article className="line between todo" key={t.id}>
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
        );
      })}
    </>
  );
}
export function Doctor() {
  const status = useData("/doctor/status", {}),
    plants = useData("/plants?size=500"),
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
  return (
    <>
      <h1>Plant Doctor</h1>
      <p>
        Predictions are limited to supported crops. A result cannot confirm
        disease or identify an unsupported plant.
      </p>
      <label>
        Save with plant
        <select value={id} onChange={(e) => I(e.target.value)}>
          <option value="">No plant selected</option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="feature">
        <div>
          <h2>Leaf photo</h2>
          {status.available === false && (
            <p>
              Image analysis is unavailable. Describe symptoms to use the care
              rules.
            </p>
          )}
          {[false, true].map((c) => (
            <label key={String(c)}>
              {c ? "Use camera" : "Choose a JPEG or PNG"}
              <input
                type="file"
                accept="image/png,image/jpeg"
                capture={c ? "environment" : undefined}
                onChange={(e) => F(e.target.files[0])}
              />
            </label>
          ))}
          {file && (
            <>
              <img id="preview" alt="Leaf preview" src={src} />
              <div className="row">
                <button onClick={crop}>Square crop</button>
                <button
                  disabled={busy || !status.available}
                  onClick={async () => {
                    B(true);
                    let d = new FormData();
                    d.append("file", file, "leaf.jpg");
                    await act(url + "-image", d);
                    B(false);
                  }}
                >
                  Analyse photo
                </button>
              </div>
            </>
          )}
        </div>
        <div>
          <h2>Describe symptoms</h2>
          <p>
            Include the species, colour changes, spots, wilting, watering habits
            and sunlight. Simple symptom rules suggest possible causes.
          </p>
          <Form
            fields={{ symptoms: "area" }}
            submit="Check symptoms"
            onSave={(data) => act(url, data)}
          />
        </div>
      </div>
      <History doctor />
    </>
  );
}
