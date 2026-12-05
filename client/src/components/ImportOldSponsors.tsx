import { useState } from "react";
import { importOldSponsors } from "../api/sponsorsApi";

// Admin-only, for the move from the old website. Safe to press again: sponsors
// already listed here are left alone. Remove once the old site is retired.
export default function ImportOldSponsors({
  onImported,
}: Readonly<{ onImported: () => void }>) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const run = async () => {
    setBusy(true);
    setMessage("Reading the old sponsors page...");
    const skip: string[] = [];
    const failed: string[] = [];
    let added = 0;

    try {
      let remaining = 1;
      while (remaining > 0) {
        const result = await importOldSponsors(skip);
        added += result.added;
        skip.push(...result.failed.map((item) => item.key));
        failed.push(...result.failed.map((item) => item.name));
        remaining = result.remaining;
        setMessage(`Added ${added} so far, ${remaining} to go...`);
      }
      setMessage(
        (added ? `Added ${added} sponsors.` : "Nothing new to add.") +
          (failed.length
            ? ` Could not add: ${failed.join(", ")}. Press again to retry.`
            : "")
      );
    } catch (error) {
      // api/index.ts rejects with a plain string.
      setMessage(
        `Stopped after adding ${added}: ${String(error)} Press again to carry on.`
      );
    } finally {
      setBusy(false);
      onImported();
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 mt-4 font-alan-sans">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="w-auto! rounded-full px-6 py-2 font-bold text-blue-medium bg-yellow-dark! disabled:opacity-60"
      >
        {busy ? "Importing..." : "Import from old site"}
      </button>
      {message && (
        <p role="status" className="text-center text-blue-medium">
          {message}
        </p>
      )}
    </div>
  );
}
