import api from "./index";

/** A font file an admin uploaded. */
export interface CustomFont {
  id: string;
  name: string;
  format: "woff2" | "woff" | "truetype" | "opentype";
  size: number;
}

export function getCustomFonts(): Promise<CustomFont[]> {
  return api.get("/fonts").then((response) => response.data);
}

export function uploadCustomFont(
  file: File,
  name: string
): Promise<CustomFont> {
  const formData = new FormData();
  formData.append("name", name);
  formData.append("font", file);
  return api.post("/fonts", formData).then((response) => response.data);
}

export function deleteCustomFont(id: string) {
  return api.delete(`/fonts/${id}`).then((response) => response.data);
}
