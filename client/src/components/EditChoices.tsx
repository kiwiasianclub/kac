import { useState } from "react";
import { X } from "lucide-react";

export interface Choice {
  id: string;
  label: string;
  // How many things use this choice. One that is in use cannot be removed.
  inUse: number;
}

// Under a dropdown on an admin form: take choices off the list, or put them
// back. Choices that are in use stay, so nothing is left without its group.
export default function EditChoices({
  choices,
  removed,
  minimum = 0,
  onRemove,
  onRestore,
}: Readonly<{
  choices: Choice[];
  removed: { id: string; label: string }[];
  minimum?: number;
  onRemove: (id: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
}>) {
  const [error, setError] = useState("");

  if (choices.length === 0 && removed.length === 0) return null;

  const run = async (action: Promise<void>) => {
    setError("");
    try {
      await action;
    } catch {
      setError("Could not save that change.");
    }
  };

  return (
    <details className="mt-1 text-sm">
      <summary className="cursor-pointer w-fit font-bold text-blue-medium underline">
        Edit list
      </summary>
      <ul className="mt-2 flex flex-wrap gap-2">
        {choices.map((choice) => {
          const locked = choice.inUse > 0 || choices.length <= minimum;
          let title = `Remove ${choice.label}`;
          if (choice.inUse > 0) title = `In use by ${choice.inUse}`;
          else if (locked) title = "At least one has to stay";
          return (
            <li
              key={choice.id}
              className="flex items-center gap-1 rounded-full bg-yellow-light py-1 pl-3 pr-1"
            >
              <span>{choice.label}</span>
              <button
                type="button"
                className="flex size-6 w-6! shrink-0 items-center justify-center rounded-full text-blue-medium enabled:cursor-pointer enabled:hover:bg-yellow-medium disabled:opacity-30"
                aria-label={`Remove ${choice.label}`}
                title={title}
                disabled={locked}
                onClick={() => void run(onRemove(choice.id))}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      {removed.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-grey-medium">Removed:</span>
          {removed.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className="w-fit! cursor-pointer rounded-full border border-yellow-dark px-3 py-0.5 text-blue-medium hover:bg-yellow-light"
              title={`Put ${choice.label} back`}
              onClick={() => void run(onRestore(choice.id))}
            >
              + {choice.label}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-red-700">
          {error}
        </p>
      )}
    </details>
  );
}
