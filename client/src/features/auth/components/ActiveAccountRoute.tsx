import { Navigate, Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "../hooks/useAuth";

export function ActiveAccountRoute() {
	const { t } = useTranslation();
	const location = useLocation();
	const { user, isPending } = useAuth();
	if (isPending) return <p role="status">{t("sessionLoading")}</p>;
	if (!user)
		return <Navigate to="/login" replace state={{ from: location.pathname }} />;
	return <Outlet />;
}
