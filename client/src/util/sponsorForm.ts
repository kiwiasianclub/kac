// The values behind the add and edit sponsor forms.
import type { SponsorKind, SponsorLocation } from "./sponsors";

export interface SponsorFormValues {
  name: string;
  description: string;
  kind: SponsorKind | "";
  category: SponsorLocation;
  area: string;
}

// What still needs filling in, or the details ready to save.
export function readSponsorForm(values: SponsorFormValues) {
  const { name, description, kind, category, area } = values;
  if (!name.trim()) return { error: "Please enter the sponsor's name." };
  if (!description.trim()) return { error: "Please enter a description." };
  if (!kind) return { error: "Please choose a category." };
  if (!area.trim()) return { error: "Please choose an area." };
  return { sponsor: { name, description, kind, category, area } };
}
