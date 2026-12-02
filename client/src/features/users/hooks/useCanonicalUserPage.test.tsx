import type { AdminUserPage, AdminUserQuery } from "@inventory/shared";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useCanonicalUserPage } from "./useCanonicalUserPage";

afterEach(cleanup);

test("only a settled response for the requested page can correct the URL", () => {
	const query: AdminUserQuery = { search: "", page: 5, limit: 10, sortBy: "createdAt", sortDir: "desc" };
	const data: AdminUserPage = { items: [], total: 12, page: 5, limit: 10 };
	const onChange = vi.fn();
	const { rerender, result } = renderHook(({ settled, response }) => useCanonicalUserPage(query, response, settled, onChange), { initialProps: { settled: false, response: data } });
	expect(onChange).not.toHaveBeenCalled();
	rerender({ settled: true, response: { ...data, page: 4 } });
	expect(onChange).not.toHaveBeenCalled();
	rerender({ settled: true, response: data });
	expect(result.current).toBe(true);
	expect(onChange).toHaveBeenCalledWith({ page: 2 }, true);
	expect(onChange).toHaveBeenCalledTimes(1);
});
