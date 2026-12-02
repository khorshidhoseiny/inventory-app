import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/app/components/PageHeader";
import { PageSkeleton } from "@/app/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { AdminUsersPage } from "./AdminUsersPage";

export function AdminUsersRoute() {
	const { user, isPending } = useAuth();
	const { t } = useTranslation("adminUsers");
	const navigate = useNavigate();
	if (isPending) return <PageSkeleton />;
	if (user?.role !== "ADMIN" || user.status !== "active") return <div><PageHeader title={t("forbidden")} description={t("forbiddenDescription")} /><Button onClick={() => navigate("/stock", { replace: true })}>{t("back")}</Button></div>;
	return <AdminUsersPage key={user.id} actorId={user.id} />;
}
