import FitText from "../FitText";
import "../../style/common.css";
import "../../style/image_block/ImageBlock.css";

import { Pencil, Trash2 } from "lucide-react";

import { deleteExec } from "../../api/execsApi";
import { useAuth } from "../../auth/useAuth";
import { useState, type ReactNode, type HTMLAttributes } from "react";
import { ImageBlock } from "../image_block/ImageBlock";
import execPlaceholder from "../../images/exec-placeholder.png";
import {
  photoPositionStyle,
  type PhotoPosition,
} from "../../util/photoPosition";

interface ExecProps {
  id: string;
  imageURL: string;
  displayName: string;
  execRole: string;
}

interface ExecCardProps {
  // From SortableList, for admins: makes the card draggable.
  rowProps?: HTMLAttributes<HTMLElement> & { className: string };
  controls?: ReactNode;
  onDelete: () => void;
  onOpen: () => void;
  onEdit: () => void;
}

const ExecCard: React.FC<ExecProps & ExecCardProps & PhotoPosition> = ({
  rowProps,
  controls,
  onDelete,
  onOpen,
  onEdit,
  id,
  imageURL,
  displayName,
  execRole,
  imageX,
  imageY,
  imageZoom,
}) => {
  const { role } = useAuth();
  const [deleting, setDeleting] = useState(false);

  return (
    <div
      {...rowProps}
      className={`executive-card ${rowProps?.className ?? ""}`.trim()}
    >
      <div className="executive-card__top z-10">
        <div className="executive-card__media image-block">
          <div className="executive-card__photo" onClick={onOpen}>
            <ImageBlock
              className="exec-photo"
              style={photoPositionStyle({ imageX, imageY, imageZoom })}
              pageKey={imageURL}
              alt={displayName}
              editable={false}
              fallbackSrc={execPlaceholder}
            />
          </div>
          {role === "admin" && (
            <button
              type="button"
              className="image-block__edit-btn"
              onClick={async () => {
                onEdit();
              }}
              title="Edit Executive"
            >
              <Pencil size={17} />
            </button>
          )}

          {role === "admin" && (
            <button
              type="button"
              className="image-block__delete-btn"
              onClick={async () => {
                setDeleting(true);
                try {
                  await deleteExec(id);
                  onDelete();
                } catch (err) {
                  console.error("Failed to delete executive:", err);
                } finally {
                  setDeleting(false);
                }
              }}
              title={deleting ? "Deleting..." : "Delete Executive"}
              disabled={deleting}
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>

        <div className="executive-card__identity" onClick={onOpen}>
          <p className="executive-card__role">{execRole}</p>
          <FitText
            as="h2"
            className="executive-card__name leading-[1.1]! max-w-[80%]"
            fitKey={displayName}
            minScale={0.5}
          >
            {displayName}
          </FitText>
        </div>

        {controls && <div className="executive-card__reorder">{controls}</div>}
      </div>
    </div>
  );
};

export default ExecCard;
