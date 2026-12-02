import type { InvitationPage } from "@inventory/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router";
import { useAdminReadQuery } from "@/features/users/hooks/useAdminReadQuery";
import { fetchInvitations, invitationKeys, previewInvitation } from "../api";

export function useInvitationsQuery(actorId: string, page: number, limit: number) {
	return useAdminReadQuery<InvitationPage>({ queryKey: invitationKeys.list(actorId, page, limit), queryFn: ({ signal }) => fetchInvitations(page, limit, signal), refetchInterval: 15_000 });
}
export function useInvitationPreviewQuery() {
	const location = useLocation();
	const token = new URLSearchParams(location.hash.slice(1)).get("token") ?? "";
	const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
	const result = useQuery({ queryKey: invitationKeys.preview(location.key), queryFn: ({ signal }) => previewInvitation(token, signal), enabled: valid, gcTime: 0, retry: false, staleTime: 0 });
	return { ...result, token, valid, locationKey: location.key };
}
