import api from "./index";

export function getCurrentUser() {
  const res = api.get("/auth/me");
  return res.then((res) => res.data);
}

// Email-and-password accounts. A failed request rejects with the server's
// message as a plain string (see api/index.ts).
export function registerWithPassword(email: string, password: string) {
  return api
    .post<{ ok: boolean; hasAccount: boolean }>("/auth/register", {
      email,
      password,
    })
    .then((res) => res.data);
}

export function loginWithPassword(email: string, password: string) {
  return api
    .post<{ ok: boolean; hasAccount: boolean }>("/auth/login", {
      email,
      password,
    })
    .then((res) => res.data);
}

// Emails a link to choose a new password. The answer is the same whether or
// not the address has an account.
export function requestPasswordReset(email: string) {
  return api.post<{ ok: boolean }>("/auth/forgot", { email });
}

export function resetPasswordWithToken(token: string, password: string) {
  return api.post<{ ok: boolean }>("/auth/reset", { token, password });
}
