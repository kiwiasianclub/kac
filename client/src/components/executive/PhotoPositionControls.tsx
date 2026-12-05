import { useEffect, useState, type CSSProperties } from "react";

import { getImageByTag } from "../../api/imageApi";
import "../../style/about.css";
import execPlaceholder from "../../images/exec-placeholder.png";
import {
  photoPositionStyle,
  readPhotoPosition,
} from "../../util/photoPosition";

type PositionField = "imageX" | "imageY" | "imageZoom";

// The shape of the box the photo sits in on the page.
export interface PhotoFrame {
  aspect: number;
  fit: string;
  position?: string; // CSS object-position the page uses now, e.g. "50% 0%"
}

interface PhotoPositionControlsProps {
  src?: string | null;
  frame?: PhotoFrame;
  round?: boolean;
  imageTag?: string;
  imageFile?: File | null;
  imageX: string;
  imageY: string;
  imageZoom: string;
  onChange: (field: PositionField, value: string) => void;
  disabled?: boolean;
}

const SLIDERS: Array<{
  field: PositionField;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  { field: "imageX", label: "Left / right", min: 0, max: 100, step: 1 },
  { field: "imageY", label: "Up / down", min: 0, max: 100, step: 1 },
  { field: "imageZoom", label: "Zoom", min: 1, max: 3, step: 0.05 },
];

export default function PhotoPositionControls({
  src,
  frame,
  round,
  imageTag,
  imageFile,
  imageX,
  imageY,
  imageZoom,
  onChange,
  disabled,
}: Readonly<PhotoPositionControlsProps>) {
  const [savedSrc, setSavedSrc] = useState<string | null>(null);
  const [fileSrc, setFileSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSavedSrc(null);

    if (imageTag) {
      getImageByTag(imageTag)
        .then((data) => {
          if (active) setSavedSrc(data?.signedUrl ?? null);
        })
        .catch(() => {
          // No saved photo, so the placeholder is shown.
        });
    }

    return () => {
      active = false;
    };
  }, [imageTag]);

  useEffect(() => {
    if (!imageFile) {
      setFileSrc(null);
      return;
    }

    const url = URL.createObjectURL(imageFile);
    setFileSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const position = { imageX, imageY, imageZoom };
  const { x, y, zoom } = readPhotoPosition(position);
  const current = { imageX: x, imageY: y, imageZoom: zoom };

  // "fill" means the frame simply takes the photo's own shape. "top" is a fixed
  // box with the photo at full width from the top.
  const natural = frame?.fit === "fill";
  const frameStyle: CSSProperties = {};
  if (frame) {
    frameStyle.background = "#ffffff";
    frameStyle.width = natural ? 200 : Math.min(200, 220 * frame.aspect);
    frameStyle.aspectRatio = natural ? "auto" : frame.aspect;
  }
  if (round) frameStyle.borderRadius = "9999px";

  let imageStyle: CSSProperties | undefined;
  if (natural || frame?.fit === "top") imageStyle = { height: "auto" };
  else if (frame) {
    imageStyle = { objectFit: frame.fit as CSSProperties["objectFit"] };
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-bold">Photo Position</h3>
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div
          className="exec-photo exec-photo-preview"
          style={{ ...photoPositionStyle(position), ...frameStyle }}
        >
          <img
            src={fileSrc ?? src ?? savedSrc ?? execPlaceholder}
            style={imageStyle}
            alt="Photo preview"
          />
        </div>

        <div className="flex flex-col gap-4 w-full">
          {SLIDERS.map(({ field, label, min, max, step }) => (
            <label key={field} className="flex flex-col gap-1">
              <span className="font-bold">{label}</span>
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={current[field]}
                disabled={disabled}
                onChange={(event) => onChange(field, event.target.value)}
                className="w-full cursor-pointer"
              />
            </label>
          ))}
          <p className="text-sm">
            If a slider does not move the photo, zoom in first.
          </p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onChange("imageX", "50");
              onChange("imageY", "50");
              onChange("imageZoom", "1");
            }}
            className="w-fit! cursor-pointer underline underline-offset-4"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
