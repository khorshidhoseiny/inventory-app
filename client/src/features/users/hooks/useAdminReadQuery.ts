import {
	useQuery,
	useQueryClient,
	type QueryFunction,
	type QueryKey,
	type UseQueryOptions,
} from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { sessionKey } from "@/lib/queryKeys";

export function isAccessError(error: unknown) {
	return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

type AdminReadOptions<T> = Omit<UseQueryOptions<T, Error, T, QueryKey>, "queryFn"> & {
	queryFn: QueryFunction<T, QueryKey>;
};

export function useAdminReadQuery<T>({ queryFn, ...options }: AdminReadOptions<T>) {
	const queryClient = useQueryClient();
	return useQuery<T, Error, T, QueryKey>({
		...options,
		queryFn: async (context) => {
			try {
				return await queryFn(context);
			} catch (error) {
				// A network authorization failure is handled at the request boundary,
				// not by every observer running an effect after rendering.
				if (!context.signal.aborted && isAccessError(error)) {
					void queryClient.invalidateQueries({ queryKey: sessionKey, exact: true }, { cancelRefetch: false });
				}
				throw error;
			}
		},
		gcTime: 0,
		staleTime: 0,
		retry: (count, error) => !isAccessError(error) && count < 1,
		refetchOnWindowFocus: true,
	});
}
