import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "e2e",
	use: {
		baseURL: "http://localhost:5173",
		launchOptions: { executablePath: process.env.CHROMIUM_PATH },
	},
	webServer: {
		command:
			"NODE_ENV=test EMAIL_TRANSPORT=memory RATE_LIMIT_SECRET=playwright-registration-secret-32-chars npm run dev",
		url: "http://localhost:5173",
		reuseExistingServer: !process.env.CI,
	},
});
