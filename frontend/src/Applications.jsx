import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, RefreshCw } from "lucide-react";
import { api, act, notify } from "./ui";
function useApplications(path) {
  return useQuery({
    queryKey: [path],
    queryFn: async ({ signal }) => (await api.get(path, { signal })).data,
    refetchInterval: 30000,
    refetchOnMount: "always",
  });
}
const stamp = (value) => new Date(value).toLocaleString();
export function Apply() {
  const {
    data: requests,
    refetch,
    isError,
  } = useApplications("/me/admin-applications");
  const [busy, B] = useState(false);
  const current = requests?.[0];
  async function submit(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason").trim();
    if (!reason) return notify("Enter a reason for your request.");
    B(true);
    const ok = await act("/me/admin-applications", { reason });
    if (ok) {
      await refetch();
      notify("Application submitted for review");
    }
    B(false);
  }
  return (
    <section className="apply">
      <small>
        <ShieldCheck />
        Account permissions
      </small>
      <h1>Apply for admin access</h1>
      <p>
        Administrators review listings, manage accounts and publish guides. An
        existing administrator must approve your application. Until then, you
        can keep using your current workspace.
      </p>
      {isError ? (
        <button onClick={() => refetch()}>Retry loading applications</button>
      ) : !requests ? (
        <p>Checking your status…</p>
      ) : (
        <>
          {current && (
            <article className="review">
              <div className="between">
                <strong>
                  {current.status === "PENDING"
                    ? "Pending review"
                    : current.status === "REJECTED"
                      ? "Application rejected"
                      : "Previously approved"}
                </strong>
                <button className="bare" onClick={() => refetch()}>
                  <RefreshCw />
                  Refresh status
                </button>
              </div>
              <small>Submitted {stamp(current.submittedAt)}</small>
              <p>{current.reason}</p>
              {current.feedback && (
                <p>Reviewer feedback · {current.feedback}</p>
              )}
              {current.status === "PENDING" && (
                <p>
                  Approval signs you out. Sign back in to open the admin panel.
                </p>
              )}
              {current.status === "APPROVED" && (
                <p>
                  Your previous access has ended. You can apply again below.
                </p>
              )}
            </article>
          )}
          {current?.status !== "PENDING" && (
            <form className="requestForm" onSubmit={submit}>
              <label>
                Why do you need admin access?
                <textarea
                  maxLength={1000}
                  name="reason"
                  required
                  placeholder="Describe the work you plan to do for PlantTribe."
                />
              </label>
              <p>
                Approval replaces your current workspace with the admin panel.
                Your existing records are retained.
              </p>
              <button disabled={busy}>
                {busy
                  ? "Submitting…"
                  : current
                    ? "Apply again"
                    : "Submit application"}
              </button>
            </form>
          )}
        </>
      )}
      <Link to="/overview">Return to my workspace</Link>
    </section>
  );
}
function Request({ item }) {
  const [feedback, setFeedback] = useState(""),
    [busy, B] = useState(false);
  const pending = item.status === "PENDING";
  async function review(approve) {
    if (
      !confirm(
        approve
          ? "Grant full admin access to " +
              item.username +
              "? They will be able to manage accounts and approve other applications. Their current session will end."
          : "Reject the application from " + item.username + "?",
      )
    )
      return;
    B(true);
    await act(
      "/admin/applications/" + item.id + "/review",
      {
        decision: approve ? "APPROVED" : "REJECTED",
        feedback: feedback.trim(),
      },
      "post",
      () => notify(approve ? "Admin access granted" : "Application rejected"),
    );
    B(false);
  }
  return (
    <article className="review">
      <small>
        {item.status} · {stamp(item.submittedAt)}
      </small>
      <h3>{item.username}</h3>
      <span>
        Account #{item.applicantId} · {item.role}
        {!item.active ? " · Suspended" : ""}
      </span>
      <p>{item.reason}</p>
      {pending ? (
        <>
          <label>
            Feedback for applicant (optional)
            <textarea
              maxLength={500}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </label>
          {!item.active && <p>Reactivate this account before approving.</p>}
          <div className="row">
            <button
              disabled={busy || !item.active}
              onClick={() => review(true)}
            >
              Approve
            </button>
            <button
              className="outline"
              disabled={busy}
              onClick={() => review(false)}
            >
              Reject
            </button>
          </div>
        </>
      ) : (
        <>
          <p>{item.feedback}</p>
          <small>
            Reviewed by {item.reviewer} · {stamp(item.reviewedAt)}
          </small>
        </>
      )}
    </article>
  );
}
export function Reviews() {
  const { data, refetch, isError } = useApplications("/admin/applications");
  const [history, set] = useState(false);
  if (isError)
    return (
      <button onClick={() => refetch()}>Retry loading applications</button>
    );
  if (!data) return <p>Loading applications…</p>;
  const items = data.filter((x) =>
    history ? x.status !== "PENDING" : x.status === "PENDING",
  );
  return (
    <>
      <div className="row choices">
        <button className={history ? "outline" : ""} onClick={() => set(false)}>
          Pending ({data.filter((x) => x.status === "PENDING").length})
        </button>
        <button className={history ? "" : "outline"} onClick={() => set(true)}>
          Decisions
        </button>
        <button className="bare" onClick={() => refetch()}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      {!items.length && (
        <p>
          {history
            ? "No decisions recorded yet."
            : "No applications awaiting review."}
        </p>
      )}
      {items.map((item) => (
        <Request key={item.id} item={item} />
      ))}
    </>
  );
}
