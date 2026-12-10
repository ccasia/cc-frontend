import { enqueueSnackbar } from 'notistack';
import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import axiosInstance, { endpoints } from 'src/utils/axios';

/**
 * CS side of submission review links (public page: src/sections/submission-review).
 * One link per submission: copying again gives the same URL; after it's turned off, copying
 * makes a new one (the old URL stays dead). Settings are per creator in the campaign, shared by
 * all of their links.
 *
 * State shape, per submission:
 *   link: { url (null once turned off), createdAt, updatedAt, revokedAt } | null (none yet)
 *   settings: { allowComments, allowApprovals, hasPassphrase, passphrase } (the creator's)
 *   activeLinks: how many of the creator's links are live
 */

export const reviewLinkKey = (submissionId) => ['submission-review-link', submissionId];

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
      queryClient.setQueryData(reviewLinkKey(submissionId), await statePromise);
      enqueueSnackbar('Review link copied');
      return true;
    } catch (error) {
      // The link may exist even though the clipboard refused: keep the dialog in step
      const state = await statePromise.catch(() => null);
      if (state) queryClient.setQueryData(reviewLinkKey(submissionId), state);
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

/**
 * The creator's settings (reached through one of their submissions), for the settings dialog.
 * `enabled` while the dialog is open. Changes apply to every link of that creator, so other
 * submissions' cached state is dropped after each one.
 */
export function useReviewLinkSettings(submissionId, enabled) {
  const queryClient = useQueryClient();
  const queryKey = reviewLinkKey(submissionId);

  const { data: state, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get(linkUrl(submissionId))).data,
    enabled: Boolean(submissionId) && enabled,
    retry: false,
  });

  const onSuccess = (next) => {
    queryClient.setQueryData(queryKey, next);
    // The creator's other submissions share these settings: refetch them when next needed
    queryClient.removeQueries({
      queryKey: ['submission-review-link'],
      predicate: (query) => query.queryKey[1] !== submissionId,
    });
  };
  const onError = (err) =>
    enqueueSnackbar(err?.message || 'Something went wrong, please try again', { variant: 'error' });

  // { allowComments?, allowApprovals?, passphrase?: string | null }
  const update = useMutation({
    mutationFn: async (settings) =>
      (await axiosInstance.patch(linkUrl(submissionId), settings)).data,
    onSuccess,
    onError,
  });

  const revoke = useMutation({
    mutationFn: async () => (await axiosInstance.delete(linkUrl(submissionId))).data,
    onSuccess: (next) => {
      onSuccess(next);
      enqueueSnackbar('Review links turned off');
    },
    onError,
  });

  return { state, isPending, error, update, revoke };
}
