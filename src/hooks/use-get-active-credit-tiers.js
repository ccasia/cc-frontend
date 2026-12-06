import useSWR from 'swr';
import { useMemo } from 'react';

import { fetcher, endpoints } from 'src/utils/axios';

// Active tier ranges, readable by admins and clients. Master list rows use them to show a creator's
// live tier until approval saves one.
// `enabled: false` skips the request (e.g. the public approval sheet, which has no login).
const useGetActiveCreditTiers = ({ enabled = true } = {}) => {
  const { data, isLoading } = useSWR(enabled ? endpoints.creditTier.active : null, fetcher, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  });

  return useMemo(() => ({ tiers: data, isLoading }), [data, isLoading]);
};

export default useGetActiveCreditTiers;
