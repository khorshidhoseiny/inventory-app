import type { AdminUser } from "@inventory/shared";
import { MailCheck, MailX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

const variants = { active: "success", pending: "warning", rejected: "neutral", suspended: "destructive" } as const;

export function UserStatus({ user }: { user: AdminUser }) {
	const { t } = useTranslation("adminUsers");
	return <Badge variant={variants[user.status]}><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{user.status === "pending" && !user.emailVerifiedAt ? t("pendingEmail") : t(`statusLabel.${user.status}`)}</Badge>;
}

export function EmailVerification({ verified }: { verified: boolean }) {
	const { t } = useTranslation("adminUsers");
	const Icon = verified ? MailCheck : MailX;
	return <span className={`inline-flex items-center gap-1.5 text-xs ${verified ? "text-primary" : "text-muted-foreground"}`}><Icon aria-hidden="true" className="size-4" />{t(verified ? "verified" : "unverified")}</span>;
}
