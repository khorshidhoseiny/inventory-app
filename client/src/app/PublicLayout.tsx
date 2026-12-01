import { Outlet } from "react-router";
import { Header } from "./Header";

export function PublicLayout() {
	return <><Header /><Outlet /></>;
}
