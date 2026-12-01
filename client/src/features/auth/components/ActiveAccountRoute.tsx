import { Navigate, Outlet, useLocation } from "react-router";
import { PageSkeleton } from "@/app/components/PageSkeleton";
import { useAuth } from "../hooks/useAuth";

export function ActiveAccountRoute() {
	const location = useLocation();
	const { user, isPending } = useAuth();
	if (isPending) return <PageSkeleton />;
	if (!user)
		return <Navigate to="/login" replace state={{ from: location.pathname }} />;
	return <Outlet />;
}
