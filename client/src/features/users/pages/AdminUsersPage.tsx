import { InviteStaffDialog } from "@/features/invitations/components/InvitationDialogs";
import { useDialogSelection } from "@/lib/hooks/useDialogSelection";
import { InvitationsPanel } from "@/features/invitations/components/InvitationsPanel";
import { Toaster } from "sonner";
import { useUserActionDialog } from "../hooks/useUserActionDialog";
import { UserActionDialog } from "../components/UserActionDialog";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/app/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useMinuteClock } from "@/lib/hooks/useMinuteClock";
import { UserDetailsSheet } from "../components/UserDetailsSheet";
import {
  UserStatistics,
  type SummaryFilter,
} from "../components/UserStatistics";
import { UsersDataTable } from "../components/UsersDataTable";
import { useUserSummaryQuery } from "../hooks/useUserQueries";
import { useUserDetails } from "../hooks/useUserDetails";
import { useUserFilters } from "../hooks/useUserFilters";
import type { UserTab } from "../hooks/userFilters";

export function AdminUsersPage({ actorId }: { actorId: string }) {
  const { t, i18n } = useTranslation("adminUsers");
  const { t: ti } = useTranslation("invitations");
  const invite = useDialogSelection<true>();
  const { tab, query, searchInput, update, selectTab, selectSummary, reset } =
    useUserFilters();
  const details = useUserDetails();
  const action = useUserActionDialog();
  const now = useMinuteClock();
  const summary = useUserSummaryQuery(actorId);
  function selectView(next: UserTab) {
    if (next === tab) return;
    details.close();
    selectTab(next);
  }
  function selectCard(filter: SummaryFilter) {
    details.close();
    selectSummary(filter);
  }
  const count =
    summary.data && !summary.isError
      ? new Intl.NumberFormat(
          i18n.language === "fa" ? "fa-IR" : "en-US",
        ).format(summary.data.pendingReview)
      : null;
  const tabClass = (active: boolean) =>
    cn(
      "inline-flex items-center gap-2 rounded-none border-0 border-b-2 bg-transparent px-3 py-3 text-muted-foreground aria-pressed:bg-transparent aria-pressed:text-primary hover:text-foreground",
      active ? "border-primary font-bold text-primary" : "border-transparent",
    );
  return (
    <div className="min-w-0 space-y-6">
      <Toaster
        dir={i18n.dir()}
        position="bottom-center"
        toastOptions={{
          classNames: {
            toast: "!bg-card !text-card-foreground !border-border",
          },
        }}
      />
      <div
        ref={invite.anchor}
        tabIndex={-1}
        className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={t("title")} description={t("description")} />
        <Button
          variant="primary"
          onClick={(event) => invite.open(true, event.currentTarget)}>
          {ti("invite")}
        </Button>
      </div>
      <UserStatistics
        summary={summary.data}
        error={summary.error}
        onRetry={() => void summary.refetch()}
        tab={tab}
        filters={query}
        onSelect={selectCard}
      />
      <div
        ref={details.tabAnchor}
        tabIndex={-1}
        role="group"
        aria-label={t("views")}
        className="flex flex-wrap items-center gap-1 border-b sm:gap-3">
        <Button
          variant="tab"
          className={tabClass(tab === "users")}
          aria-pressed={tab === "users"}
          onClick={() => selectView("users")}>
          {t("allUsers")}
        </Button>
        <Button
          variant="tab"
          className={tabClass(tab === "review")}
          aria-pressed={tab === "review"}
          onClick={() => selectView("review")}>
          {t("review")}
          {count !== null ? (
            <Badge>{count}</Badge>
          ) : summary.isPending ? (
            <Skeleton className="h-4 w-6 rounded-full" />
          ) : null}
        </Button>
        <Button
          variant="tab"
          className={tabClass(tab === "invitations")}
          aria-pressed={tab === "invitations"}
          onClick={() => selectView("invitations")}>
          {t("invitations")}
        </Button>
      </div>
      {/* Remount on tab changes: never show previous All Users rows in Review Queue. */}
      <div ref={action.anchor} tabIndex={-1}>
        {tab === "invitations" ? (
          <InvitationsPanel
            actorId={actorId}
            page={query.page}
            limit={query.limit}
            onPage={(page) => update({ page })}
            onLimit={(limit) => update({ limit, page: 1 })}
          />
        ) : (
          <UsersDataTable
            onAction={action.open}
            key={tab}
            actorId={actorId}
            query={query}
            tab={tab}
            now={now}
            onChange={update}
            onReset={reset}
            searchInput={searchInput}
            onDetails={details.open}
          />
        )}
      </div>
      {invite.selection && (
        <InviteStaffDialog
          actorId={actorId}
          onClose={invite.close}
          restoreFocus={invite.restoreFocus}
        />
      )}
      {action.selection && (
        <UserActionDialog
          actorId={actorId}
          selection={action.selection}
          onClose={action.close}
          restoreFocus={action.restoreFocus}
        />
      )}
      {details.selectedId && (
        <UserDetailsSheet
          key={details.selectedId}
          actorId={actorId}
          id={details.selectedId}
          onClose={details.close}
          now={now}
          restoreFocus={details.restoreFocus}
        />
      )}
    </div>
  );
}
