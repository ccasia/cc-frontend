import useSWR from 'swr';
import { useMemo } from 'react';

import { fetcher, endpoints } from 'src/utils/axios';

/**
 * Creators saved in the given shortlists (deduped server-side).
 * Pass an empty array to fetch creators across all of the admin's lists.
 */
const useGetSourcingListCreators = (listIds = [], { enabled = true } = {}) => {
  const url = enabled
    ? `${endpoints.sourcing.listCreators}?listIds=${encodeURIComponent(JSON.stringify(listIds))}`
    : null;

  const { data, isLoading, mutate, error } = useSWR(url, fetcher, {
    revalidateOnFocus: false,
  });

  return useMemo(
    () => ({
      creators: data?.data || [],
      isLoading,
      mutate,
      isError: error,
    }),
    [data, isLoading, mutate, error]
  );
};

export default useGetSourcingListCreators;
