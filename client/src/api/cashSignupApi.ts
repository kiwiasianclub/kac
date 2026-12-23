import api from "./index";

// A member who will pay in cash: their details wait for an admin to confirm.
export async function createCashSignup(details: object) {
  const response = await api.post<{ token: string; amountCents: number }>(
    "/users/signup/cash",
    details
  );
  return response.data;
}

export async function getCashSignupStatus() {
  const response = await api.get<{ status: "pending" | "confirmed" | "none" }>(
    "/users/signup/cash/status"
  );
  return response.data;
}

export type CashSignupPreview = {
  status: "pending" | "confirmed";
  kind: "signup" | "renewal";
  year?: number;
  name: string;
  email: string;
  university?: string;
  faculties: string[];
  amountCents: number;
  requestedAt: string;
  confirmedAt: string | null;
};

// Admin only.
export async function previewCashSignup(token: string) {
  const response = await api.get<CashSignupPreview>(
    `/users/signup/cash/${encodeURIComponent(token)}`
  );
  return response.data;
}

// Admin only.
export async function confirmCashSignup(token: string) {
  const response = await api.post(
    `/users/signup/cash/${encodeURIComponent(token)}/confirm`
  );
  return response.data;
}

// A member renewing in cash: their answers wait for an admin to confirm.
export async function createCashRenewal(details: object) {
  const response = await api.post<{ token: string; amountCents: number }>(
    "/users/me/renew/cash",
    { details }
  );
  return response.data;
}

export async function getCashRenewalStatus() {
  const response = await api.get<{ status: "pending" | "confirmed" | "none" }>(
    "/users/me/renew/cash/status"
  );
  return response.data;
}
