import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  getImageByTag,
  postImage,
  saveImagePosition,
} from "../../api/imageApi";
import PhotoPositionControls, {
  type PhotoFrame,
} from "../executive/PhotoPositionControls";
import {
  isAdjusted,
  toPositionValues,
  type PhotoPosition,
  type PositionValues,
} from "../../util/photoPosition";
import "../../style/image_block/UploadModal.css";

interface SavedImage extends PhotoPosition {
  signedUrl?: string | null;
}

interface UploadModalProps {
  onClose: () => void;
  onSuccess: () => void;
  tag?: string;
  title?: string;
  uploadImage?: (file: File) => Promise<unknown>;
  loadImage?: () => Promise<SavedImage>;
  savePosition?: (position: PositionValues) => Promise<unknown>;
  frame?: PhotoFrame;
  round?: boolean;
}

export function UploadModal({
  onClose,
  onSuccess,
  tag,
  title = "UPLOAD IMAGE",
  uploadImage,
  loadImage,
  savePosition,
  frame,
  round,
}: Readonly<UploadModalProps>) {
  const [file, setFile] = useState<File | null>(null);
  const [savedSrc, setSavedSrc] = useState<string | null>(null);
  // Sliders start where the photo currently sits on the page.
  const [start] = useState(() => {
    const [x, y] = frame?.position?.match(/-?[\d.]+(?=%)/g) ?? [];
    return toPositionValues({ imageX: x, imageY: y });
  });
  const [position, setPosition] = useState(start);
  const [moved, setMoved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileChosen = useRef(false);

  useEffect(() => {
    let active = true;
    const load = loadImage ?? (tag ? () => getImageByTag(tag) : null);

    load?.()
      .then((data: SavedImage) => {
        if (!active || !data?.signedUrl) return;
        setSavedSrc(data.signedUrl);
        if (!fileChosen.current && isAdjusted(data)) {
          setPosition(toPositionValues(data));
        }
      })
      .catch(() => {
        // Nothing saved yet; the popup still works for uploading.
      });

    return () => {
      active = false;
    };
  }, [tag, loadImage]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    fileChosen.current = true;
    setFile(selected);
    // A different photo starts from the page's default again.
    setPosition(start);
    setMoved(false);
    setError(null);
  };

  const handleSave = async () => {
    setUploading(true);
    setError(null);
    try {
      if (file) {
        if (uploadImage) {
          await uploadImage(file);
        } else if (tag) {
          await postImage(file, tag);
        } else {
          throw new Error("Upload target is missing");
        }
      }

      if (moved) {
        if (savePosition) {
          await savePosition(position);
        } else if (tag) {
          await saveImagePosition(tag, position);
        }
      }

      onSuccess();
    } catch (err) {
      if (typeof err === "string") setError(err);
      else setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const modal = (
    <div
      className="upload-modal__overlay"
      onClick={(e) => {
        // The popup can sit inside a link, so keep clicks from reaching it.
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="upload-modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>

        <label className="upload-modal__dropzone">
          <span>{file ? file.name : "Click to choose a new photo"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
        </label>

        {(file || savedSrc) && (
          <PhotoPositionControls
            src={savedSrc}
            imageFile={file}
            frame={frame}
            round={round}
            {...position}
            onChange={(field, value) => {
              setPosition((current) => ({ ...current, [field]: value }));
              setMoved(true);
            }}
            disabled={uploading}
          />
        )}

        {error && <p className="upload-modal__error">{error}</p>}

        <div className="upload-modal__actions">
          <button
            className="upload-modal__btn-upload"
            onClick={handleSave}
            disabled={(!file && !moved) || uploading}
          >
            {uploading ? "SAVING..." : file ? "UPLOAD" : "SAVE"}
          </button>
          <button
            className="upload-modal__btn-cancel"
            onClick={onClose}
            disabled={uploading}
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
