import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  act,
  cache,
  Form,
  useData,
  Upload,
  Cards,
  Cover, LoadingState,
  Pager,
  notify,
  session,
  M,
  money,
} from "./ui";
import { lazy, Suspense } from "react";
const Revenue = lazy(() => import("./Revenue"));
export function Market({ wish = false }) {
  let products = useData(M + (wish ? "wishlist" : "products?size=500"),null),
    cats = useData("/categories"),
    [f, set] = useState({}),
    [expanded, expand] = useState(false);
  function bind(k) {
    return {
      "aria-label": k,value:f[k]||"",
      onChange: (e) => set({ ...f, [k]: e.target.value }),
    };
  }
  if (!products) return <LoadingState label="Loading products…"/>;
  let items = products.filter(
    (p) =>
      p.name.toLowerCase().includes((f.Search || "").toLowerCase()) &&
      (!f.Category || f.Category === p.category) &&
      (!f.Seller || f.Seller === p.seller) &&
      (!f.Minimum || p.price >= +f.Minimum) &&
      (!f.Maximum || p.price <= +f.Maximum) &&
      (!f.Stock || p.quantity > 0),
  );
  if (f.Sort)
    items.sort(
      (a, b) => (a.price - b.price) * (f.Sort === "Price ascending" ? 1 : -1),
    );
  return (
    <>
      <h1>{wish ? "Wishlist" : "Marketplace"}</h1>
      <div className={"filters catalogue " + (expanded ? "expanded" : "")}>
        <input placeholder="Search products" {...bind("Search")} />
        <button
          className="mobile outline"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Done" : "Filters"}{" "}
          {Object.keys(f).filter((k) => k !== "Search" && f[k]).length || ""}
        </button>
        {Object.entries({
          Category: cats.map((c) => c.name),
          Seller: [...new Set(products.map((p) => p.seller))],
          Stock: ["In stock"],
          Sort: ["Price ascending", "Price descending"],
        }).map(([k, list]) => (
          <select key={k} {...bind(k)}>
            <option value="">{k}</option>
            {list.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ))}
        {["Minimum", "Maximum"].map((x) => (
          <input
            key={x}
            type="number"
            min="0"
            placeholder={x + " ₹"}
            {...bind(x)}
          />
        ))}
      </div>
      <div className="market-results"><span role="status">{items.length} {items.length===1?"product":"products"}</span>
        {Object.values(f).some(Boolean) && <button className="bare" onClick={()=>set({})}>Clear filters</button>}
      </div>
      <Pager
        empty={<div className="empty-state"><h2>{products.length?"No matching products":wish?"Your wishlist is empty":"No listings yet"}</h2>
          {products.length?<p>Try a wider price range or clear your filters.</p>:wish?<Link to="/market">Browse the marketplace</Link>:<Link to="/explore">Explore plant guides</Link>}</div>}
        key={JSON.stringify(f)}
        items={items}
        render={(items) => <Cards items={items} />}
      />
    </>
  );
}
export function Product() {
  const [adding, setAdding] = useState(false);
  let { id } = useParams(),
    p = useData(M + "products/" + id, null),
    items = useData(M + "products"),
    [quantity, Q] = useState(1),
    buyer = session()?.role === "GARDENER",
    cart = useData(buyer ? M + "cart" : null, null),
    line = cart?.find((item) => item.productId === Number(id)),
    saved = useData(buyer ? M + "wishlist" : null);
  if (!p) return <LoadingState label="Opening listing…"/>;
  return (
    <>
      <section className="feature listing-detail">
        <div>
          <Cover item={p} />
          {p.images
            .filter((i) => i.imageUrl !== p.imageUrl)
            .map((i) => (
              <a href={i.imageUrl} key={i.imageUrl}>
                <img className="thumb" alt={p.name} src={i.imageUrl} />
              </a>
            ))}
        </div>
        <div>
          <small>
            {p.category} · {p.seller}
          </small>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
          <h3>
            {money(p.price)} / {p.unit || "item"}
          </h3>
          <p className="availability">{p.quantity ? p.quantity+" available":"Out of stock"}{p.bio && " · "+p.bio}</p>
          {buyer ? (
            <>
              {line ? (
                <p>In your cart: {line.quantity}</p>
              ) : (
                <label>
                  Quantity
                  <input
                    type="number"
                    min="1"
                    max={p.quantity}
                    disabled={adding}
                    value={quantity}
                    onChange={(e) => Q(+e.target.value)}
                  />
                </label>
              )}
              <div className="row">
                {line ? (
                  <Link className="btn" to="/cart">
                    Go to cart
                  </Link>
                ) : (
                  <button
                    disabled={
                      !cart ||
                      adding ||
                      !Number.isInteger(quantity) ||
                      quantity < 1 ||
                      quantity > p.quantity
                    }
                    onClick={async () => {
                      setAdding(true);
                      await act(
                        M + "cart",
                        {
                          productId: id,
                          quantity,
                        },
                        "post",
                        (items) => {
                          cache.setQueryData([M + "cart"], items);
                          notify("Added to cart");
                        },
                      );
                      setAdding(false);
                    }}
                  >
                    {adding ? "Adding…" : "Add to cart"}
                  </button>
                )}
                <button
                  className="outline"
                  onClick={() => act(M + "wishlist/" + id)}
                >
                  {saved.some((x) => x.id == id)
                    ? "Remove from wishlist"
                    : "Save to wishlist"}
                </button>
              </div>
            </>
          ) : (
            !session() && <Link to="/login">Sign in to buy</Link>
          )}
        </div>
      </section>
      <h2>Reviews {p.rating && Number(p.rating).toFixed(1) + "/5"}</h2>
      {p.reviews.map((r, i) => (
        <p key={i}>
          {r.rating}/5 · {r.details}
        </p>
      ))}
      {buyer && (
        <details>
          <summary>Review a verified purchase</summary>
          <Form
            fields={{ rating: ["5", "4", "3", "2", "1"], details: "area" }}
            onSave={(r) => act(M + "products/" + id + "/reviews", r)}
          />
        </details>
      )}
      {buyer && (
        <details>
          <summary>Report listing</summary>
          <Form
            fields={{ reason: "area" }}
            submit="Send report"
            onSave={(r) =>
              act("/reports/" + id, r, "post", () => notify("Report sent"))
            }
          />
        </details>
      )}
      <h2>Related products</h2>
      <Cards
        items={items
          .filter((x) => x.category === p.category && x.id != id)
          .slice(0, 4)}
      />
    </>
  );
}
export function Addresses() {
  let rows = useData("/addresses");
  return (
    <>
      <h3>Delivery addresses</h3>
      {rows.map((r) => (
        <div className="line between" key={r.id}>
          {r.details}
          <button
            className="outline"
            onClick={() => act("/addresses/" + r.id, {}, "delete")}
          >
            Remove
          </button>
        </div>
      ))}
      <Form
        fields={{ details: "area" }}
        submit="Add address"
        onSave={(r) => act("/addresses", r)}
      />
    </>
  );
}
export function Cart() {
  let cart = useData(M + "cart"),
    options = useData(M + "checkout", {}),
    addresses = useData("/addresses"),
    [address, A] = useState(""),
    nav = useNavigate(),
    [busy, B] = useState(false);
  let total = cart.reduce((a, c) => a + c.price * c.quantity, 0);
  return (
    <>
      <h1>Shopping cart</h1>
      {!cart.length ? (
        <div className="empty-state"><h2>Your cart is empty</h2><Link className="btn" to="/market">Browse the marketplace</Link></div>
      ) : (
        <>
          {cart.map((c) => (
            <div className="line between basket-item" key={c.id}>
              <Link to={"/product/" + c.productId}>
                {c.name} · {money(c.price * c.quantity)}
              </Link>
              <div className="row">
                {[-1, 1].map((n) => (
                  <button
                    key={n} aria-label={(n<0?"Decrease ":"Increase ")+c.name+" quantity"}
                    disabled={
                      n < 0 ? c.quantity <= 1 : c.quantity >= c.available
                    }
                    onClick={() =>
                      act(
                        M + "cart/" + c.id + "?quantity=" + (c.quantity + n),
                        {},
                        "put",
                      )
                    }
                  >
                    {n < 0 ? "−" : "+"}
                  </button>
                ))}
                {c.quantity} units
                <button
                  className="outline"
                  onClick={() => act(M + "cart/" + c.id, {}, "delete")}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <button
            className="outline"
            onClick={() => act(M + "cart", {}, "delete")}
          >
            Clear cart
          </button>
          <div className="checkout-columns"><div><Addresses /></div><section><h2>Order summary</h2>
          <label>
            Payment method
            <select>
              <option>Razorpay · test mode</option>
            </select>
          </label>
          <label>
            Deliver to
            <select value={address} onChange={(e) => A(e.target.value)}>
              <option value="">Select an address</option>
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.details}
                </option>
              ))}
            </select>
          </label>
          <p className="order-cost">Subtotal {money(total)} <span>Delivery {money(options.delivery || 0)}</span></p>
          <h2>Total {money(total + (options.delivery || 0))}</h2>
          {!options.enabled && <p>Razorpay test checkout is not configured.</p>}
          <button
            disabled={
              busy ||
              !options.enabled ||
              !addresses.some((a) => a.id == address)
            }
            onClick={async () => {
              B(true);
              await act(
                M + "orders/create",
                { addressId: address },
                "post",
                (o) => nav("/orders/" + o.id),
              );
              B(false);
            }}
          >
            {busy?"Reserving…":"Reserve for 30 minutes and review"}
          </button></section></div>
        </>
      )}
    </>
  );
}
async function pay(id) {
  if (!window.Razorpay) {
    let tag = document.createElement("script");
    tag.src = "https://checkout.razorpay.com/v1/checkout.js";
    try {
      await new Promise((ok, fail) => {
        tag.onload = ok;
        tag.onerror = fail;
        document.head.append(tag);
      });
    } catch {
      return notify("Could not load Razorpay");
    }
  }
  await act(M + "payments/create-order", { orderId: id }, "post", (options) => {
    const widget = new window.Razorpay({
      ...options,
      name: "PlantTribe",
      handler: (r) =>
        act(M + "payments/verify", r, "post", () => notify("Payment verified")),
      modal: {
        ondismiss: () =>
          notify("Checkout closed. Retry or cancel your reservation."),
      },
    });
    widget.on("payment.failed", () => notify("Payment failed. You can retry."));
    widget.open();
  });
}
export function Orders() {
  let { id } = useParams(),
    orders = useData(M + "orders/my-orders"),
    order = useData(id ? M + "orders/" + id : null, null);
  return (
    <>
      <h1>My orders</h1>
      {id && order ? (
        <>
          <h2>
            Order #{id} · {money(order.total)}
          </h2>
          <p>
            {order.address} · {order.paymentStatus} {order.paymentId}
          </p>
          {order.items.map((i) => (
            <p key={i.id}>
              {i.name} × {i.quantity} · {i.status} {i.tracking}
            </p>
          ))}
          {order.status === "PENDING_PAYMENT" && (
            <div className="row">
              <button onClick={() => pay(id)}>Pay via Razorpay test</button>
              <button
                className="outline"
                onClick={() => act(M + "orders/" + id + "/cancel")}
              >
                Cancel reservation
              </button>
            </div>
          )}
        </>
      ) : orders.length ? (
        orders.map((o) => (
          <Link className="line between order-link" key={o.id} to={"/orders/" + o.id}>
            <strong>#{o.id} · {money(o.total)}</strong><span>{o.status?.replaceAll("_"," ")} · {o.paymentStatus?.replaceAll("_"," ")}</span>
          </Link>
        ))
      ) : (
        <p>No orders yet.</p>
      )}
    </>
  );
}
export function Inventory() {
  let rows = useData(M + "inventory"),
    cats = useData("/categories"),
    [edit, E] = useState(null),[term,search]=useState("");
  return (
    <>
      <div className="row between">
        <h1>My products</h1>
        <button onClick={() => E({})}>Add product</button>
      </div>
      {edit && cats.length > 0 && (
        <Form
          key={edit.id || "new"}
          fields={{
            name: "text",
            description: "area",
            category: cats.map((c) => c.name),
            unit: "text",
            price: "number",
            quantity: "number",
            imageUrl: "?url",
          }}
          initial={edit}
          onSave={(r) =>
            act(
              M + "products" + (edit.id ? "/update/" + edit.id : ""),
              r,
              edit.id ? "put" : "post",
              () => E(null),
            )
          }
        />
      )}
      <label>Find a product<input type="search" value={term} onChange={e=>search(e.target.value)}/></label>
      {!rows.some(p=>p.name.toLowerCase().includes(term.trim().toLowerCase())) && <p>{term?"No matching products.":"Add a listing to manage stock here."}</p>}
      {rows.filter(p=>p.name.toLowerCase().includes(term.trim().toLowerCase())).map((p) => (
        <article key={p.id} className="line inventory-item">
          <h3>
            {p.name} · {money(p.price)} · {p.quantity} in stock
          </h3>
          <p>{p.status}</p>
          {p.status !== "BLOCKED" && (
            <>
              <div className="row">
                <button
                  onClick={() => {
                    E(p);
                    window.scrollTo(0, 0);
                  }}
                >
                  Edit
                </button>
                <button
                  className="outline"
                  onClick={() => act(M + "products/" + p.id + "/archive")}
                >
                  {p.status === "ACTIVE" ? "Archive" : "Activate"}
                </button>
              </div>
              <Upload url={M + "products/" + p.id + "/image"} />
            </>
          )}
        </article>
      ))}
    </>
  );
}
export function Sales({ summary = false }) {
  let rows = useData(M + "sales"),
    inv = useData(M + "inventory"),
    data = Object.values(
      rows.reduce((acc, r) => {
        let a = (acc[r.productId] ??= { name: r.name, revenue: 0, units: 0 });
        a.revenue += r.price * r.quantity;
        a.units += r.quantity;
        return acc;
      }, {}),
    ).sort((a, b) => b.units - a.units);
  return (
    <>
      <h2>Sales · {money(data.reduce((a, r) => a + r.revenue, 0))}</h2>
      <p>
        {inv.length} products · {inv.reduce((s, p) => s + p.quantity, 0)} units
        available · {inv.filter((p) => p.quantity < 5).length} low stock
      </p>
      <p>
        {
          new Set(
            rows.filter((r) => r.status !== "DELIVERED").map((r) => r.orderId),
          ).size
        }{" "}
        pending orders ·{" "}
        {
          new Set(
            rows.filter((r) => r.status === "DELIVERED").map((r) => r.orderId),
          ).size
        }{" "}
        delivered
      </p>
      {data[0] && (
        <p>
          Best seller · {data[0].name} ({data[0].units} units)
        </p>
      )}
      {data.length > 0 && (
        <Suspense fallback={<p>Loading sales…</p>}>
          <Revenue data={data} />
        </Suspense>
      )}
      {!rows.length && <p>Paid orders will appear here.</p>}
      {(summary ? rows.slice(0, 4) : rows).map((r) => {
        let next = {
          CONFIRMED: "PROCESSING",
          PROCESSING: "SHIPPED",
          SHIPPED: "DELIVERED",
        }[r.status];
        return (
          <div key={r.id} className="line sale-row">
            <h3>
              #{r.orderId} · {r.name} × {r.quantity}
            </h3>
            <strong>{r.status}</strong> · {r.address} {r.tracking}
            {next && !summary && (
              <button
                onClick={() => {
                  let tracking =
                    next === "SHIPPED"
                      ? prompt("Tracking reference (optional)")
                      : r.tracking;
                  if (next !== "SHIPPED" || tracking !== null)
                    act(
                      M + "sales/" + r.orderId,
                      { status: next, tracking },
                      "put",
                    );
                }}
              >
                Mark seller shipment {next}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
