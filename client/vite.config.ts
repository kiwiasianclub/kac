import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// `npm run preview:live` shows local page changes using the live server's data.
const LIVE_API = "https://kiwiasianclub-api.fly.dev";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const target = mode === "live" ? LIVE_API : "http://localhost:3000";

  return {
    plugins: [
      react({
        babel: {
          plugins: [["babel-plugin-react-compiler"]],
        },
      }),
      tailwindcss(),
    ],
    server: {
      proxy: {
        "/api": { target, changeOrigin: true },
        "/auth": { target, changeOrigin: true },
      },
    },
  };
});
