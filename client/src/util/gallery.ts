export type GalleryImage = {
  id: string;
  originalName?: string;
  signedUrl: string;
  smallUrl?: string;
  uploadedAt?: string;
  width?: number | null;
  height?: number | null;
};

export const downloadUrl = (id: string) => `/api/images/${id}/download`;
