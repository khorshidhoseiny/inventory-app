import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
	const config = loadEnv(mode, "../server", "PORT");
	const port = process.env.PORT ?? config.PORT ?? "3000";
	return {
		resolve: {
			alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
		},
		plugins: [react(), tailwind()],
		server: {
			port: 5173,
			strictPort: true,
			proxy: { "/api/v1": `http://127.0.0.1:${port}` },
		},
	};
});
