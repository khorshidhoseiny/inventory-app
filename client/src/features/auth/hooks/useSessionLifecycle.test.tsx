import { StrictMode, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useSessionLifecycle } from "./useSessionLifecycle";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

test("StrictMode recreates the channel and never publishes to the closed instance", () => {
	const channels: FakeChannel[] = [];
	class FakeChannel {
		onmessage: ((event: MessageEvent) => void) | null = null;
		postMessage = vi.fn();
		close = vi.fn();
		constructor() { channels.push(this); }
	}
	vi.stubGlobal("BroadcastChannel", FakeChannel);
	const client = new QueryClient();
	const wrapper = ({ children }: { children: ReactNode }) => <StrictMode><QueryClientProvider client={client}>{children}</QueryClientProvider></StrictMode>;
	const { result, unmount } = renderHook(() => useSessionLifecycle(undefined), { wrapper });
	expect(channels).toHaveLength(2);
	expect(channels[0].close).toHaveBeenCalledTimes(1);
	result.current("signed-in");
	expect(channels[0].postMessage).not.toHaveBeenCalled();
	expect(channels[1].postMessage).toHaveBeenCalledWith("signed-in");
	unmount();
	expect(channels[1].close).toHaveBeenCalledTimes(1);
	client.clear();
});
