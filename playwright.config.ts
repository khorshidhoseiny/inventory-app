import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "e2e",
	workers: 1,
	use: {
		baseURL: "http://localhost:5173",
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
	},
	webServer: {
		command:
			"NODE_ENV=test EMAIL_TRANSPORT=memory MONGODB_URI=mongodb://127.0.0.1:27017/inventory_app_e2e?replicaSet=rs0\\&directConnection=true RATE_LIMIT_SECRET=playwright-registration-secret-32-chars SESSION_SECRET=playwright-session-secret-at-least-32-chars npx concurrently --kill-others -n api,web 'npm run dev -w server' 'npm run dev -w client -- --bypass-lock'",
		url: "http://localhost:5173",
		reuseExistingServer: !process.env.CI,
	},
});
