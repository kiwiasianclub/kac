import { useEffect, useState, useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import { startTestClock, stopTestClock } from "../../api/clockApi";
import {
  formatSiteTime,
  onTestClockChange,
  siteNow,
  testClockExpiresAt,
  testClockOn,
} from "../../util/siteClock";

const inputClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-blue-medium focus:ring-2 focus:ring-yellow-dark/40";

// A value for a datetime-local box, in this computer's time zone.
const toInput = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// The page reloads so everything on it starts from the new time.
const reload = () => {
  try {
    sessionStorage.setItem("kac-admin-section", "clock");
  } catch {
    // Storage can be blocked; the page just opens on Members.
  }
  window.location.reload();
};

export default function TestClockSection() {
  const on = useSyncExternalStore(onTestClockChange, testClockOn);
  const [draft, setDraft] = useState(() => toInput(siteNow()));
  const expiresAt = testClockExpiresAt();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = new Date(draft);
    if (!draft || Number.isNaN(target.getTime())) {
      setError("Pick a date and time.");
      return;
    }
    const years = Math.abs(target.getTime() - Date.now()) / 3.15e10;
    if (years > 10) {
      setError("Pick a time within 10 years of now.");
      return;
    }
    setSaving(true);
    try {
      await startTestClock(target);
      reload();
    } catch (requestError) {
      setError(
        typeof requestError === "string"
          ? requestError
          : "Could not start the test clock."
      );
      setSaving(false);
    }
  };

  return (
    <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="flex min-w-0 items-start gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-yellow-light text-blue-medium ring-1 ring-yellow-dark/40">
          <Clock aria-hidden="true" className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-normal text-slate-500">
            The site's time
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-950">
            {formatSiteTime(siteNow())}
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-normal text-slate-500">
            Real time
          </p>
          <p className="mt-1 text-sm text-slate-700">
            {formatSiteTime(new Date())}
          </p>
          <p className="mt-3 text-sm font-semibold text-blue-medium">
            {on ? "Test clock is on" : "Test clock is off"}
          </p>
          {expiresAt ? (
            <p className="mt-1 text-sm text-slate-700">
              Turns off by itself at {formatSiteTime(new Date(expiresAt))}
            </p>
          ) : null}
        </div>
      </div>

      <form
        className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={handleSubmit}
      >
        <div className="grid gap-2">
          <label
            className="text-sm font-semibold text-slate-700"
            htmlFor="test-clock-time"
          >
            Pretend it is
          </label>
          <input
            className={inputClass}
            id="test-clock-time"
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            type="datetime-local"
            value={draft}
          />
        </div>

        <p className="!m-0 text-sm text-slate-600">
          This changes the time for every visitor and every account, not just
          you. It keeps running from the time you pick and turns itself off
          after 12 hours. Payments are still real, and anyone who joins or
          renews meanwhile gets the membership year of the pretend date.
        </p>

        {error ? (
          <p
            className="!m-0 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            className="admin-modal-save-button"
            disabled={saving}
            type="submit"
          >
            {saving ? "Setting…" : "Set clock"}
          </button>
          {on ? (
            <button
              className="h-10 cursor-pointer rounded-md border border-slate-300 bg-white! px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              type="button"
              onClick={() => {
                setError(null);
                stopTestClock().then(reload, () =>
                  setError("Could not turn the clock off.")
                );
              }}
            >
              Back to real time
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
