import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useDebouncedValue } from "./useDebouncedValue";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

test("settles the latest value only after 300 ms and cancels obsolete timers", () => {
	vi.useFakeTimers();
	const { result, rerender, unmount } = renderHook(({ value }) => useDebouncedValue(value, 300), { initialProps: { value: "" } });
	rerender({ value: "a" });
	act(() => { vi.advanceTimersByTime(200); });
	rerender({ value: "ab" });
	act(() => { vi.advanceTimersByTime(299); });
	expect(result.current).toBe("");
	act(() => { vi.advanceTimersByTime(1); });
	expect(result.current).toBe("ab");
	rerender({ value: "abc" });
	unmount();
	expect(vi.getTimerCount()).toBe(0);
});
