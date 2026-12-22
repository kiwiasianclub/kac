import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";

export type DropdownOption = {
  value: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
};

type FormDropdownProps = {
  id: string;
  value?: string;
  options: DropdownOption[];
  placeholder: string;
  onChange?: (value: string) => void;
  // Pick several: give the chosen values and a handler for the new list.
  values?: string[];
  onChangeValues?: (values: string[]) => void;
  invalid?: boolean;
  labelledBy: string;
};

export default function FormDropdown({
  id,
  value = "",
  options,
  placeholder,
  onChange,
  values,
  onChangeValues,
  invalid,
  labelledBy,
}: FormDropdownProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [openUp, setOpenUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const isMulti = !!values;
  const isChosen = (optionValue: string) =>
    isMulti ? values.includes(optionValue) : optionValue === value;
  const selected = isMulti
    ? options.find((option) => option.value === values[0])
    : options.find((option) => option.value === value);
  const SelectedIcon = isMulti ? undefined : selected?.icon;
  const chosenCount = isMulti
    ? options.filter((option) => values.includes(option.value)).length
    : 0;
  const triggerLabel = selected
    ? chosenCount > 1
      ? `${selected.label} +${chosenCount - 1}`
      : selected.label
    : "";
  const triggerTitle = isMulti
    ? options
        .filter((option) => values.includes(option.value))
        .map((option) => option.label)
        .join(", ")
    : undefined;

  const openList = () => {
    const box = rootRef.current?.getBoundingClientRect();
    const below = box ? window.innerHeight - box.bottom : 0;
    setOpenUp(!!box && below < 300 && box.top > below);
    setActive(
      Math.max(
        0,
        options.findIndex((o) => isChosen(o.value))
      )
    );
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (isMulti) {
      // Stays open so several can be ticked; kept in the list's own order.
      const next = new Set(values);
      if (!next.delete(option.value)) next.add(option.value);
      onChangeValues?.(
        options.filter((o) => next.has(o.value)).map((o) => o.value)
      );
      return;
    }
    onChange?.(option.value);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [open]);

  // Keep the highlighted option visible inside the list.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (!list || !item) return;
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    const bottom = item.offsetTop + item.offsetHeight;
    if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [open, active]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(active);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div className="join-dropdown" ref={rootRef}>
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelledBy}
        aria-invalid={invalid || undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        title={triggerTitle || undefined}
        className={`join-control join-dropdown-trigger${open ? " is-open" : ""}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={handleKeyDown}
      >
        {selected ? (
          <span className="join-dropdown-value">
            {SelectedIcon && <SelectedIcon aria-hidden="true" size={18} />}
            <span>{isMulti ? triggerLabel : selected.label}</span>
          </span>
        ) : (
          <span className="join-dropdown-placeholder">{placeholder}</span>
        )}
        <ChevronDown aria-hidden="true" className="join-chevron" size={18} />
      </button>

      {open && (
        <ul
          className={`join-dropdown-list${openUp ? " opens-up" : ""}`}
          id={listId}
          ref={listRef}
          role="listbox"
          aria-multiselectable={isMulti || undefined}
          aria-labelledby={labelledBy}
        >
          {options.map((option, index) => {
            const Icon = option.icon;
            const isSelected = isChosen(option.value);

            return (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={isSelected}
                className={`join-dropdown-option${index === active ? " is-active" : ""}`}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
              >
                {Icon && <Icon aria-hidden="true" size={18} />}
                <span className="join-dropdown-text">
                  {option.label}
                  {option.hint && <small>{option.hint}</small>}
                </span>
                {isSelected && <Check aria-hidden="true" size={16} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
