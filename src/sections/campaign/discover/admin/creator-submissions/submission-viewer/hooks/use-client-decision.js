import { useState } from 'react';
import { enqueueSnackbar } from 'notistack';

import useViewerData from './use-viewer-data';
import { useViewerSource } from '../viewer-source';
import useCommentThread from './use-comment-thread';

// Same text the client portal sends when the feedback lives in the comment thread; the backend
// links the decision to the reviewer's latest comment when it sees it
export const CLIENT_THREADED_FEEDBACK = 'Client left detailed feedback via the threaded video comments.';

/**
 * The client's part of the flow (review link): approve, or request changes. Client comments
 * stay drafts until "Request changes" publishes them to the team. Approve is for a submission
 * sent to the client; more changes can still be requested while the team handles feedback.
 */
export default function useClientDecision(submission) {
  const source = useViewerSource();
  const { canDecide } = source.useCapabilities();
  const { mutateSubmissions } = useViewerData();
  const { videoId, comments, commentsMutate } = useCommentThread(submission);
  // 'approve' | 'changes' while a request is in flight
  const [pending, setPending] = useState(null);

  const isVideo = submission.submissionType?.type === 'VIDEO';
  // Unpublished client comments on this upload (everyone's on the link, as in the portal)
  const draftCount = comments.filter((comment) => comment.isClientDraft && !comment.deletedAt).length;

  const canApprove = canDecide && submission.status === 'SENT_TO_CLIENT';
  // While the feedback window is open comments publish as they're posted; requesting changes
  // again only matters for drafts left from before it opened
  const canRequestChanges =
    canDecide &&
    (submission.status === 'SENT_TO_CLIENT' ||
      (submission.status === 'CLIENT_FEEDBACK' && draftCount > 0));

  const run = async (kind, body, successMessage) => {
    if (pending) return false;
    if (!(await source.ensureIdentity())) return false;
    setPending(kind);
    try {
      await source.decideSubmission(body);
      enqueueSnackbar(successMessage);
      await Promise.all([mutateSubmissions(), commentsMutate()]);
      return true;
    } catch (error) {
      enqueueSnackbar(error?.message || 'Something went wrong, please try again', {
        variant: 'error',
      });
      return false;
    } finally {
      setPending(null);
    }
  };

  const approve = () => run('approve', { action: 'approve', videoId }, 'Approved, thank you!');

  // Videos send their comment thread; photos / raw footage send reasons
  const requestChanges = (reasons = []) =>
    run(
      'changes',
      {
        action: 'request_changes',
        videoId,
        feedback: isVideo ? CLIENT_THREADED_FEEDBACK : '',
        reasons: isVideo ? [] : reasons,
      },
      'Feedback sent to the team'
    );

  return { pending, draftCount, canApprove, canRequestChanges, approve, requestChanges };
}
