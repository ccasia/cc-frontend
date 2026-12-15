import { useMemo } from 'react';
import useSWRInfinite from 'swr/infinite';

import { fetcher, endpoints } from 'src/utils/axios';

/**
 * Infinite search over Meta's Creator Discovery API (via our backend).
 * Pagination uses Graph API cursors: each page passes the previous page's
 * `paging.cursors.after` value.
 *
 * @param {Object} filters
 * @param {string}  [filters.query]           Free-text keyword search
 * @param {string}  [filters.username]        Exact username lookup (excludes other filters)
 * @param {string[]} [filters.countries]      Creator country ISO codes
 * @param {number}  [filters.minFollowers]    One of Meta's follower buckets
 * @param {number}  [filters.maxFollowers]    One of Meta's follower buckets
 * @param {string}  [filters.ageBucket]
 * @param {string}  [filters.gender]
 * @param {string[]} [filters.interests]      Meta interest categories
 * @param {string}  [filters.latestPostActivity]
 * @param {boolean} [filters.enabled]         Set false to pause fetching
 */
const buildSourcingCreatorsUrl = (filters = {}, after = '') => {
  const params = new URLSearchParams();

  if (filters.username) {
    params.set('username', filters.username);
  } else {
    if (filters.query) params.set('query', filters.query);
    if (filters.countries?.length) params.set('countries', JSON.stringify(filters.countries));
    if (filters.minFollowers != null) params.set('minFollowers', String(filters.minFollowers));
    if (filters.maxFollowers != null) params.set('maxFollowers', String(filters.maxFollowers));
    if (filters.ageBucket) params.set('ageBucket', filters.ageBucket);
    if (filters.gender) params.set('gender', filters.gender);
    if (filters.interests?.length) params.set('interests', JSON.stringify(filters.interests));
    if (filters.latestPostActivity) params.set('latestPostActivity', filters.latestPostActivity);
    if (filters.verified != null) params.set('verified', String(filters.verified));
    if (filters.excludeMessaged != null)
      params.set('excludeMessaged', String(filters.excludeMessaged));
  }

  if (after) params.set('after', after);
  params.set('limit', String(filters.limit || 25));

  return `${endpoints.sourcing.creators}?${params.toString()}`;
};

const useGetSourcingCreators = (filters = {}) => {
  const enabled = filters.enabled !== false;

  const getKey = useMemo(
    () => (pageIndex, previousPageData) => {
      if (!enabled) return null;
      if (pageIndex === 0) return buildSourcingCreatorsUrl(filters);

      const after = previousPageData?.paging?.cursors?.after;
      if (!after || !previousPageData?.paging?.next) return null;

      return buildSourcingCreatorsUrl(filters, after);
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

  const creators = useMemo(() => (data ? data.flatMap((page) => page?.data || []) : []), [data]);

  const lastPage = data?.[data.length - 1] || null;
  const isReachingEnd = Boolean(data && (!lastPage?.paging?.next || !lastPage?.paging?.cursors?.after));
  const isLoadingMore = Boolean(isValidating && data && typeof data[size - 1] === 'undefined');

  return useMemo(
    () => ({
      creators,
      isLoading,
      isLoadingMore,
      isValidating,
      isReachingEnd,
      size,
      setSize,
      mutate,
      isError: error,
      errorMessage: error?.message || error?.response?.data?.message,
    }),
    [creators, isLoading, isLoadingMore, isValidating, isReachingEnd, size, setSize, mutate, error]
  );
};

export default useGetSourcingCreators;
