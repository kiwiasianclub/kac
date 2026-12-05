import { useEffect, useRef, useState } from "react";
import { Monitor, RotateCcw, Smartphone } from "lucide-react";
import {
  COLOUR_GROUPS,
  currentColour,
  normaliseHex,
  type ColourSetting,
  type Colours,
} from "../../theme/colourSettings";
import {
  loadColours,
  PREVIEW_MESSAGE,
  saveColours,
} from "../../theme/siteColours";

const PREVIEW_PAGES = [
  ["/", "Home"],
  ["/about", "About"],
  ["/events", "Events"],
  ["/sponsors", "Sponsors"],
  ["/contact", "Contact"],
  ["/faq", "FAQ"],
  ["/signup", "Join"],
  ["/profile", "Profile"],
] as const;

// Which page to show when a group is opened.
const GROUP_PAGES: Record<string, string> = {
  "Sponsors page": "/sponsors",
  "Events page": "/events",
  "About page": "/about",
  "Contact page": "/contact",
  "FAQ page": "/faq",
  "Join page": "/signup",
  "Profile page": "/profile",
  "Home: welcome": "/",
  "Home: What We Do": "/",
  "Home: recent events": "/",
  "Sponsor logos and Instagram": "/",
};

const same = (a: Colours, b: Colours) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([id, hex]) => b[id] === hex);

// about.css strips the width, background and border from every button, hence
// the "!" classes.
const BUTTON =
  "w-auto! inline-flex cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold disabled:cursor-default disabled:opacity-40";

function ColourRow({
  setting,
  colours,
  onChange,
}: Readonly<{
  setting: ColourSetting;
  colours: Colours;
  onChange: (hex: string | null) => void;
}>) {
  const shown = currentColour(setting, colours);
  // What is being typed, until it is a complete hex code.
  const [typed, setTyped] = useState<string | null>(null);
  const invalid = typed !== null && !normaliseHex(typed);

  return (
    <div className="flex items-center gap-2 py-1.5">
      <input
        type="color"
        aria-label={`${setting.label} colour picker`}
        value={shown}
        onChange={(event) => {
          setTyped(null);
          onChange(event.target.value);
        }}
        className="h-8 w-9 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
      />
      <span className="min-w-0 flex-1 text-sm text-slate-700">
        {setting.label}
      </span>
      <input
        type="text"
        aria-label={`${setting.label} hex code`}
        aria-invalid={invalid || undefined}
        value={typed ?? shown}
        spellCheck={false}
        maxLength={7}
        onChange={(event) => {
          const value = event.target.value;
          setTyped(value);
          // Apply as soon as all six digits are in.
          if (/^#?[0-9a-f]{6}$/i.test(value.trim())) {
            onChange(normaliseHex(value));
          }
        }}
        onBlur={() => {
          const hex = typed === null ? null : normaliseHex(typed);
          if (hex && hex !== shown) onChange(hex);
          setTyped(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={`w-22 shrink-0 rounded-md border px-2 py-1 font-mono text-sm text-slate-900 ${
          invalid ? "border-red-500" : "border-slate-300"
        }`}
      />
      <button
        type="button"
        aria-label={`Reset ${setting.label}`}
        title="Back to the original colour"
        disabled={!colours[setting.id]}
        onClick={() => {
          setTyped(null);
          onChange(null);
        }}
        className="w-auto! shrink-0 cursor-pointer rounded p-1 text-slate-500 disabled:invisible"
      >
        <RotateCcw aria-hidden="true" size={15} />
      </button>
    </div>
  );
}

// The real site in a frame, shrunk to fit, showing the colours being edited.
function Preview({
  colours,
  page,
  onPageChange,
}: Readonly<{
  colours: Colours;
  page: string;
  onPageChange: (page: string) => void;
}>) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const latest = useRef(colours);

  const send = () => {
    frame.current?.contentWindow?.postMessage(
      { type: PREVIEW_MESSAGE, colours: latest.current },
      globalThis.location.origin
    );
  };

  useEffect(() => {
    latest.current = colours;
    send();
  }, [colours]);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const width = phone ? 390 : 1280;
  // Phone view is shrunk less, or it would be hard to make out.
  const scale = phone ? 0.6 : Math.min(1, size.width / width) || 0.5;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          Preview
          <select
            value={page}
            onChange={(event) => onPageChange(event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
          >
            {PREVIEW_PAGES.map(([path, label]) => (
              <option key={path} value={path}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={phone}
          onClick={() => setPhone((current) => !current)}
          className={`${BUTTON} ml-auto border! border-slate-300! text-slate-700`}
        >
          {phone ? (
            <Monitor aria-hidden="true" size={15} />
          ) : (
            <Smartphone aria-hidden="true" size={15} />
          )}
          {phone ? "Show desktop" : "Show phone"}
        </button>
      </div>
      <div ref={box} className="h-[clamp(200px,36vh,420px)] overflow-hidden">
        <div
          className="mx-auto h-full overflow-hidden rounded-md border border-slate-300"
          style={{ width: width * scale }}
        >
          <iframe
            ref={frame}
            key={page}
            src={page}
            title="Preview of the site"
            onLoad={send}
            style={{
              width,
              height: size.height / scale,
              border: 0,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function ColoursSection() {
  const [saved, setSaved] = useState<Colours | null>(null);
  const [draft, setDraft] = useState<Colours>({});
  const [page, setPage] = useState("/");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [headerHeight] = useState(
    () => document.querySelector<HTMLElement>(".header")?.offsetHeight ?? 0
  );

  useEffect(() => {
    let active = true;
    loadColours()
      .then((colours) => {
        if (!active) return;
        setSaved(colours);
        setDraft(colours);
      })
      // Saving without knowing what is there would overwrite it.
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const unsaved = saved !== null && !same(saved, draft);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    globalThis.addEventListener("beforeunload", warn);
    return () => globalThis.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  if (failed) {
    return (
      <p role="alert" className="text-red-700">
        The saved colours could not be loaded. Refresh the page to try again.
      </p>
    );
  }
  if (!saved) return <p className="text-slate-500">Loading colours…</p>;

  const change = (id: string, hex: string | null) => {
    setMessage("");
    setDraft((current) => {
      const next = { ...current };
      if (hex) next[id] = hex;
      else delete next[id];
      return next;
    });
  };

  const save = async () => {
    setBusy(true);
    setMessage("");
    try {
      await saveColours(draft);
      setSaved(draft);
      setMessage("Saved. Everyone sees these colours now.");
    } catch (error) {
      // api/index.ts rejects with a plain string.
      setMessage(
        typeof error === "string" ? error : "The colours could not be saved."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Stays in view while scrolling through the settings below. */}
      <div
        className="sticky z-30 flex flex-col gap-2 bg-slate-100 py-2"
        style={{ top: headerHeight }}
      >
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <button
            type="button"
            onClick={save}
            disabled={busy || !unsaved}
            className={`${BUTTON} bg-slate-900! text-white`}
          >
            {busy ? "Saving…" : "Save colours"}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(saved);
              setMessage("");
            }}
            disabled={busy || !unsaved}
            className={`${BUTTON} border! border-slate-300! text-slate-700`}
          >
            Undo changes
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                globalThis.confirm(
                  "Put every colour back to the original design? You still need to press Save."
                )
              ) {
                setDraft({});
                setMessage("");
              }
            }}
            disabled={busy || Object.keys(draft).length === 0}
            className={`${BUTTON} border! border-red-200! text-red-700`}
          >
            Reset all
          </button>
          <span role="status" className="text-sm text-slate-600">
            {message || (unsaved ? "Not saved yet." : "")}
          </span>
        </div>

        <Preview colours={draft} page={page} onPageChange={setPage} />
      </div>

      <div className="columns-1 gap-4 xl:columns-2">
        {COLOUR_GROUPS.map((group, index) => (
          <details
            key={group.name}
            open={index === 0}
            onToggle={(event) => {
              const target = GROUP_PAGES[group.name];
              if (event.currentTarget.open && index > 0 && target) {
                setPage(target);
              }
            }}
            className="mb-4 break-inside-avoid rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm"
          >
            <summary className="cursor-pointer text-base font-bold text-slate-900">
              {group.name}
            </summary>
            {group.hint && (
              <p className="!mb-1 !mt-2 !text-sm text-slate-500">
                {group.hint}
              </p>
            )}
            <div className="mt-2">
              {group.settings.map((item) => (
                <ColourRow
                  key={item.id}
                  setting={item}
                  colours={draft}
                  onChange={(hex) => change(item.id, hex)}
                />
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
