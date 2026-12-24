import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  define: {
    "import.meta.env.LOCAL_TEAM_PREVIEW": JSON.stringify(
      process.env.API_PROXY === "http://127.0.0.1:8082",
    ),
  },
  server: {
    proxy: { "/api": process.env.API_PROXY || "http://127.0.0.1:8080" },
  },
  test: { environment: "jsdom" },
});
