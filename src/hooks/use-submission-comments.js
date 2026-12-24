import useSWR from 'swr';
import { useMemo } from 'react';

import { fetcher, endpoints } from 'src/utils/axios';

// ----------------------------------------------------------------------

// includeDeleted: also return deleted comments, blanked, so a thread can show
// "Message deleted" in their place (they're left out otherwise)
// baseUrl: where to read them; defaults to the logged-in endpoint (the public review page
// passes its token endpoint)
export const useSubmissionComments = (
  submissionId,
  videoId,
  { includeDeleted = false, baseUrl } = {}
) => {
  const params = new URLSearchParams();
  if (videoId) params.set('videoId', videoId);
  if (includeDeleted) params.set('includeDeleted', '1');
  const query = params.toString();

  const base = baseUrl ?? (submissionId && endpoints.submission.v4.comments(submissionId));
  const url = submissionId ? `${base}${query ? `?${query}` : ''}` : null;

  const { data, isLoading, error, mutate } = useSWR(url, fetcher, {
    revalidateOnFocus: false,
  });

  return useMemo(
    () => ({
      comments: data || [],
      commentsLoading: isLoading,
      commentsError: error,
      commentsMutate: mutate,
    }),
    [data, isLoading, error, mutate]
  );
};
