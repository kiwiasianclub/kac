import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, RotateCw, X } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import {
  cancelAllUploads,
  cancelUpload,
  clearFinishedUploads,
  dismissUpload,
  resumeSavedUploads,
  retryUpload,
  useUploads,
  type UploadItem,
} from "../upload/uploadQueue";
import "../style/upload-tray.css";

function statusText(item: UploadItem) {
  if (item.message) return item.message;
  if (item.status === "waiting") return "Waiting";
  if (item.status === "preparing") return "Getting ready";
  if (item.status === "done") return "Uploaded";
  if (item.progress >= 100) return "Saving";
  return `${item.progress}%`;
}

// Shows every photo that is waiting, uploading or finished, on any page.
export default function UploadTray() {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const items = useUploads();
  const [open, setOpen] = useState(true);

  // Pick up photos that were still waiting when the page was last closed.
  useEffect(() => {
    if (isAdmin) void resumeSavedUploads();
  }, [isAdmin]);

  if (!isAdmin || items.length === 0) return null;

  const done = items.filter((item) => item.status === "done").length;
  const failed = items.filter((item) => item.status === "error");
  const retryable = failed.filter((item) => item.retryable).length;
  const busy = items.length - done - failed.length;
  const percent = Math.round(
    items.reduce(
      (sum, item) => sum + (item.status === "done" ? 100 : item.progress),
      0
    ) / items.length
  );

  let title = `All ${done} ${done === 1 ? "photo" : "photos"} uploaded`;
  if (busy > 0) title = `Uploading ${done} of ${items.length}`;
  else if (failed.length > 0) {
    title = `${done} uploaded, ${failed.length} failed`;
  }

  return (
    <section className="upload-tray" aria-label="Photo uploads">
      <header className="upload-tray__head">
        <div className="upload-tray__title" role="status">
          <strong>{title}</strong>
        </div>
        {retryable > 0 && busy === 0 && (
          <button
            type="button"
            className="upload-tray__text-btn"
            onClick={() => retryUpload()}
          >
            Retry failed
          </button>
        )}
        {busy > 0 && (
          <button
            type="button"
            className="upload-tray__text-btn"
            onClick={() => {
              if (
                busy === 1 ||
                window.confirm(`Cancel the ${busy} photos still uploading?`)
              ) {
                cancelAllUploads();
              }
            }}
          >
            Cancel all
          </button>
        )}
        {busy === 0 && (
          <button
            type="button"
            className="upload-tray__text-btn"
            onClick={clearFinishedUploads}
          >
            Clear
          </button>
        )}
        <button
          type="button"
          className="upload-tray__icon-btn"
          aria-label={open ? "Hide the list" : "Show the list"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
      </header>

      <div
        className="upload-tray__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      {open && (
        <ul className="upload-tray__list">
          {items.map((item) => (
            <li key={item.id} className="upload-tray__row">
              <div className="upload-tray__row-top">
                <span className="upload-tray__name" title={item.name}>
                  {item.name}
                </span>
                <span
                  className={`upload-tray__status${
                    item.status === "error" ? " upload-tray__status--error" : ""
                  }`}
                >
                  {item.status === "done" && <Check size={14} />}
                  {statusText(item)}
                </span>
                {item.status === "error" && item.retryable && (
                  <button
                    type="button"
                    className="upload-tray__icon-btn"
                    aria-label={`Retry ${item.name}`}
                    onClick={() => retryUpload(item.id)}
                  >
                    <RotateCw size={14} />
                  </button>
                )}
                {(item.status === "waiting" ||
                  item.status === "preparing" ||
                  (item.status === "uploading" && item.progress < 100)) && (
                  <button
                    type="button"
                    className="upload-tray__icon-btn"
                    aria-label={`Cancel ${item.name}`}
                    onClick={() => cancelUpload(item.id)}
                  >
                    <X size={14} />
                  </button>
                )}
                {item.status === "error" && (
                  <button
                    type="button"
                    className="upload-tray__icon-btn"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => dismissUpload(item.id)}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="upload-tray__bar upload-tray__bar--small">
                <span
                  className={
                    item.status === "error" ? "upload-tray__fill--error" : ""
                  }
                  style={{
                    width: `${item.status === "done" ? 100 : item.progress}%`,
                  }}
                />
              </div>
              <span className="upload-tray__event">{item.eventTitle}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
