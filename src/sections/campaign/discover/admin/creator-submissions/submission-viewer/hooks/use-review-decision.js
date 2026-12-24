import { mutate } from 'swr';
import { createElement } from 'react';
import { enqueueSnackbar } from 'notistack';

import axiosInstance, { endpoints } from 'src/utils/axios';

import useViewerData from './use-viewer-data';
import { CopyReviewLinkAction } from '../../review-link/ReviewLinkButtons';
import {
  setPendingDecision,
  useCreatorSubmissionsStore,
} from '../../store/use-creator-submissions-store';

// The admin's part of the flow: first review, and after the client has given feedback
const ADMIN_REVIEW_STATUSES = ['PENDING_REVIEW', 'CLIENT_FEEDBACK'];

/**
 * Admin decisions on submitted content, mirroring the legacy flows:
 *
 * - Send to client (client campaigns, first review): video → send-to-client;
 *   photos / raw footage → /approve, which the backend routes through client review.
 * - Approve (pending review or after client feedback): approves outright — /approve, with `direct`
 *   so photos / raw footage on client campaigns skip the client too.
 * - Send to creator: video → send-to-creator (forwards the unsent comment thread);
 *   photos / raw footage → /approve request_revision with the picked reasons.
 *
 * Decisions always apply to the latest upload.
 */
export default function useReviewDecision(submission) {
  const { mutateSubmissions } = useViewerData();
  const hasClient = useCreatorSubmissionsStore((s) => s.campaignHasClient);
  // 'client' | 'approve' | 'creator' while a request is in flight
  const pending = useCreatorSubmissionsStore((s) => s.pendingDecision);

  const isVideo = submission.submissionType?.type === 'VIDEO';
  const videoId = isVideo ? submission.video?.[0]?.id : undefined;

  // Every cached thread of this submission (any upload, with or without deleted comments)
  const commentsUrl = endpoints.submission.v4.comments(submission.id);
  const mutateComments = () =>
    mutate((key) => typeof key === 'string' && key.startsWith(commentsUrl));

  const isAdminsTurn = ADMIN_REVIEW_STATUSES.includes(submission.status);
  const canSendToClient = hasClient && submission.status === 'PENDING_REVIEW';
  const canApprove = isAdminsTurn;
  const canSendToCreator = isAdminsTurn;

  const run = async (kind, request, successMessage, snackbarOptions = {}) => {
    if (pending) return false;
    setPendingDecision(kind);
    try {
      await request();
      // Sending marks comments as sent, so the thread's tags need refreshing too
      await Promise.all([mutateSubmissions(), mutateComments()]);
      enqueueSnackbar(successMessage, { variant: 'success', ...snackbarOptions });
      return true;
    } catch (error) {
      enqueueSnackbar(error?.message || 'Something went wrong, please try again', {
        variant: 'error',
      });
      return false;
    } finally {
      setPendingDecision(null);
    }
  };

  const sendToClient = () =>
    run(
      'client',
      () =>
        isVideo
          ? axiosInstance.post(endpoints.submission.v4.sendToClient(submission.id), { videoId })
          : axiosInstance.post(endpoints.submission.v4.approve, {
              submissionId: submission.id,
              action: 'approve',
            }),
      'Sent to client',
      {
        // Lingers so CS can grab the link to pass on to the client
        autoHideDuration: 8000,
        action: (snackbarId) =>
          createElement(CopyReviewLinkAction, { submissionId: submission.id, snackbarId }),
      }
    );

  const approve = () =>
    run(
      'approve',
      () =>
        axiosInstance.post(endpoints.submission.v4.approve, {
          submissionId: submission.id,
          action: 'approve',
          direct: true,
          ...(videoId && { videoId }),
        }),
      'Submission approved'
    );

  // reasons: photos/raw footage are sent back with reasons only (no typed feedback);
  // videos forward their comment thread instead
  const sendToCreator = (reasons = []) =>
    run(
      'creator',
      () =>
        isVideo
          ? axiosInstance.post(endpoints.submission.v4.sendToCreator(submission.id), { videoId })
          : axiosInstance.post(endpoints.submission.v4.approve, {
              submissionId: submission.id,
              action: 'request_revision',
              feedback: '',
              reasons,
            }),
      'Sent to creator for changes'
    );

  return {
    pending,
    hasClient,
    canSendToClient,
    canApprove,
    canSendToCreator,
    sendToClient,
    approve,
    sendToCreator,
  };
}
