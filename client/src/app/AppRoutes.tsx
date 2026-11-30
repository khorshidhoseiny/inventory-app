import { Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";
import { ActiveAccountRoute } from "@/features/auth/components/ActiveAccountRoute";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { RegistrationStatusPage } from "@/features/auth/pages/RegistrationStatusPage";
import { VerifyEmailPage } from "@/features/auth/pages/VerifyEmailPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { OverviewPage } from "@/features/overview/pages/OverviewPage";
import { ApplicationShell } from "./ApplicationShell";

export function AppRoutes() {
	const { t } = useTranslation();
	return (
		<Routes>
			<Route path="/register" element={<RegisterPage />} />
			<Route path="/registration-status" element={<RegistrationStatusPage />} />
			<Route path="/verify-email" element={<VerifyEmailPage />} />
			<Route path="/login" element={<LoginPage />} />
			<Route element={<ApplicationShell />}>
				<Route index element={<OverviewPage />} />
				<Route element={<ActiveAccountRoute active={false} />}>
					<Route path="stock" element={<h1>{t("stock")}</h1>} />
				</Route>
				<Route path="*" element={<h1>{t("missing")}</h1>} />
			</Route>
		</Routes>
	);
}
