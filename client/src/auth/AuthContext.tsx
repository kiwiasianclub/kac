import { createContext } from "react";
import type { GoogleUser } from "./AuthProvider";

export type Role = "guest" | "legacy" | "member" | "admin";

export interface AuthContextType {
  user: GoogleUser | null;
  hasAccount: boolean;
  loading: boolean;
  logout: () => void;
  refresh: () => Promise<void>;
  reload: () => Promise<void>;
  role: Role;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  hasAccount: false,
  loading: true,
  logout: () => {},
  refresh: async () => {},
  reload: async () => {},
  role: "guest",
});
