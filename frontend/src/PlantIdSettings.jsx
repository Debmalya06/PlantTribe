import { useEffect, useState } from "react";
import { Leaf, RefreshCw } from "lucide-react";
import { api, cache } from "./ui";
import "./plant-id-settings.css";

export default function PlantIdSettings() {
  const [data, set] = useState(null);
  const [busy, wait] = useState(false);
  const [message, say] = useState("");
  const [editing, edit] = useState(false);
  async function request(method = "get", key, signal) {
    wait(true);
    say("");
    try {
      const result = await api({
        method,
        url: "/admin/plant-id",
        data: key ? { key } : undefined,
        signal,
      });
      if (signal?.aborted) return;
      set(result.data);
      if (method !== "get") {
        edit(false);
        say(
          method === "put"
            ? "Key verified and activated."
            : "Key removed from PlantTribe. Cloud checks are off.",
        );
        cache.invalidateQueries({ queryKey: ["/doctor/status"] });
      }
    } catch (e) {
      if (signal?.aborted) return;
      set(null);
      edit(false);
      say(
        {
          400: "Invalid key format.",
          404: "Plant.id settings are missing from the running backend. Restart the updated Spring Boot server, then click Refresh.",
          409: "Local configuration changed or is read-only.",
          422: "Plant.id did not accept this key.",
          502: "Could not verify this key with Plant.id.",
          403: "Administrator access required.",
        }[e.response?.status] ||
          "Unable to confirm the current settings. Refresh before trying again.",
      );
    } finally {
      if (!signal?.aborted) wait(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    request("get", null, controller.signal);
    return () => controller.abort();
  }, []);
  const missing = data?.configured && data.active === undefined;
  return (
    <section className="provider-settings" aria-label="Plant.id settings">
      <div className="row between">
        <h2>
          <Leaf /> Plant.id credits
        </h2>
        <button className="bare" disabled={busy} onClick={() => request()}>
          <RefreshCw /> Refresh
        </button>
      </div>
      <div role="status">{busy ? "Checking Plant.id…" : message}</div>
      {data && (
        <>
          <p>
            {data.configured
              ? "Current key •••• " + data.suffix
              : "No API key saved"}
            {data.active === false
              ? " · Inactive"
              : data.allowed === false
                ? " · Credit use unavailable"
                : data.allowed
                  ? " · Available"
                  : ""}
          </p>
          {missing && (
            <p>Credit information unavailable. Refresh to try again.</p>
          )}
          {data.configured && (
            <dl>
              {[
                ["Total", "credit_limits"],
                ["Used", "used"],
                ["Remaining", "remaining"],
              ].map(([label, k]) => (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{data[k] ?? "—"}</dd>
                </div>
              ))}
            </dl>
          )}
          <p>
            PlantTribe budget · {data.limit} credits overall · {data.perUser}{" "}
            per user. Changing keys keeps existing usage.
          </p>
          {!data.editable ? (
            <p>
              Read-only configuration. Check the local file and environment
              overrides.
            </p>
          ) : editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const field =
                  event.currentTarget.elements.namedItem("credential");
                const next = field.value.trim();
                field.value = "";
                if (!busy) request("put", next);
              }}
            >
              <label>
                New Plant.id API key
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  name="credential"
                  minLength={8}
                  maxLength={512}
                  disabled={busy}
                />
              </label>
              <p>
                Only the last four characters will be visible after saving. Keep
                a private copy.
              </p>
              <div className="row">
                <button disabled={busy}>Verify and activate</button>
                <button
                  type="button"
                  className="bare"
                  disabled={busy}
                  onClick={() => edit(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="row">
              <button disabled={busy} onClick={() => edit(true)}>
                {data.configured ? "Replace key" : "Add key"}
              </button>
              {data.configured && (
                <button
                  className="bare"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove the key from PlantTribe and disable cloud checks? The key stays active at Plant.id.",
                      )
                    )
                      request("delete");
                  }}
                >
                  Remove key
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
