import {
  Fragment,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { moveItem } from "../util/reorder";
import "../style/sortable.css";

type RowHelpers = {
  // Spread these onto the row's own element.
  rowProps: Pick<
    HTMLAttributes<HTMLElement>,
    "draggable" | "onDragStart" | "onDragOver" | "onDrop" | "onDragEnd"
  > & { className: string };
  // The grip and the up/down arrows. Empty when reordering is off.
  controls: ReactNode;
};

type Props<T> = {
  items: T[];
  getKey: (item: T, index: number) => string;
  onReorder: (next: T[], from: number, to: number) => void;
  renderItem: (item: T, index: number, helpers: RowHelpers) => ReactNode;
  disabled?: boolean;
};

// Lets people reorder a list by dragging the grip, or with the arrows
// (touch screens usually cannot drag).
export default function SortableList<T>({
  items,
  getKey,
  onReorder,
  renderItem,
  disabled = false,
}: Readonly<Props<T>>) {
  // A row only becomes draggable while its grip is held, so text in the row
  // can still be selected.
  const [armed, setArmed] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const finish = () => {
    setArmed(null);
    setDragging(null);
    setOver(null);
  };

  const move = (from: number, to: number) => {
    if (disabled) return;
    onReorder(moveItem(items, from, to), from, to);
  };

  return (
    <>
      {items.map((item, index) => {
        const isOver =
          over === index && dragging !== null && dragging !== index;
        const classes = [
          "sortable-row",
          dragging === index ? "is-dragging" : "",
          isOver && dragging !== null && dragging < index ? "drop-after" : "",
          isOver && dragging !== null && dragging > index ? "drop-before" : "",
        ]
          .filter(Boolean)
          .join(" ");

        const rowProps: RowHelpers["rowProps"] = {
          draggable: !disabled && armed === index,
          className: classes,
          onDragStart: (event: DragEvent<HTMLElement>) => {
            event.dataTransfer.effectAllowed = "move";
            // Firefox will not start a drag without some data.
            event.dataTransfer.setData("text/plain", String(index));
            setDragging(index);
          },
          onDragOver: (event: DragEvent<HTMLElement>) => {
            if (dragging === null) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOver(index);
          },
          onDrop: (event: DragEvent<HTMLElement>) => {
            if (dragging === null) return;
            event.preventDefault();
            const from = dragging;
            finish();
            move(from, index);
          },
          onDragEnd: finish,
        };

        const controls = disabled ? null : (
          <span className="sortable-controls">
            <button
              type="button"
              className="sortable-arrow"
              aria-label="Move up"
              title="Move up"
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ChevronUp aria-hidden="true" size={16} />
            </button>
            <button
              type="button"
              className="sortable-arrow"
              aria-label="Move down"
              title="Move down"
              disabled={index === items.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <ChevronDown aria-hidden="true" size={16} />
            </button>
            <span
              className="sortable-grip"
              role="img"
              aria-label="Drag to reorder"
              title="Drag to reorder"
              onPointerDown={() => setArmed(index)}
              onPointerUp={() => setArmed(null)}
              onPointerCancel={() => setArmed(null)}
            >
              <GripVertical aria-hidden="true" size={18} />
            </span>
          </span>
        );

        return (
          <Fragment key={getKey(item, index)}>
            {renderItem(item, index, { rowProps, controls })}
          </Fragment>
        );
      })}
    </>
  );
}
