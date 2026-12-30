import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Sprout,
  CalendarDays,
  ScanLine,
  BookOpen,
  Store,
  Heart,
  ShoppingBag,
  Package,
  Bell,
  Settings,
  Users,
  ClipboardList,
  Leaf,
  Ellipsis,
  Info,
  BadgeCheck,
  Warehouse,
  ChartColumn,
  Home,
} from "lucide-react";
const groups = [
  ["Workspace", ["/overview", "/admin", "/admin/applications", "/admin/audit"]],
  ["Garden", ["/plants", "/calendar", "/doctor", "/explore", "/guides"]],
  [
    "Shop",
    ["/market", "/wishlist", "/cart", "/orders", "/inventory", "/sales"],
  ],
  ["Account", ["/notifications", "/settings", "/apply-admin", "/about", "/"]],
];
const icons = {
  "/overview": LayoutDashboard,
  "/admin": Users,
  "/admin/applications": BadgeCheck,
  "/admin/audit": ClipboardList,
  "/plants": Sprout,
  "/calendar": CalendarDays,
  "/doctor": ScanLine,
  "/explore": Leaf,
  "/guides": BookOpen,
  "/market": Store,
  "/wishlist": Heart,
  "/cart": ShoppingBag,
  "/orders": Package,
  "/inventory": Warehouse,
  "/sales": ChartColumn,
  "/notifications": Bell,
  "/settings": Settings,
  "/apply-admin": BadgeCheck,
  "/about": Info,
  "/": Home,
};
function destination(path, label) {
  const Icon = icons[path];
  return (
    <NavLink end key={path} to={path}>
      <Icon aria-hidden="true" />
      {label}
    </NavLink>
  );
}
export function WorkspaceLinks({ items, admin }) {
  return groups.map(([name, paths]) => {
    const routes = paths.filter((path) => items[path]);
    return routes.length ? (
      <div key={name} className="workspace-links">
        <small>{admin && name === "Workspace" ? "Administration" : name}</small>
        {routes.map((path) => destination(path, items[path]))}
      </div>
    ) : null;
  });
}
export function MobileBar({ items, admin, seller, open, toggle }) {
  const entries = admin
    ? [
        ["/admin", "Admin"],
        ["/admin/applications", "Requests"],
        ["/admin/audit", "Audit"],
        ["/settings", "Settings"],
      ]
    : [
        ["/overview", "Overview"],
        ["/plants", "Garden"],
        ["/doctor", "Doctor"],
        seller ? ["/inventory", "Inventory"] : ["/market", "Shop"],
      ];
  return (
    <div role="navigation" aria-label="Quick links" className="quick-nav">
      {entries
        .filter(([path]) => items[path])
        .map(([path, label]) => destination(path, label))}
      <button
        className="bare"
        aria-controls="site-menu"
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          if (!open)
            requestAnimationFrame(() =>
              document.querySelector("#site-menu a")?.focus(),
            );
        }}
      >
        <Ellipsis />
        More
      </button>
    </div>
  );
}
