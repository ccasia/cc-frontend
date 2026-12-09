import { enqueueSnackbar } from 'notistack';
import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import axiosInstance, { endpoints } from 'src/utils/axios';

/**
 * CS side of submission review links (public page: src/sections/submission-review).
 * One link per submission: copying again gives the same URL; after it's turned off, copying
 * makes a new one (the old URL stays dead).
 *
 * Link shape: { url (null once turned off), createdAt, updatedAt, revokedAt,
 *               allowComments, allowApprovals, hasPassphrase } — or null when none exists.
 */

export const reviewLinkKey = (submissionId) => ['submission-review-link', submissionId];

const linkUrl = (submissionId) => endpoints.submission.v4.reviewLink(submissionId);

// Get-or-create (rotates the token if the link was turned off)
const fetchOrCreateLink = async (submissionId) =>
  (await axiosInstance.post(linkUrl(submissionId))).data.link;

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

    const linkPromise = fetchOrCreateLink(submissionId);
    try {
      await copyPendingText(linkPromise.then((link) => link.url));
      queryClient.setQueryData(reviewLinkKey(submissionId), await linkPromise);
      enqueueSnackbar('Review link copied');
      return true;
    } catch (error) {
      // The link may exist even though the clipboard refused: keep the dialog in step
      const link = await linkPromise.catch(() => null);
      if (link) queryClient.setQueryData(reviewLinkKey(submissionId), link);
      enqueueSnackbar(
        link
          ? 'Could not copy automatically. Open Link settings to copy it.'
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

/** The link and its settings, for the settings dialog. `enabled` while the dialog is open. */
export function useReviewLinkSettings(submissionId, enabled) {
  const queryClient = useQueryClient();
  const queryKey = reviewLinkKey(submissionId);

  const { data: link, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get(linkUrl(submissionId))).data.link,
    enabled: Boolean(submissionId) && enabled,
    retry: false,
  });

  const onSuccess = (next) => queryClient.setQueryData(queryKey, next);
  const onError = (err) =>
    enqueueSnackbar(err?.message || 'Something went wrong, please try again', { variant: 'error' });

  const create = useMutation({
    mutationFn: () => fetchOrCreateLink(submissionId),
    onSuccess,
    onError,
  });

  // { allowComments?, allowApprovals?, passphrase?: string | null }
  const update = useMutation({
    mutationFn: async (settings) =>
      (await axiosInstance.patch(linkUrl(submissionId), settings)).data.link,
    onSuccess,
    onError,
  });

  const revoke = useMutation({
    mutationFn: async () => (await axiosInstance.delete(linkUrl(submissionId))).data.link,
    onSuccess: (next) => {
      onSuccess(next);
      enqueueSnackbar('Review link turned off');
    },
    onError,
  });

  return { link, isPending, error, create, update, revoke };
}
