import { useTranslation } from "react-i18next";
export function LoginPage() {
	const { t } = useTranslation();
	return (
		<div className="auth-page">
			<h1>{t("login.comingSoon")}</h1>
		</div>
	);
}
