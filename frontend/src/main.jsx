import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { QueryClientProvider, useIsFetching } from "@tanstack/react-query";
import {
  Moon,
  Sun,
  UserCircle,
  Menu,
  Bell,
  ShoppingBag,
  PanelLeft,
  ArrowRight,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/dm-sans";
import "./style.css";
import {
  cache,
  session,
  save,
  Notice,
  notify,
  useData,
  act,
  Form,
  Upload,
  Cards,
  money,
} from "./ui";
import { Explore } from "./Library";
import Home, { About, DoctorIntro, Guides } from "./Home";
import { Garden, Doctor, Plant, History, Tasks, today } from "./Garden";
import {
  Market,
  Product,
  Cart,
  Orders,
  Sales,
  Inventory,
  Addresses,
} from "./Shop";
const logo = (
  <Link to="/" className="logo">
    <img src="/logo.svg" alt="" />
    PlantTribe
  </Link>
);
import { Apply, Reviews } from "./Applications";
function Auth({ mode }) {
  const nav = useNavigate();
  const locationRoute = useLocation();
  const [role, setRole] = useState("GARDENER");
  const adminEntry =
    mode === "admin" || (mode === "register" && role === "ADMIN");
  const action = adminEntry ? "login" : mode;
  const teamPreview =
    import.meta.env.DEV &&
    import.meta.env.LOCAL_TEAM_PREVIEW &&
    ["localhost", "127.0.0.1"].includes(location.hostname);
  const adminLogin = teamPreview ? (
    <a href="http://localhost:5178/admin/login">Open private admin sign-in</a>
  ) : (
    <Link to="/admin/login">Admin sign in</Link>
  );
  const [title, fields] = {
    login: ["Sign in", { username: "text", password: "login" }],
    register: [
      "Get started",
      {
        firstName: "text",
        lastName: "text",
        username: "text",
        email: "email",
        phoneNumber: "?tel",
        password: "password",
      },
    ],
    forgot: ["Request reset link", { email: "email" }],
    reset: ["Reset password", { password: "password" }],
    verify: ["Verify email", {}],
  }[action];
  return (
    <div className="auth">
      <img src="/11.jpg" alt="Seedlings in pots" />
      <div>
        <h1>{adminEntry ? "Admin sign in" : title}</h1>
        {mode === "register" && (
          <>
            <label>
              Account role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="GARDENER">Gardener</option>
                <option value="FARMER">Farmer</option>
                <option value="ADMIN">Admin · apply or sign in</option>
              </select>
            </label>
            <p>
              {
                {
                  GARDENER:
                    "Track your plants, set reminders and shop from growers.",
                  FARMER: "Manage crops, inventory, orders and sales.",
                  ADMIN:
                    "Already approved? Sign in below. To apply, use a gardener or farmer account.",
                }[role]
              }
            </p>
          </>
        )}
        {adminEntry && teamPreview && (
          <p>This team preview uses separate accounts. {adminLogin}</p>
        )}
        {adminEntry && !teamPreview && (
          <p>
            <Link to="/login" state={{ next: "/apply-admin" }}>
              Sign in to apply for admin access
            </Link>{" "}
            ·{" "}
            <Link
              to="/register"
              state={{ next: "/apply-admin" }}
              onClick={() => setRole("GARDENER")}
            >
              Create a member account
            </Link>
          </p>
        )}
        {!(adminEntry && teamPreview) && (
          <Form
            key={action}
            fields={fields}
            submit={title}
            onSave={(data) =>
              act(
                "/auth/" + action,
                {
                  ...data,
                  ...(action === "register" ? { role } : {}),
                  token: location.hash.slice(1),
                },
                "post",
                (r) => {
                  if (r?.token) {
                    save(r);
                    nav(
                      (locationRoute.state?.next === "/apply-admin" ||
                        adminEntry) &&
                        r.role !== "ADMIN"
                        ? "/apply-admin"
                        : locationRoute.state?.next === "/doctor" &&
                            r.role !== "ADMIN"
                          ? "/doctor"
                          : r.role === "FARMER"
                            ? "/farmer-dashboard"
                            : r.role === "ADMIN"
                              ? "/admin"
                              : "/gardener-dashboard",
                    );
                  } else {
                    notify(
                      mode === "forgot"
                        ? "If registered, check your inbox."
                        : title + " completed",
                    );
                    nav("/login");
                  }
                },
              )
            }
          />
        )}
        {mode === "login" ? (
          <div className="row">
            <Link to="/forgot">Forgot password?</Link>
            <Link to="/register" state={locationRoute.state}>
              Create account
            </Link>
            {adminLogin}
          </div>
        ) : (
          <Link to="/login">{adminEntry ? "Member sign in" : "Sign in"}</Link>
        )}
      </div>
    </div>
  );
}
function Settings() {
  let p = useData("/me", null);
  if (!p) return null;
  return (
    <>
      <h1>Settings</h1>
      <p>{p.email}</p>
      {!p.verified && (
        <button
          onClick={() =>
            act("/auth/request-verification", {}, "post", () =>
              notify("Check your inbox"),
            )
          }
        >
          Send verification link
        </button>
      )}
      {p.imageUrl && <img className="thumb" src={p.imageUrl} alt="Profile" />}
      <Upload url="/me/image" />
      <Form
        initial={p}
        fields={{
          firstName: "text",
          lastName: "text",
          phoneNumber: "?tel",
          bio: "?area",
          timezone: "text",
          emailAlerts: ["false", "true"],
        }}
        onSave={(data) => act("/me", data, "put", () => notify("Saved"))}
      />
      <h3>Change password</h3>
      <Form
        fields={{ current: "login", password: "password" }}
        onSave={(data) => act("/auth/password", data, "post", () => save(null))}
      />
      <Addresses />
    </>
  );
}
function ManageUsers({ users, currentUserId }) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const matching = users.filter((u) =>
    u.username.toLowerCase().includes(query.trim().toLowerCase()),
  );
  async function change(user) {
    const role = user.previousRole;
    const message =
      "Remove admin access for " +
      user.username +
      " and restore their " +
      role.toLowerCase() +
      " workspace?";
    if (!window.confirm(message + " They will be signed out on all devices."))
      return;
    setBusy(true);
    try {
      await act("/admin/users/" + user.id + "/role", { role }, "put", () =>
        notify(
          user.username +
            " restored to " +
            role.toLowerCase() +
            ". They must sign in again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Manage users</summary>
      <label>
        Find an account
        <input
          type="search"
          placeholder="Search by username"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!matching.length && <p>No matching accounts.</p>}
      {matching.map((u) => {
        const isAdmin = u.role === "ADMIN";
        const self = u.id === currentUserId;
        return (
          <div className="line between" key={u.id}>
            <div>
              <strong>{u.username}</strong>
              {self && " (you)"}
              <small>
                {u.role}
                {!u.active
                  ? " · Suspended"
                  : isAdmin && !u.previousRole
                    ? " · Protected"
                    : ""}
              </small>
            </div>
            <div className="row">
              {!self && u.active && isAdmin && u.previousRole && (
                <button disabled={busy} onClick={() => change(u)}>
                  Demote to {u.previousRole.toLowerCase()}
                </button>
              )}
              {!isAdmin && (
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => act("/admin/users/" + u.id)}
                >
                  {u.active ? "Suspend" : "Reactivate"}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </details>
  );
}
function Admin({ section }) {
  let a = useData("/admin", null),
    cats = useData("/categories"),
    guides = useData("/guides");
  if (!a) return <p>Loading administration…</p>;
  return (
    <>
      <small>PlantTribe · Admin panel</small>
      <h1>
        {section === "applications"
          ? "Admin applications"
          : section === "audit"
            ? "Audit log"
            : "Administration"}
      </h1>
      {section === "applications" ? (
        <Reviews />
      ) : section === "audit" ? null : (
        <>
          <p>
            {a.users.length} users · {a.products.length} listings ·{" "}
            {a.orders.length} orders
          </p>
          <p>
            <Link className="btn" to="/admin/applications">
              Review admin applications <ArrowRight />
            </Link>
          </p>
          <ManageUsers users={a.users} currentUserId={a.currentUserId} />
          <details>
            <summary>Manage products</summary>
            {a.products.map((p) => (
              <div key={p.id} className="line between">
                {p.name} · {p.status}
                <button onClick={() => act("/admin/products/" + p.id)}>
                  {p.status === "BLOCKED" ? "Unblock" : "Block"}
                </button>
              </div>
            ))}
          </details>
          <details>
            <summary>Orders and payments</summary>
            {a.orders.map((o) => (
              <p key={o.id}>
                #{o.id} {money(o.total)} {o.status} {o.paymentStatus}{" "}
                {o.paymentId}
              </p>
            ))}
          </details>
          <details>
            <summary>Categories and guides</summary>
            {[
              [cats, "categories", { name: "text" }],
              [guides, "guides", { title: "text", details: "area" }],
            ].map(([list, k, fields]) => (
              <div key={k}>
                <Form
                  fields={fields}
                  submit="Publish"
                  onSave={(r) => act("/admin/" + k, r)}
                />
                {list.map((x) => (
                  <div key={x.name || x.id} className="line between">
                    {x.name || x.title}
                    <button
                      onClick={() =>
                        confirm("Remove this entry?") &&
                        act(
                          "/admin/" +
                            k +
                            "/" +
                            encodeURIComponent(x.name || x.id),
                          {},
                          "delete",
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </details>
          <details>
            <summary>Edit guides</summary>
            {guides.map((g) => (
              <Form
                key={g.id}
                initial={g}
                fields={{ title: "text", details: "area" }}
                onSave={(r) =>
                  act("/admin/guides/" + g.id, r, "put", () =>
                    notify("Guide updated"),
                  )
                }
              />
            ))}
          </details>
          <h3>Open reports</h3>
          {a.reports.map((r) => (
            <div className="line between" key={r.id}>
              Listing #{r.productId} · {r.reason}
              <button onClick={() => act("/admin/reports/" + r.id)}>
                Resolve
              </button>
            </div>
          ))}
        </>
      )}
      {section === "overview" && <h3>Audit log</h3>}
      {section !== "applications" && (
        <>
          {a.logs.map((l) => (
            <p key={l.id}>
              {new Date(l.createdAt).toLocaleString()} ·{" "}
              {a.users.find((u) => u.id === l.userId)?.username ||
                "Account #" + l.userId}{" "}
              · {l.details}
            </p>
          ))}
        </>
      )}
    </>
  );
}
function Overview() {
  let p = useData("/me", {}),
    plants = useData("/plants?size=500"),
    tasks = useData("/reminders"),
    due = tasks.filter((t) => t.due <= today(p.timezone));
  return (
    <>
      <h1>Welcome, {p.firstName}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          location.assign(
            "/plants?q=" +
              encodeURIComponent(e.currentTarget.elements.term.value),
          );
        }}
      >
        <input
          aria-label="Search your garden"
          placeholder="Search your garden"
          name="term"
        />
        <button>Search</button>
      </form>
      {session().role === "FARMER" && <Sales summary />}
      <p>
        {plants.length} plants · {new Set(due.map((t) => t.plantId)).size} need
        attention · {due.filter((t) => t.kind === "Water").length} to water
      </p>
      <Tasks overview />
      {!plants.length ? (
        <Link to="/plants/new" className="btn">
          Add your first plant <ArrowRight />
        </Link>
      ) : (
        <>
          <h2>Recent plants</h2>
          <Cards plants items={plants.slice(0, 4)} />
          <h2>Coming up</h2>
          {tasks
            .filter((t) => t.due > today(p.timezone))
            .slice(0, 6)
            .map((t) => (
              <p key={t.id}>
                {t.due} · {t.kind} · {t.name}
              </p>
            ))}
          <History />
        </>
      )}
    </>
  );
}
function ThemeButton() {
  const [dark, set] = useState(
    () => localStorage.getItem("planttribe-mode") === "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("planttribe-mode", dark ? "dark" : "light");
  }, [dark]);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="bare mode"
      onClick={() => set(!dark)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
function App() {
  const [user, U] = useState(session),
    [open, O] = useState(false),
    [side, S] = useState(true),
    loc = useLocation(),
    nav = useNavigate(),
    loading = useIsFetching();
  useEffect(() => {
    function update() {
      U(session());
    }
    window.addEventListener("session", update);
    return () => window.removeEventListener("session", update);
  }, []);
  useEffect(() => {
    O(false);
    if (loc.hash === "#about")
      document.getElementById("about")?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [loc]);
  const buyer = user?.role === "GARDENER",
    seller = user?.role === "FARMER",
    admin = user?.role === "ADMIN";
  const links = {
    "/": "Home",
    "/explore": "Explore Plants",
    "/market": "Marketplace",
    "/doctor": "Plant Doctor",
    "/guides": "Gardening Guides",
    "/about": "About",
  };
  const workspace = admin
    ? {
        "/admin": "Administration",
        "/admin/applications": "Applications",
        "/admin/audit": "Audit log",
        "/settings": "Settings",
        "/": "Visit site",
      }
    : {
        "/overview": "Overview",
        "/about": "About",
        "/explore": "Explore plants",
        ...(!admin && {
          "/plants": "My garden",
          "/calendar": "Care calendar",
          "/doctor": "Plant Doctor",
          "/market": "Marketplace",
        }),
        ...(buyer && {
          "/wishlist": "Wishlist",
          "/cart": "Cart",
          "/orders": "My orders",
        }),
        ...(seller && {
          "/inventory": "My products",
          "/sales": "Orders & sales",
        }),
        "/guides": "Gardening guides",
        "/notifications": "Notifications",
        "/apply-admin": "Apply for admin",
        "/settings": "Settings",
      };
  const pages = {
    "/": <Home />,
    "/about": <About />,
    ...((!user || admin) && { "/doctor": <DoctorIntro /> }),
    "/market": <Market />,
    "/product/:id": <Product key={loc.pathname} />,
    "/guides": <Guides />,
    "/explore": <Explore />,
  };
  const privatePages = {
    "/overview": admin ? <Navigate to="/admin" replace /> : <Overview />,
    "/apply-admin": admin ? <Navigate to="/admin" replace /> : <Apply />,
    "/settings": <Settings />,
    "/notifications": <Tasks notifications />,
    ...(!admin && {
      "/plants": <Garden />,
      "/plants/:id": <Plant key={loc.pathname} />,
      "/calendar": <Tasks />,
      ...(user && { "/doctor": <Doctor /> }),
    }),
    ...(buyer && {
      "/cart": <Cart />,
      "/wishlist": <Market wish />,
      "/orders": <Orders />,
      "/orders/:id": <Orders />,
    }),
    ...(seller && { "/inventory": <Inventory />, "/sales": <Sales /> }),
  };
  const dash = user && loc.pathname !== "/";
  const menu = (items) =>
    Object.entries(items).map(([path, name]) => (
      <NavLink key={path} end to={path}>
        {name}
      </NavLink>
    ));
  return (
    <>
      <header>
        {dash && (
          <button
            aria-label="Toggle sidebar"
            className="bare desktop"
            onClick={() => S(!side)}
          >
            <PanelLeft />
          </button>
        )}
        {logo}
        <nav className={(open ? "open " : "") + (dash ? "dashnav" : "")}>
          {menu(dash ? workspace : links)}
          {!user && (
            <Link className="mobile" to="/login">
              Sign in
            </Link>
          )}
        </nav>
        <div className="row">
          <ThemeButton />
          {user ? (
            <>
              {buyer && (
                <Link aria-label="Cart" to="/cart">
                  <ShoppingBag />
                </Link>
              )}
              <Link
                aria-label={admin ? "Admin applications" : "Notifications"}
                to={admin ? "/admin/applications" : "/notifications"}
              >
                <Bell />
              </Link>
              <details key={loc.pathname} className="profile">
                <summary aria-label="Account menu">
                  <UserCircle />
                  <span>{user.username}</span>
                </summary>
                <div>
                  <small>{user.role}</small>
                  <Link to={admin ? "/admin" : "/overview"}>
                    {admin ? "Admin dashboard" : "Overview"}
                  </Link>
                  {!admin && <Link to="/apply-admin">Apply for admin</Link>}
                  <Link to="/settings">Settings</Link>
                  <button
                    onClick={() =>
                      act("/auth/logout", {}, "post", () => {
                        save(null);
                        nav("/");
                      })
                    }
                  >
                    Sign out
                  </button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link className="desktop" to="/login">
                Sign in
              </Link>
              <Link className="btn" to="/register">
                Get started <ArrowRight />
              </Link>
            </>
          )}
          <button
            aria-label="Menu"
            aria-expanded={open}
            className="bare mobile"
            onClick={() => O(!open)}
          >
            <Menu />
          </button>
        </div>
      </header>
      {!!loading && <div className="loading" />}
      <Notice />
      {user?.username.startsWith("demo") && (
        <p className="text-center">Demo workspace · Example activity</p>
      )}
      <div
        className={dash ? (admin ? "workspace adminPanel" : "workspace") : ""}
      >
        {dash && side && <aside className="sidebar">{menu(workspace)}</aside>}
        <main className={loc.pathname === "/" ? "" : "inner"}>
          <Routes>
            <Route
              path="/admin/login"
              element={
                user ? (
                  <Navigate to={admin ? "/admin" : "/apply-admin"} replace />
                ) : (
                  <Auth mode="admin" />
                )
              }
            />
            {["overview", "applications", "audit"].map((section) => (
              <Route
                key={section}
                path={section === "overview" ? "/admin" : "/admin/" + section}
                element={
                  admin ? (
                    <Admin section={section} />
                  ) : (
                    <Navigate
                      to={user ? "/apply-admin" : "/admin/login"}
                      replace
                    />
                  )
                }
              />
            ))}
            {["/gardener-dashboard", "/farmer-dashboard"].map((path) => (
              <Route
                key={path}
                path={path}
                element={<Navigate to="/overview" replace />}
              />
            ))}
            {Object.entries(pages).map(([p, e]) => (
              <Route key={p} path={p} element={e} />
            ))}
            {Object.entries(privatePages).map(([p, e]) => (
              <Route
                key={p}
                path={p}
                element={user ? e : <Navigate to="/login" replace />}
              />
            ))}
            {["login", "register", "forgot", "reset", "verify"].map((mode) => (
              <Route
                key={mode}
                path={"/" + mode}
                element={
                  user && ["login", "register"].includes(mode) ? (
                    <Navigate to="/overview" />
                  ) : (
                    <Auth mode={mode} />
                  )
                }
              />
            ))}
            <Route
              path="*"
              element={<Navigate to={user ? "/overview" : "/login"} />}
            />
          </Routes>
        </main>
      </div>
      <footer>
        {logo}
        <Link to="/guides">Gardening guides</Link>
        <Link to="/about">About</Link>
        <Link to="/admin">Admin panel</Link>© PlantTribe. All rights reserved.
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={cache}>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MotionConfig>
  </QueryClientProvider>,
);
