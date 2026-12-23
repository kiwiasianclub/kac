import api from "./index";

export async function fetchCurrentMember() {
  const response = await api.get(`/users/me`);
  return response.data;
}

export async function updateCurrentMember(member: object) {
  const response = await api.put("/users/me", member);
  return response.data;
}

// Fills in a missing student ID / UPI. Anything already saved is kept.
export async function addMissingIds(ids: { studentId?: string; upi?: string }) {
  const response = await api.patch("/users/me/ids", ids);
  return response.data;
}

// The answers on the renew page, as the sign-up form sends them.
export type RenewalDetails = Record<string, unknown>;

// Asks the server whether the answers will be accepted, before any payment.
export async function checkRenewalDetails(details: RenewalDetails) {
  const response = await api.post("/users/me/renew/check", { details });
  return response.data;
}

// Leave the payment out for a member on the free list.
export async function renewCurrentMembership(
  paymentIntentId?: string,
  details?: RenewalDetails
) {
  const response = await api.post("/users/me/renew", {
    paymentIntentId,
    details,
  });
  return response.data;
}

export async function fetchMembers() {
  const response = await api.get("/users");
  return response.data;
}

export async function updateMember(id: string, member: object) {
  const response = await api.put(`/users/${id}`, member);
  return response.data;
}

export async function deleteMember(id: string) {
  const response = await api.delete(`/users/${id}`);
  return response.data;
}
