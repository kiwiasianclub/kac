import { siteNow, siteNowMs } from "../util/siteClock";
import { useState } from "react";
import { CalendarClock, EyeOff, Send } from "lucide-react";
import {
  photosAreScheduled,
  photosArePublic,
  type PhotoPublishing,
} from "../util/photoPublishing";

export type PublishChange = { published: boolean; publishAt?: string | null };

const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-NZ", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Pacific/Auckland",
  }).format(new Date(iso));

const toLocalInput = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * Admin controls for when an event's photos go public: publish now, schedule
 * a time, or hide them again.
 */
export default function PhotoPublishControls({
  event,
  onChange,
}: Readonly<{
  event: PhotoPublishing;
  onChange: (change: PublishChange) => Promise<void>;
}>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [pickedTime, setPickedTime] = useState("");

  const isPublic = photosArePublic(event);
  const scheduled = photosAreScheduled(event);

  const run = async (change: PublishChange) => {
    setBusy(true);
    setError(null);
    try {
      await onChange(change);
      setScheduling(false);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "Could not save. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const openSchedule = () => {
    setError(null);
    // Start from the current schedule, or an hour from now.
    setPickedTime(
      toLocalInput(
        scheduled && event.photosPublishAt
          ? new Date(event.photosPublishAt)
          : new Date(siteNowMs() + 60 * 60 * 1000)
      )
    );
    setScheduling(true);
  };

  const confirmSchedule = () => {
    const at = new Date(pickedTime);
    if (!pickedTime || Number.isNaN(at.getTime())) {
      setError("Pick a date and time.");
      return;
    }
    if (at.getTime() <= siteNowMs()) {
      setError("Pick a time in the future, or press Publish to publish now.");
      return;
    }
    void run({ published: false, publishAt: at.toISOString() });
  };

  return (
    <div className="past-publish">
      <p className="past-publish__status" role="status">
        {isPublic
          ? "Photos are public."
          : scheduled && event.photosPublishAt
            ? `Photos go public on ${formatWhen(event.photosPublishAt)}.`
            : "Photos are hidden from the public."}
      </p>

      <div className="past-publish__buttons">
        {!isPublic && (
          <button
            type="button"
            className="events-pill-button"
            disabled={busy}
            onClick={() => void run({ published: true })}
          >
            <Send size={16} aria-hidden="true" />
            Publish
          </button>
        )}
        {!isPublic && (
          <button
            type="button"
            className="events-pill-button events-pill-button--outline"
            disabled={busy}
            onClick={openSchedule}
          >
            <CalendarClock size={16} aria-hidden="true" />
            {scheduled ? "Change schedule" : "Schedule publish"}
          </button>
        )}
        {(isPublic || scheduled) && (
          <button
            type="button"
            className="events-pill-button events-pill-button--outline"
            disabled={busy}
            onClick={() => void run({ published: false })}
          >
            <EyeOff size={16} aria-hidden="true" />
            {isPublic ? "Unpublish" : "Cancel schedule"}
          </button>
        )}
      </div>

      {error && !scheduling && (
        <p role="alert" className="past-publish__error">
          {error}
        </p>
      )}

      {scheduling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-publish-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[6px_6px] shadow-yellow-medium sm:p-8"
          >
            <h2
              id="schedule-publish-title"
              className="text-2xl font-bold text-blue-medium"
            >
              Schedule publish
            </h2>
            <input
              type="datetime-local"
              aria-label="Publish date and time"
              value={pickedTime}
              min={toLocalInput(siteNow())}
              onChange={(e) => setPickedTime(e.target.value)}
              className="mt-5 w-full border-2 border-t-0 border-r-0 border-l-0 border-b-yellow-dark py-2 outline-none"
            />
            {error && (
              <p
                role="alert"
                className="font-alan-sans mt-4 text-sm font-semibold text-red-600"
              >
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setScheduling(false)}
                disabled={busy}
                className="w-auto! cursor-pointer rounded-full px-5 py-2 font-bold text-blue-medium underline-offset-4 hover:underline disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmSchedule}
                disabled={busy}
                className="events-pill-button w-auto! disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Saving..." : "Schedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
