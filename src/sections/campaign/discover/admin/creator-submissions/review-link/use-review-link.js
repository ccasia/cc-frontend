import { enqueueSnackbar } from 'notistack';
import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import axiosInstance, { endpoints } from 'src/utils/axios';

export const reviewLinkSettingsKey = (campaignId) => ['review-link-settings', campaignId];

const linkUrl = (submissionId) => endpoints.submission.v4.reviewLink(submissionId);

// Get-or-create (rotates the token if the link was turned off); resolves to the state
const fetchOrCreateLink = async (submissionId) =>
  (await axiosInstance.post(linkUrl(submissionId))).data;

/**
 * Copies text produced by a promise. Safari only lets a click write to the clipboard
 * synchronously, so the pending text goes in as a ClipboardItem; elsewhere fall back to
 * writeText once it resolves.
 */
const copyPendingText = async (textPromise) => {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': textPromise.then((text) => new Blob([text], { type: 'text/plain' })),
        }),
      ]);
      return;
    } catch (error) {
      // Not allowed here (e.g. older Firefox): fall through to writeText. A failed fetch
      // rejects textPromise too, which the caller reports.
    }
  }
  await navigator.clipboard.writeText(await textPromise);
};

/** One click: get or create the submission's link and copy it. Call from a click handler. */
export function useCopyReviewLink(submissionId) {
  const queryClient = useQueryClient();
  const [copying, setCopying] = useState(false);

  const copy = useCallback(async () => {
    if (!submissionId || copying) return false;
    setCopying(true);

    const statePromise = fetchOrCreateLink(submissionId);
    try {
      await copyPendingText(statePromise.then((state) => state.link.url));
      queryClient.invalidateQueries({ queryKey: ['review-link-settings'] });
      enqueueSnackbar('Review link copied');
      return true;
    } catch (error) {
      // The link may exist even though the clipboard refused: keep the dialog in step
      const state = await statePromise.catch(() => null);
      if (state) queryClient.invalidateQueries({ queryKey: ['review-link-settings'] });
      enqueueSnackbar(
        state
          ? 'Could not copy automatically. Try the copy button again.'
          : error?.message || 'Could not create the review link',
        { variant: 'error' }
      );
      return false;
    } finally {
      setCopying(false);
    }
  }, [submissionId, copying, queryClient]);

  return { copy, copying };
}

export function useReviewLinkSettings(campaignId, enabled) {
  const queryClient = useQueryClient();
  const queryKey = reviewLinkSettingsKey(campaignId);
  const settingsUrl = endpoints.submission.v4.reviewLinkSettings(campaignId);

  const { data: state, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get(settingsUrl)).data,
    enabled: Boolean(campaignId) && enabled,
    retry: false,
  });

  const onSuccess = (next) => queryClient.setQueryData(queryKey, next);
  const onError = (err) =>
    enqueueSnackbar(err?.message || 'Something went wrong, please try again', { variant: 'error' });

  const update = useMutation({
    mutationFn: async (settings) => (await axiosInstance.patch(settingsUrl, settings)).data,
    onSuccess,
    onError,
  });

  const revoke = useMutation({
    mutationFn: async () =>
      (await axiosInstance.delete(endpoints.submission.v4.reviewLinks(campaignId))).data,
    onSuccess: (next) => {
      onSuccess(next);
      enqueueSnackbar('Review links turned off');
    },
    onError,
  });

  return { state, isPending, error, update, revoke };
}
