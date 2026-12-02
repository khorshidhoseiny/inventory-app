import type { UserPageSize } from "@inventory/shared";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { selectClass } from "./UserFiltersBar";

export function UsersPagination({ page, limit, data, busy, onPage, onLimit }: {
	page: number;
	limit: UserPageSize;
	data?: { items: readonly unknown[]; total: number; page: number; limit: number };
	busy: boolean;
	onPage: (page: number) => void;
	onLimit: (limit: UserPageSize) => void;
}) {
	const { t, i18n } = useTranslation("adminUsers");
	const number = new Intl.NumberFormat(i18n.language === "fa" ? "fa-IR" : "en-US");
	const count = Math.max(1, Math.ceil((data?.total ?? 0) / limit));
	const start = data?.items.length ? (data.page - 1) * data.limit + 1 : 0;
	const end = data?.items.length ? start + data.items.length - 1 : 0;
	const controls = [
		{ key: "firstPage", icon: ChevronFirst, target: 1, disabled: page <= 1 },
		{ key: "previousPage", icon: ChevronLeft, target: page - 1, disabled: page <= 1 },
		{ key: "nextPage", icon: ChevronRight, target: page + 1, disabled: page >= count },
		{ key: "lastPage", icon: ChevronLast, target: count, disabled: page >= count },
	] as const;
	return <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
		<p className="text-xs text-muted-foreground" aria-live="polite">{data && t("range", { start: number.format(start), end: number.format(end), total: number.format(data.total) })}</p>
		<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs text-muted-foreground">{t("rowsPerPage")}<select className={`${selectClass} h-9`} value={limit} onChange={(event) => onLimit(Number(event.target.value) as UserPageSize)}>{([10, 20, 50] as const).map((size) => <option value={size} key={size}>{number.format(size)}</option>)}</select></label></div>
		<div className="flex flex-wrap items-center gap-1"><span className="me-2 text-xs text-muted-foreground">{t("page", { page: number.format(page), count: number.format(count) })}</span>{controls.map(({ key, icon: Icon, target, disabled }) => <Button key={key} aria-label={t(key)} title={t(key)} disabled={busy || disabled || !data} className="inline-flex size-8 items-center justify-center p-0" onClick={() => onPage(target)}><Icon aria-hidden="true" className="size-4 rtl:rotate-180" /></Button>)}</div>
	</div>;
}
