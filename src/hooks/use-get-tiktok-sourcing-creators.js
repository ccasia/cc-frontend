import { useMemo } from 'react';
import useSWRInfinite from 'swr/infinite';

import { fetcher, endpoints } from 'src/utils/axios';

/**
 * Infinite search over TikTok One's Discover API (via our backend).
 * Pages are numbered; each "Load more" spends one Discover call (50/day on Basic),
 * unless the backend serves that exact search from its 6-hour cache.
 */
const ARRAY_KEYS = ['countries', 'contentLabelIds', 'flags'];
const SCALAR_KEYS = [
  'keyword',
  'minFollowers',
  'maxFollowers',
  'minMedianViews',
  'minEngagementRate',
  'maxCreatorPrice',
  'followerAge',
  'followerGenderRatio',
  'sortField',
];

const buildUrl = (filters, page) => {
  const params = new URLSearchParams();

  if (filters.handle) {
    params.set('handle', filters.handle);
  } else {
    ARRAY_KEYS.forEach((key) => {
      if (filters[key]?.length) params.set(key, JSON.stringify(filters[key]));
    });
    SCALAR_KEYS.forEach((key) => {
      if (filters[key] !== '' && filters[key] != null) params.set(key, String(filters[key]));
    });
    params.set('page', String(page));
  }

  return `${endpoints.sourcing.tiktokCreators}?${params.toString()}`;
};

const useGetTikTokSourcingCreators = (filters = {}) => {
  const enabled =
    filters.enabled !== false && (Boolean(filters.handle) || filters.countries?.length > 0);

  const getKey = useMemo(
    () => (pageIndex, previousPageData) => {
      if (!enabled) return null;
      if (pageIndex > 0) {
        const info = previousPageData?.pageInfo;
        if (!info || info.page >= info.total_page) return null;
      }
      return buildUrl(filters, pageIndex + 1);
    },
    [filters, enabled]
  );

  const { data, isLoading, isValidating, size, setSize, mutate, error } = useSWRInfinite(
    getKey,
    fetcher,
    {
      revalidateFirstPage: false,
      revalidateOnFocus: false,
      keepPreviousData: true,
      shouldRetryOnError: false,
    }
  );

  // Pages are cached separately on the backend, so a creator can repeat across pages.
  const creators = useMemo(() => {
    const seen = new Set();
    return (data || [])
      .flatMap((page) => page?.data || [])
      .filter((creator) => {
        if (seen.has(creator.sourcedCreatorId)) return false;
        seen.add(creator.sourcedCreatorId);
        return true;
      });
  }, [data]);
  const lastPage = data?.[data.length - 1];
  const info = lastPage?.pageInfo;

  return useMemo(
    () => ({
      creators,
      totalNumber: data?.[0]?.pageInfo?.total_number ?? null,
      servedFromCache: Boolean(lastPage?.servedFromCache),
      isLoading,
      isLoadingMore: Boolean(isValidating && data && typeof data[size - 1] === 'undefined'),
      isReachingEnd: Boolean(data && (!info || info.page >= info.total_page)),
      size,
      setSize,
      mutate,
      isError: error,
      errorMessage: error?.message || error?.response?.data?.message,
    }),
    [creators, data, lastPage, info, isLoading, isValidating, size, setSize, mutate, error]
  );
};

export default useGetTikTokSourcingCreators;
