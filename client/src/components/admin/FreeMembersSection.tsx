import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  addFreeMembers,
  getFreeMembers,
  removeFreeMember,
  type FreeMember,
  type FreeMemberStatus,
} from "../../api/freeMembersApi";

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-blue-medium focus:ring-2 focus:ring-yellow-dark/40 disabled:cursor-not-allowed disabled:bg-slate-50";

const STATUS_LABEL: Record<FreeMemberStatus, string> = {
  "not-joined": "Not joined yet",
  member: "Member this year",
  expired: "Needs to renew",
};

const STATUS_STYLE: Record<FreeMemberStatus, string> = {
  "not-joined": "bg-slate-100 text-slate-600",
  member: "bg-green-100 text-green-800",
  expired: "bg-yellow-light text-blue-medium",
};

const errorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
};

export default function FreeMembersSection() {
  const [entries, setEntries] = useState<FreeMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [emails, setEmails] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [version, setVersion] = useState(0);
  const reload = () => setVersion((current) => current + 1);

  useEffect(() => {
    let active = true;

    getFreeMembers()
      .then((data) => {
        if (!active) return;
        setEntries(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [version]);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setFormError(null);
    try {
      const result = await addFreeMembers(emails, note);
      const parts = [`${result.added} added`];
      if (result.alreadyListed) {
        parts.push(`${result.alreadyListed} already on the list`);
      }
      toast.success(parts.join(", ") + ".");
      if (result.invalid.length > 0) {
        // Keep only the ones that need fixing.
        setEmails(result.invalid.join("\n"));
        setFormError(`Not a valid email address: ${result.invalid.join(", ")}`);
      } else {
        setEmails("");
        setNote("");
      }
      reload();
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (entry: FreeMember) => {
    if (confirmId !== entry.id) {
      setConfirmId(entry.id);
      return;
    }

    setRemovingId(entry.id);
    try {
      await removeFreeMember(entry.id);
      setConfirmId(null);
      toast.success(`${entry.email} removed.`);
      reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="grid gap-4">
      <form
        className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={handleAdd}
      >
        <div className="grid gap-2">
          <label
            className="text-sm font-semibold text-slate-700"
            htmlFor="free-emails"
          >
            Email addresses
          </label>
          <textarea
            className={`${inputClass} min-h-28`}
            disabled={saving}
            id="free-emails"
            onChange={(event) => {
              setEmails(event.target.value);
              setFormError(null);
            }}
            placeholder={"name@gmail.com\nanother@gmail.com"}
            value={emails}
          />
          <p className="!m-0 text-sm text-slate-500">
            One per line, or separated by commas. Each person must sign in with
            Google using exactly this address. A password account cannot claim
            free membership, because its email is not verified.
          </p>
        </div>

        <div className="grid gap-2">
          <label
            className="text-sm font-semibold text-slate-700"
            htmlFor="free-note"
          >
            Note (optional)
          </label>
          <input
            className={inputClass}
            disabled={saving}
            id="free-note"
            maxLength={100}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. 2026 exec"
            value={note}
          />
        </div>

        {formError ? (
          <p
            className="!m-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {formError}
          </p>
        ) : null}

        <div>
          <button
            className="admin-modal-save-button"
            disabled={saving || emails.trim().length === 0}
            type="submit"
          >
            {saving ? "Adding…" : "Add to free list"}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="!m-0 !text-lg font-bold text-slate-950">
            On the free list ({entries.length})
          </h2>
          <p className="!mb-0 !mt-1 text-sm text-slate-500">
            These people join and renew for free every year until you remove
            them. Removing someone does not affect a membership they already
            have.
          </p>
        </div>

        {loading ? (
          <p className="!m-0 px-5 py-4 text-sm text-slate-500">Loading…</p>
        ) : loadError ? (
          <p className="!m-0 px-5 py-4 text-sm text-red-700" role="alert">
            {loadError}
          </p>
        ) : entries.length === 0 ? (
          <p className="!m-0 px-5 py-4 text-sm text-slate-500">Nobody yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <li
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                key={entry.id}
              >
                <div className="min-w-0">
                  <p className="!m-0 break-all text-sm font-semibold text-slate-950">
                    {entry.email}
                  </p>
                  <p className="!m-0 text-sm text-slate-500">
                    {[entry.memberName, entry.note].filter(Boolean).join(" · ")}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[entry.status]}`}
                  >
                    {STATUS_LABEL[entry.status]}
                  </span>
                  <button
                    className="!w-auto rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-red-300 hover:text-red-700 disabled:opacity-50"
                    disabled={removingId === entry.id}
                    onBlur={() => setConfirmId(null)}
                    onClick={() => void handleRemove(entry)}
                    type="button"
                  >
                    {removingId === entry.id
                      ? "Removing…"
                      : confirmId === entry.id
                        ? "Confirm?"
                        : "Remove"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
