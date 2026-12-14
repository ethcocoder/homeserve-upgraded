import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      allowedHosts: ["5173-i8ixyq9ovwfzny7cuz84t-5b5b27c2.us5.manus.computer"],
      proxy: { "/api": env.VITE_PROXY_TARGET || "http://localhost:4000" },
    },
  };
});
