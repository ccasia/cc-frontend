import useSWR from 'swr';

import { fetcher } from 'src/utils/axios';

import { useViewerSource } from '../viewer-source';

// Shared key, so saving a caption can refresh the history (and the "edited" tag) right away
export const captionHistoryKey = (submissionId) =>
  submissionId ? `/api/submissions/v4/${submissionId}/caption-history` : null;

// Every saved version of a submission's caption (creator + admin edits), newest first.
// Admins only: the review-link page has no access to it.
export default function useCaptionHistory(submissionId) {
  const { adminReview } = useViewerSource().useCapabilities();
  const { data, isLoading } = useSWR(adminReview ? captionHistoryKey(submissionId) : null, fetcher, {
    revalidateOnFocus: false,
  });

  return { captionHistory: data?.history || [], captionHistoryLoading: isLoading };
}

// The admin edit behind the current caption, if an admin changed what the creator wrote
export const getAdminCaptionEdit = (captionHistory, caption) => {
  const latest = captionHistory[0];
  if (latest?.authorType !== 'admin') return null;
  return (latest.caption || '').trim() === (caption || '').trim() ? latest : null;
};
