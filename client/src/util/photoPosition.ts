import type { CSSProperties } from "react";

// Where an exec's photo sits inside its frame. x and y are percentages,
// zoom is a multiplier. Execs saved before this existed have none of them.
export interface PhotoPosition {
  imageX?: number | string;
  imageY?: number | string;
  imageZoom?: number | string;
}

const clamp = (value: unknown, fallback: number, min: number, max: number) => {
  const parsed = value === "" || value == null ? Number.NaN : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

export const readPhotoPosition = (position: PhotoPosition) => ({
  x: clamp(position.imageX, 50, 0, 100),
  y: clamp(position.imageY, 50, 0, 100),
  zoom: clamp(position.imageZoom, 1, 1, 3),
});

export const photoPositionStyle = (position: PhotoPosition) => {
  const { x, y, zoom } = readPhotoPosition(position);

  return {
    "--photo-x": `${x}%`,
    "--photo-y": `${y}%`,
    "--photo-zoom": zoom,
  } as CSSProperties;
};

export interface PositionValues {
  imageX: string;
  imageY: string;
  imageZoom: string;
}

export const defaultPositionValues: PositionValues = {
  imageX: "50",
  imageY: "50",
  imageZoom: "1",
};

export const toPositionValues = (position: PhotoPosition): PositionValues => {
  const { x, y, zoom } = readPhotoPosition(position);
  return { imageX: String(x), imageY: String(y), imageZoom: String(zoom) };
};

export const isAdjusted = (position: PhotoPosition | null | undefined) =>
  position?.imageX != null ||
  position?.imageY != null ||
  position?.imageZoom != null;

// Style for an <img>. Undefined for photos nobody has adjusted, so they keep
// exactly the look they had before.
export const imagePositionStyle = (
  position: PhotoPosition | null | undefined
): CSSProperties | undefined => {
  if (!isAdjusted(position)) return undefined;
  const { x, y, zoom } = readPhotoPosition(position ?? {});

  return {
    objectPosition: `${x}% ${y}%`,
    transform: `scale(${zoom})`,
    transformOrigin: `${x}% ${y}%`,
  };
};
