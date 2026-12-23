import api from "./index";
import { getData } from "./earlyData";
import type { Sponsor } from "../util/sponsors";

type SponsorFields = Omit<Sponsor, "_id">;

export function getSponsors() {
  return getData<Sponsor[]>("/sponsors");
}

export function createSponsor(sponsor: SponsorFields) {
  const res = api.post("/sponsors", sponsor);
  return res.then((response) => response.data);
}

export function updateSponsor(id: string, sponsor: Partial<SponsorFields>) {
  const res = api.put(`/sponsors/${id}`, sponsor);
  return res.then((response) => response.data);
}

export function deleteSponsor(id: string) {
  const res = api.delete(`/sponsors/${id}`);
  return res.then((response) => response.data);
}
