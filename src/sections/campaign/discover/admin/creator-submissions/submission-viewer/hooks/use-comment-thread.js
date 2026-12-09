import { useSubmissionComments } from 'src/hooks/use-submission-comments';

import { getCommentVideoId } from '../utils';
import { useViewerSource } from '../viewer-source';
import { useCreatorSubmissionsStore } from '../../store/use-creator-submissions-store';

/**
 * The review thread of the upload on screen, plus what the reviewer may do with each comment.
 * Older uploads are read-only. Admins follow the legacy AdminFeedbackPanel and the backend:
 * they edit client comments (and their own), delete only their own, resolve top-level ones.
 * A review-link client replies and deletes their own comments while the link allows comments.
 */
export default function useCommentThread(submission) {
  const source = useViewerSource();
  const user = source.useCurrentUser();
  const { adminReview, canComment } = source.useCapabilities();
  const versionIndex = useCreatorSubmissionsStore((s) => s.versionIndex);
  const videoId = getCommentVideoId(submission, versionIndex);
  // Deleted comments come back as blank placeholders ("Message deleted")
  const { comments, commentsLoading, commentsMutate } = useSubmissionComments(
    submission?.id,
    videoId,
    { includeDeleted: true, baseUrl: submission?.id && source.commentsUrl(submission.id) }
  );

  const isLatest = versionIndex === 0;
  // First review sends everything; once the client has weighed in the admin picks what to forward
  const canSelectForCreator = adminReview && isLatest && submission?.status === 'CLIENT_FEEDBACK';

  const isOwn = (comment) => (comment.userId ?? comment.user?.id) === user?.id;

  const permissionsFor = (comment, { isReply = false } = {}) => {
    // A deleted comment is just a placeholder; its thread can still be resolved
    const isLive = isLatest && !comment.deletedAt;
    if (!adminReview) {
      return {
        canReply: isLive && canComment && !isReply,
        canResolve: false,
        canEdit: false,
        canDelete: isLive && canComment && isOwn(comment),
        canToggleForCreator: false,
      };
    }
    return {
      canReply: isLive && !isReply,
      canResolve: isLatest && !isReply,
      canEdit: isLive && (comment.user?.role === 'client' || isOwn(comment)),
      // Sending to the creator stamps forwardedByUserId; only that admin can still remove it
      canDelete:
        isLive &&
        isOwn(comment) &&
        (!comment.forwardedByUserId || comment.forwardedByUserId === user?.id),
      canToggleForCreator:
        canSelectForCreator &&
        !comment.deletedAt &&
        comment.user?.role !== 'creator' &&
        !comment.isSentToCreator,
    };
  };

  return {
    videoId,
    comments,
    commentsLoading,
    commentsMutate,
    currentUser: user,
    isLatest,
    canSelectForCreator,
    permissionsFor,
  };
}
