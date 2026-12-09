import { useQuery } from '@tanstack/react-query';

import axiosInstance, { endpoints } from 'src/utils/axios';

export const submissionReviewKey = (token) => ['submission-review', token];

/**
 * The public review payload: { submission, visible, campaign, link, permissions, reviewer }.
 * Errors come back as the response body (see utils/axios): { message, passphraseRequired? }.
 */
export default function useSubmissionReview(token) {
  return useQuery({
    queryKey: submissionReviewKey(token),
    queryFn: async () => (await axiosInstance.get(endpoints.submissionReview.get(token))).data,
    enabled: Boolean(token),
    // 401 (passphrase) / 404 / 410 won't change by retrying
    retry: false,
    refetchOnWindowFocus: true,
  });
}
