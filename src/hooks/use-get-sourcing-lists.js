import useSWR from 'swr';
import { useMemo } from 'react';

import { fetcher, endpoints } from 'src/utils/axios';

/** Sourcing shortlists owned by the signed-in admin. */
const useGetSourcingLists = () => {
  const { data, isLoading, mutate, error } = useSWR(endpoints.sourcing.lists, fetcher, {
    revalidateOnFocus: false,
  });

  return useMemo(
    () => ({
      lists: data || [],
      isLoading,
      mutate,
      isError: error,
    }),
    [data, isLoading, mutate, error]
  );
};

export default useGetSourcingLists;
