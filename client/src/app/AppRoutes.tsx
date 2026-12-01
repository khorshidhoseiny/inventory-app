import { useEffect } from "react";
import { Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";
import { ActiveAccountRoute } from "@/features/auth/components/ActiveAccountRoute";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { RegistrationStatusPage } from "@/features/auth/pages/RegistrationStatusPage";
import { VerifyEmailPage } from "@/features/auth/pages/VerifyEmailPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { OverviewPage } from "@/features/overview/pages/OverviewPage";
import { ApplicationShell } from "./ApplicationShell";
import { PublicLayout } from "./PublicLayout";
import { PageHeader } from "./components/PageHeader";

export function AppRoutes() {
	const { t } = useTranslation();
	useEffect(() => {
		document.title = t("app");
	}, [t]);
	return (
		<Routes>
			<Route element={<PublicLayout />}>
				<Route path="/register" element={<RegisterPage />} />
				<Route path="/registration-status" element={<RegistrationStatusPage />} />
				<Route path="/verify-email" element={<VerifyEmailPage />} />
				<Route path="/login" element={<LoginPage />} />
			</Route>
			<Route element={<ApplicationShell />}>
				<Route index element={<OverviewPage />} />
				<Route element={<ActiveAccountRoute />}>
					<Route path="stock" element={<PageHeader title={t("stock")} />} />
				</Route>
				<Route path="*" element={<PageHeader title={t("missing")} />} />
			</Route>
		</Routes>
	);
}
