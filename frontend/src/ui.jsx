import axios from "axios";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { QueryClient, useQuery, QueryCache } from "@tanstack/react-query";
import { useState, useEffect, useId, useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.PROD
      ? "https://planpal-backend-latest.onrender.com/api"
      : "/api"),
  timeout: 40000,
});
export const M = "/marketplace/";
export const money = (n) =>
  Number(n).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
  });
export const label = (s) =>
  s.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
export const notify = (message) =>
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
export const report = (e) =>
  notify(
    e.config?.url === "/auth/login" && e.response?.status === 403
      ? "Sign-in failed. Check your username and password, and make sure you’re using the site where your account was created."
      : e.response?.data?.message ||
          {
            403: "Access denied. Check your login details.",
            429: "Too many requests. Try again in a minute.",
            413: "Image is too large.",
          }[e.response?.status] ||
          e.message,
  );
export const cache = new QueryClient({
  queryCache: new QueryCache({ onError: report }),
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
const vault = Capacitor.getPlatform() === "android" ? registerPlugin("SessionVault") : null;
let nativeSession = null;
let expiryTimer;
function storeSession(data) {
  if (vault) {
    nativeSession = data;
    vault.write(data && data.role !== "ADMIN" ? {value: JSON.stringify(data)} : {})
      .catch(() => notify("Could not save sign-in on this phone."));
  } else if (data) sessionStorage.setItem("garden", JSON.stringify(data));
  else sessionStorage.removeItem("garden");
  scheduleExpiry(data);
}
function scheduleExpiry(data) {
  clearTimeout(expiryTimer);
  if (data?.sessionExpiresAt) {
    const remaining = data.sessionExpiresAt - Date.now();
    expiryTimer = setTimeout(() => {
      if (data.sessionExpiresAt <= Date.now()) save(null);
      else scheduleExpiry(data);
    }, Math.max(0, Math.min(remaining, 2147483647)));
  }
}
export const session = () => vault ? nativeSession : JSON.parse(sessionStorage.getItem("garden") || "null");
export async function restoreSession() {
  if (vault) {
    try {
      nativeSession = JSON.parse((await vault.read()).value || "null");
    } catch {
      nativeSession = null;
    }
  }
  const current = session();
  if (current?.sessionExpiresAt <= Date.now()) storeSession(null);
  else scheduleExpiry(current);
}
export function save(data) {
  cache.clear();
  storeSession(data);
  window.dispatchEvent(new Event("session"));
}
api.interceptors.request.use((c) => {
  if (c.url !== "/features" && session())
    c.headers.Authorization = "Bearer " + session().token;
  c.sessionUser = session()?.username;
  return c;
});
let rotating;
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    if (
      !e.config || e.config.url === "/features" ||
      e.response?.status !== 401 ||
      !session() ||
      e.config.retried || e.config.sessionUser !== session().username
    ) throw e;
    const previous = session();
    if (e.config.headers.Authorization !== "Bearer " + previous.token)
      return api({ ...e.config, retried: true });
    try {
      if (rotating?.token !== previous.refreshToken) {
        const request = axios
        .post(api.defaults.baseURL + "/auth/refresh", {
          refreshToken: previous.refreshToken,
        }, {timeout: 40000})
        .then(({ data }) => {
          if (session()?.refreshToken !== previous.refreshToken) throw e;
          storeSession(data);
        })
        .finally(() => {
          if (rotating?.request === request) rotating = null;
        });
        rotating = {token: previous.refreshToken, request};
      }
      await rotating.request;
    } catch (err) {
      if ([401,403,404].includes(err.response?.status) &&
          session()?.refreshToken === previous.refreshToken) save(null);
      throw err;
    }
    return api({ ...e.config, retried: true });
  },
);
export function useData(url, fallback = []) {
  const q = useQuery({
    queryKey: [url],
    enabled: !!url,
    queryFn: async ({ signal }) => {
      const data = (await api.get(url, { signal })).data;
      if (!url.endsWith("?size=500") || data.length < 500) return data;
      for (let page = 1; ; page++) {
        const next = (await api.get(url, { signal, params: { page } })).data;
        data.push(...next);
        if (next.length < 500) return data;
      }
    },
  });
  return q.data ?? fallback;
}
export async function act(url, data = {}, method = "post", done) {
  try {
    let r = await api({ url, method, data });
    cache.invalidateQueries();
    if (done) await done(r.data);
    return true;
  } catch (e) {
    report(e);
    return false;
  }
}
const queryStore = cache.getQueryCache();
const subscribeFailures = callback => queryStore.subscribe(callback);
const failedQuery = () => queryStore.findAll({type:"active",predicate:q=>q.state.status==="error" && q.state.fetchStatus==="idle"})[0];
export function RequestFeedback() {
  const failed = useSyncExternalStore(subscribeFailures,failedQuery);
  if (!failed) return null;
  return <div role="status" className="request-problem">
    Some information couldn’t load. The list may be incomplete.
    <button className="outline" onClick={()=>cache.refetchQueries({queryKey:failed.queryKey,exact:true})}>Retry</button>
  </div>;
}
export function LoadingState({label="Loading"}) {
  return <div className="page-loading" role="status"><span>{label}</span><i/><i/><i/></div>;
}
export function Notice() {
  const [msg, set] = useState("");
  useEffect(() => {
    let timer;
    function show(e) {
      set(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => set(""), 5500);
    }
    window.addEventListener("notice", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("notice", show);
    };
  }, []);
  return (
    msg && (
      <button role="alert" className="notice" onClick={() => set("")}>
        {msg}
      </button>
    )
  );
}
function PasswordField({ field, title, current, error }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = (visible ? "Hide " : "Show ") + title.toLowerCase();
  return (
    <div className="passwordField">
      <label htmlFor={id}>{title}</label>
      <div className="passwordControl">
        <input
          {...field}
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={current ? "current-password" : "new-password"}
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
        />
        <button
          type="button"
          className="bare"
          aria-controls={id}
          aria-label={action}
          title={action}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
      {error && <small id={id + "-error"}>{error}</small>}
    </div>
  );
}
export function Form({ fields, initial = {}, submit = "Save", onSave }) {
  const formId=useId();
  const schema = z.object(
    Object.fromEntries(
      Object.entries(fields).map(([k, t]) => {
        let rule = z.string().trim().min(1, "Required");
        if (t === "email") rule = z.string().email();
        if (t === "password")
          rule = z
            .string()
            .min(10, "Use at least 10 characters")
            .refine(
              (s) => new TextEncoder().encode(s).length <= 72,
              "Use at most 72 bytes",
            );
        if (k === "phoneNumber")
          return [
            k,
            z.string().regex(/^[+0-9 -]{0,24}$/, "Use a valid phone number"),
          ];
        if (k === "username")
          rule = z
            .string()
            .regex(
              /^[a-zA-Z0-9_]{3,50}$/,
              "Use 3–50 letters, numbers or underscores",
            );
        if (t === "login") rule = z.string().min(1);
        return [k, t?.startsWith?.("?") ? z.string().optional() : rule];
      }),
    ),
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      Object.keys(fields).map((k) => [
        k,
        String(initial[k] ?? (Array.isArray(fields[k]) ? fields[k][0] : "")),
      ]),
    ),
  });
  return (
    <form
      noValidate={false}
      onSubmit={handleSubmit(async (data) => {
        const ok = await onSave(data);
        if (
          ok &&
          ["Add note", "Add address", "Schedule reminder", "Publish"].includes(
            submit,
          )
        )
          reset();
      })}
    >
      {Object.entries(fields).map(([k, type]) => {
        let t = typeof type === "string" ? type.replace("?", "") : type;
        if (t === "login" || t === "password") {
          return (
            <PasswordField
              key={k}
              field={register(k)}
              title={
                fields.current
                  ? k === "current"
                    ? "Current password"
                    : "New password"
                  : "Password"
              }
              current={t === "login"}
              error={errors[k]?.message}
            />
          );
        }
        const field = {...register(k), "aria-invalid":!!errors[k], "aria-describedby":errors[k]?formId+k:undefined};
        return (
          <label key={k}>
            {label(k)}
            {Array.isArray(t) ? (
              <select {...field}>
                {t.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : t === "area" ? (
              <textarea {...field} />
            ) : (
              <input
                type={t}
                autoComplete={k === "username" ? "username" : undefined}
                step={k === "price" ? ".01" : 1}
                min={
                  t === "number"
                    ? k === "quantity"
                      ? 0
                      : k === "price"
                        ? 0.01
                        : 1
                    : undefined
                }
                {...field}
              />
            )}
            {errors[k] && <small role="alert" id={formId+k}>{errors[k].message}</small>}
          </label>
        );
      })}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : submit}
      </button>
    </form>
  );
}
export function Upload({ url }) {
  return (
    <label>
      Upload JPEG or PNG
      <input
        type="file"
        accept="image/jpeg,image/png"
        onChange={(e) => {
          let f = e.target.files[0];
          if (f) {
            let data = new FormData();
            data.append("file", f);
            act(url, data, "post", () => notify("Photo saved"));
          }
        }}
      />
    </label>
  );
}
export function Cover({ item }) {
  const [broken, setBroken] = useState(false);
  if (item.imageUrl && !broken)
    return (
      <img
        alt={item.name}
        src={item.imageUrl}
        onError={() => setBroken(true)}
        loading="lazy"
      />
    );
  const demo = item.name.startsWith("Demo");
  if (demo && item.category === "Seeds") {
    let name = item.name.replace(/^Demo · /, "").replace(/ seeds$/, "");
    return (
      <div
        className="packet"
        style={{
          backgroundColor: ["#d8e2d4", "#f0dec3", "#e2ddd0", "#d4dedb"][
            item.id % 4
          ],
        }}
      >
        <div>
          <img alt="" src="/logo.svg" />
          <span>{name}</span>
          <small>SEEDS</small>
        </div>
      </div>
    );
  }
  if (demo)
    return (
      <img
        src={["/7.jpg", "/11.jpg", "/8.jpg", "/0.jpg"][item.id % 4]}
        alt="Illustrative gardening photograph"
      />
    );
  return (
    <div className="blankPhoto">
      <img src="/logo.svg" alt="" />
      No photo yet
    </div>
  );
}
export function Cards({ items, plants = false, care }) {
  return (
    <div className={plants?"cards plant-grid":"cards product-grid"}>
      {items.map((p) => (
        <Link key={p.id} to={(plants ? "/plants/" : "/product/") + p.id}>
          <Cover item={p} />
          <small>{p.category || p.plantType}</small>
          <h3>{p.name}</h3>
          {plants ? <><span className="stage">{p.currentStage?.toLowerCase()}</span>{care?.(p)}</> :
            <div className="price-line"><b>{money(p.price)}</b>
            <span data-empty={!p.quantity}>{p.quantity ? p.quantity+" in stock":"Out of stock"}</span>
            {p.seller && <span>From {p.seller}</span>}</div>}
        </Link>
      ))}
    </div>
  );
}
export function Pager({ items, render, empty }) {
  let [i, set] = useState(0);
  let page = Math.min(i, Math.max(0, Math.ceil(items.length / 8) - 1));
  return (
    <>
      {!items.length ? (
        empty || <p>No records to show.</p>
      ) : (
        render(items.slice(page * 8, page * 8 + 8))
      )}
      {items.length > 8 && (
        <div className="row">
          <button disabled={!page} onClick={() => set(page - 1)}>
            Previous
          </button>
          {page + 1}
          <button
            disabled={(page + 1) * 8 >= items.length}
            onClick={() => set(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
