import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download } from "lucide-react";

type ExportMenuProps = {
  count: number;
  disabled?: boolean;
  onExport: (format: "csv" | "xlsx") => void;
};

export default function ExportMenu({
  count,
  disabled = false,
  onExport,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpen(false);
      } else if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="admin-export" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        className="admin-export-button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <Download aria-hidden="true" className="admin-small-icon" />
        Export
        <ChevronDown aria-hidden="true" className="admin-small-icon" />
      </button>
      {open ? (
        <div className="admin-export-menu" role="menu">
          <p className="admin-export-count">
            {count} {count === 1 ? "member" : "members"}
          </p>
          {(
            [
              ["csv", "CSV (.csv)"],
              ["xlsx", "Excel / Google Sheets (.xlsx)"],
            ] as const
          ).map(([format, label]) => (
            <button
              className="admin-export-item"
              key={format}
              onClick={() => {
                onExport(format);
                setOpen(false);
              }}
              role="menuitem"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
