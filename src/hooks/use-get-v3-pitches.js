import useSWR from 'swr';

import axiosInstance from 'src/utils/axios';

import { demoPitches, DEMO_CAMPAIGN_ID } from 'src/_mock/_demo-campaign';

const fetcher = (url) => axiosInstance.get(url).then((res) => res.data).catch((error) => {
    throw error;
  });

const noop = () => {};

// `enabled: false` skips the request (e.g. the public approval sheet, which has no login).
export default function useGetV3Pitches(campaignId = null, status = null, { enabled = true } = {}) {
  // Demo campaign: serve mocked pitches so the client master list shows the
  // reset state (PENDING_REVIEW for every creator) without falling back to
  // shortlisted rows, which force approved statuses.
  const isDemoCampaign = campaignId === DEMO_CAMPAIGN_ID;

  let url = '/api/pitch/v3';

  const params = new URLSearchParams();
  if (campaignId) params.append('campaignId', campaignId);
  if (status) params.append('status', status);

  if (params.toString()) {
    url += `?${params.toString()}`;
  }

  const { data, error, isLoading, mutate } = useSWR(isDemoCampaign || !enabled ? null : url, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    refreshInterval: (latest) =>
      Array.isArray(latest) && latest.some((pitch) => pitch?.pendingExtractionId) ? 2000 : 0,
  });

  if (isDemoCampaign) {
    return { pitches: demoPitches, isLoading: false, isError: undefined, mutate: noop };
  }

  return {
    pitches: data || [],
    isLoading,
    isError: error,
    mutate,
  };
}
