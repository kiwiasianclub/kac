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
