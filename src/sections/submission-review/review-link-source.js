import { useMemo, useContext, useCallback, createContext } from 'react';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { campaignSource } from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/viewer-source';
import useClientFeedbackWindow, {
  isClientFeedbackOpen,
} from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/hooks/use-client-feedback-window';

import { requestIdentity } from './review-identity-store';
import useSubmissionReview, { submissionReviewKey } from './hooks/use-submission-review';

/** The token-scoped socket, provided by the review page. */
export const ReviewSocketContext = createContext(undefined);

/**
 * SubmissionViewer source for the public review page (see viewer-source.jsx): one submission,
 * the link's guest reviewer, the token API and socket. Create once per token.
 */
export const createReviewLinkSource = ({ token, queryClient }) => {
  const queryKey = submissionReviewKey(token);

  return {
    mode: 'reviewLink',

    useSubmissions: () => {
      const { data, isPending } = useSubmissionReview(token);
      const submission = data?.submission;
      const submissions = useMemo(() => (submission ? [submission] : []), [submission]);
      const mutateSubmissions = useCallback(
        () => queryClient.invalidateQueries({ queryKey }),
        // queryKey is derived from token, which never changes for this source
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
      );
      return { submissions, isPending, mutateSubmissions };
    },

    // The guest reviewer, once they've given their name (comments are theirs by userId)
    useCurrentUser: () => {
      const reviewer = useSubmissionReview(token).data?.reviewer;
      return useMemo(
        () =>
          reviewer
            ? { id: reviewer.userId, name: reviewer.name, email: reviewer.email, role: 'client' }
            : null,
        [reviewer]
      );
    },

    useSocket: () => useContext(ReviewSocketContext),

    useCapabilities: () => {
      const { data } = useSubmissionReview(token);
      const permissions = data?.permissions;
      // Portal rules: once the client's feedback window closes, commenting locks
      const { open: feedbackWindowOpen, expired } = useClientFeedbackWindow(data?.submission);
      // Drafts only in the client's first round; a campaign without a client ('admin' stage)
      // and an open feedback window publish straight away
      const draftComments = data?.stage !== 'admin' && !feedbackWindowOpen;
      return useMemo(
        () => ({
          navigate: false,
          adminReview: false,
          canComment: Boolean(permissions?.canComment) && !expired,
          canDecide: Boolean(permissions?.canDecide) && !expired,
          draftComments,
          feedbackWindowOpen,
        }),
        [permissions, expired, draftComments, feedbackWindowOpen]
      );
    },

    commentsUrl: () => endpoints.submissionReview.comments(token),

    // The link has exactly one submission, so the id is implied by the token. As in the portal,
    // comments are drafts unless the client's feedback window is open (the server publishes
    // them anyway on a campaign without a client)
    createComment: (_submissionId, body) =>
      axiosInstance.post(endpoints.submissionReview.comments(token), {
        ...body,
        isClientDraft: !isClientFeedbackOpen(queryClient.getQueryData(queryKey)?.submission),
      }),

    deleteOwnComment: (commentId) =>
      axiosInstance.delete(endpoints.submissionReview.comment(token, commentId)),

    decideSubmission: (body) => axiosInstance.post(endpoints.submissionReview.decision(token), body),

    ensureIdentity: async () =>
      queryClient.getQueryData(queryKey)?.reviewer ? true : requestIdentity(),
  };
};

const ADMIN_MEMBER_CAPABILITIES = {
  navigate: false,
  adminReview: true,
  canComment: true,
  canDecide: true,
  draftComments: true,
  feedbackWindowOpen: false,
};

/**
 * A signed-in admin on the campaign: the dashboard's admin viewer (their own session, admin
 * endpoints, app socket), kept on the link's submission.
 */
export const adminMemberSource = {
  ...campaignSource,
  useCapabilities: () => ADMIN_MEMBER_CAPABILITIES,
};
