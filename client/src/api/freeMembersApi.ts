import api from "./index";

export type FreeMemberStatus = "not-joined" | "member" | "expired";

export type FreeMember = {
  id: string;
  email: string;
  note: string;
  createdAt: string;
  status: FreeMemberStatus;
  memberName: string | null;
};

export type AddFreeMembersResult = {
  added: number;
  alreadyListed: number;
  invalid: string[];
};

export async function getFreeMembers(): Promise<FreeMember[]> {
  const res = await api.get("/free-members");
  return res.data;
}

// `emails` can be several addresses separated by spaces, commas or lines.
export async function addFreeMembers(
  emails: string,
  note: string
): Promise<AddFreeMembersResult> {
  const res = await api.post("/free-members", { emails, note });
  return res.data;
}

export async function removeFreeMember(id: string) {
  const res = await api.delete(`/free-members/${id}`);
  return res.data;
}
