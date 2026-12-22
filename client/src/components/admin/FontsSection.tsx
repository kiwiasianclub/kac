import { useEffect, useRef, useState } from "react";
import { RotateCcw, Trash2, Upload } from "lucide-react";
import {
  deleteCustomFont,
  uploadCustomFont,
  type CustomFont,
} from "../../api/fontApi";
import {
  customFontFaceCss,
  FONT_CHOICES,
  FONT_ROLES,
  fontFamily,
  getKnownCustomFonts,
  setKnownCustomFonts,
  type FontRole,
  type Fonts,
} from "../../theme/fontSettings";
import {
  loadFonts,
  savedFonts,
  saveFonts,
  showFonts,
} from "../../theme/siteFonts";

// about.css strips the width, background and border from every button, hence
// the "!" classes.
const BUTTON =
  "w-auto! inline-flex cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold disabled:cursor-default disabled:opacity-40";

const same = (a: Fonts, b: Fonts) =>
  FONT_ROLES.every((role) => a[role.id] === b[role.id]);

const MAX_FONT_BYTES = 3 * 1024 * 1024;

// "My_Cool-Font.woff2" -> "My Cool-Font"
const nameFromFile = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_]+/g, " ")
    .replace(/[^A-Za-z0-9 -]/g, "")
    .trim()
    .replace(/^[- ]+/, "")
    .slice(0, 40)
    .trim();

const kb = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const SAMPLES: Record<string, string> = {
  main: "Kiwi Asian Club: events, friends and discounts",
  small: "Present your KAC card to our sponsors and get 10% off your order.",
  display: "Our Sponsors:",
};

function FontRow({
  role,
  value,
  custom,
  onChange,
}: Readonly<{
  role: FontRole;
  value: string | undefined;
  custom: CustomFont[];
  onChange: (name: string | null) => void;
}>) {
  const shown = value ?? role.original;

  return (
    <div className="grid gap-3 border-t border-slate-100 py-4 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:items-start">
      <div className="min-w-0">
        <label
          htmlFor={`font-${role.id}`}
          className="block text-sm font-semibold text-slate-800"
        >
          {role.label}
        </label>
        <p className="!m-0 !mt-1 !text-sm !leading-5 text-slate-500">
          {role.hint}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <select
            id={`font-${role.id}`}
            value={shown}
            onChange={(event) =>
              onChange(
                event.target.value === role.original ? null : event.target.value
              )
            }
            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900"
          >
            {custom.length > 0 ? (
              <>
                <optgroup label="Site fonts">
                  {FONT_CHOICES.map((choice) => (
                    <option key={choice.name} value={choice.name}>
                      {choice.name}
                      {choice.name === role.original ? " (original)" : ""}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Your uploaded fonts">
                  {custom.map((font) => (
                    <option key={font.id} value={font.name}>
                      {font.name}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : (
              FONT_CHOICES.map((choice) => (
                <option key={choice.name} value={choice.name}>
                  {choice.name}
                  {choice.name === role.original ? " (original)" : ""}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            aria-label={`Reset ${role.label}`}
            title="Back to the original font"
            disabled={!value}
            onClick={() => onChange(null)}
            className="w-auto! shrink-0 cursor-pointer rounded p-1 text-slate-500 disabled:invisible"
          >
            <RotateCcw aria-hidden="true" size={15} />
          </button>
        </div>
      </div>

      <p
        className="!m-0 rounded-md bg-yellow-light px-4 py-4 text-2xl leading-snug text-blue-medium"
        style={{ fontFamily: fontFamily(shown, role) }}
      >
        {SAMPLES[role.id]}
      </p>
    </div>
  );
}

function UploadedFonts({
  fonts,
  onUploaded,
  onDelete,
}: Readonly<{
  fonts: CustomFont[];
  onUploaded: (font: CustomFont) => void;
  onDelete: (font: CustomFont) => Promise<void>;
}>) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const say = (text: string, isError = false) => {
    setMessage(text);
    setFailed(isError);
  };

  const choose = (chosen: File | undefined) => {
    setFile(chosen ?? null);
    setName(chosen ? nameFromFile(chosen.name) : "");
    say("");
  };

  const upload = async () => {
    if (!file) return;
    const clean = name.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(clean)) {
      say(
        "Name it with letters, numbers, spaces or hyphens only (up to 40 characters).",
        true
      );
      return;
    }
    if (
      FONT_CHOICES.some((c) => c.name.toLowerCase() === clean.toLowerCase())
    ) {
      say(
        "That name is already used by one of the site fonts. Pick another.",
        true
      );
      return;
    }
    if (!/\.(woff2|woff|ttf|otf)$/i.test(file.name)) {
      say("Use a .woff2, .woff, .ttf or .otf file.", true);
      return;
    }
    if (file.size > MAX_FONT_BYTES) {
      say("That file is over 3 MB. Try the .woff2 version of the font.", true);
      return;
    }

    setBusy(true);
    say("");
    try {
      const font = await uploadCustomFont(file, clean);
      onUploaded(font);
      setFile(null);
      setName("");
      if (input.current) input.current.value = "";
      say(`${font.name} added.`);
    } catch (error) {
      say(
        typeof error === "string" ? error : "Could not upload that font.",
        true
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = async (font: CustomFont) => {
    if (
      !globalThis.confirm(
        `Delete ${font.name}? Anywhere it is used goes back to the original font.`
      )
    )
      return;
    setBusy(true);
    say("");
    try {
      await onDelete(font);
      say(`${font.name} deleted.`);
    } catch {
      say("Could not delete that font. Please try again.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 border-t border-slate-200 pt-5">
      <style>{customFontFaceCss(fonts.map((font) => font.name))}</style>
      <h3 className="!m-0 text-base font-semibold text-slate-800">
        Upload your own font
      </h3>
      <p className="!m-0 !mt-1 !text-sm !leading-5 text-slate-500">
        Use a .woff2, .woff, .ttf or .otf file up to 3 MB.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label
            htmlFor="font-file"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Font file
          </label>
          <input
            ref={input}
            id="font-file"
            type="file"
            accept=".woff2,.woff,.ttf,.otf"
            disabled={busy}
            onChange={(event) => choose(event.target.files?.[0])}
            className="block max-w-full text-sm text-slate-700"
          />
        </div>
        <div>
          <label
            htmlFor="font-name"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Name
          </label>
          <input
            id="font-name"
            type="text"
            value={name}
            maxLength={40}
            disabled={busy || !file}
            onChange={(event) => setName(event.target.value)}
            className="w-56 max-w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 disabled:opacity-50"
          />
        </div>
        <button
          type="button"
          disabled={!file || !name.trim() || busy}
          onClick={upload}
          className={`${BUTTON} bg-blue-medium! text-white!`}
        >
          <Upload aria-hidden="true" size={15} />
          {busy ? "Working…" : "Upload font"}
        </button>
      </div>

      <p
        role="status"
        className={`!m-0 !mt-2 !text-sm ${failed ? "text-red-700" : "text-slate-600"}`}
      >
        {message}
      </p>

      {fonts.length > 0 && (
        <ul className="!m-0 mt-4 list-none divide-y divide-slate-100 !p-0">
          {fonts.map((font) => (
            <li
              key={font.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="!m-0 !text-sm font-semibold text-slate-800">
                  {font.name}{" "}
                  <span className="font-normal text-slate-500">
                    (
                    {font.format === "truetype"
                      ? "ttf"
                      : font.format === "opentype"
                        ? "otf"
                        : font.format}
                    , {kb(font.size)})
                  </span>
                </p>
                <p
                  className="!m-0 !mt-1 truncate text-xl text-blue-medium"
                  style={{ fontFamily: `"${font.name}", sans-serif` }}
                >
                  Kiwi Asian Club 0123456789
                </p>
              </div>
              <button
                type="button"
                aria-label={`Delete ${font.name}`}
                title="Delete this font"
                disabled={busy}
                onClick={() => remove(font)}
                className="w-auto! shrink-0 cursor-pointer rounded p-2 text-red-700 disabled:opacity-40"
              >
                <Trash2 aria-hidden="true" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function FontsSection() {
  const [saved, setSaved] = useState<Fonts>(savedFonts);
  const [draft, setDraft] = useState<Fonts>(savedFonts);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [loading, setLoading] = useState(true);
  const [custom, setCustom] = useState<CustomFont[]>(getKnownCustomFonts);
  const changed = !same(draft, saved);

  // Start from what the site is using now.
  useEffect(() => {
    let active = true;
    loadFonts()
      .then((fonts) => {
        if (!active) return;
        setSaved(fonts);
        setDraft(fonts);
        setCustom(getKnownCustomFonts());
      })
      .catch(() => {
        // Keep what this browser saw last.
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      // Leaving without saving puts the saved fonts back.
      showFonts(savedFonts());
    };
  }, []);

  const update = (next: Fonts) => {
    setDraft(next);
    setStatus("idle");
    // The admin pages use the same fonts, so the change shows up right here.
    showFonts(next);
  };

  const change = (role: FontRole, name: string | null) => {
    const next = { ...draft };
    if (name) next[role.id] = name;
    else delete next[role.id];
    update(next);
  };

  const save = async () => {
    setStatus("saving");
    try {
      await saveFonts(draft);
      setSaved(draft);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  };

  const uploaded = (font: CustomFont) => {
    const list = [...custom, font].sort((a, b) => a.name.localeCompare(b.name));
    setKnownCustomFonts(list);
    setCustom(list);
  };

  const without = (fonts: Fonts, name: string): Fonts =>
    Object.fromEntries(
      Object.entries(fonts).filter(([, used]) => used !== name)
    );

  const remove = async (font: CustomFont) => {
    // Stop the site using the font before the file goes away.
    const nextSaved = without(saved, font.name);
    if (!same(nextSaved, saved)) {
      await saveFonts(nextSaved);
      setSaved(nextSaved);
    }
    await deleteCustomFont(font.id);
    const list = custom.filter((item) => item.id !== font.id);
    setKnownCustomFonts(list);
    setCustom(list);
    const nextDraft = without(draft, font.name);
    setDraft(nextDraft);
    showFonts(nextDraft);
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        {FONT_ROLES.map((role) => (
          <FontRow
            key={role.id}
            role={role}
            value={draft[role.id]}
            custom={custom}
            onChange={(name) => change(role, name)}
          />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={!changed || status === "saving" || loading}
          onClick={save}
          className={`${BUTTON} bg-blue-medium! text-white!`}
        >
          {status === "saving" ? "Saving…" : "Save fonts"}
        </button>
        <button
          type="button"
          disabled={Object.keys(draft).length === 0}
          onClick={() => update({})}
          className={`${BUTTON} border! border-slate-300! text-slate-700`}
        >
          <RotateCcw aria-hidden="true" size={15} />
          Back to the original fonts
        </button>
        <p role="status" className="!m-0 !text-sm text-slate-600">
          {status === "saved" && "Saved. Everyone sees the new fonts now."}
          {status === "error" && "Could not save. Please try again."}
          {status === "idle" && changed && "Not saved yet."}
        </p>
      </div>

      <UploadedFonts fonts={custom} onUploaded={uploaded} onDelete={remove} />
    </section>
  );
}
