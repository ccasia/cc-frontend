import { useContext, createContext } from 'react';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';
import useSocketContext from 'src/socket/hooks/useSocketContext';

import useGetSubmissions from '../hooks/use-get-submissions';
import { useCreatorSubmissionsStore } from '../store/use-creator-submissions-store';

/**
 * Where SubmissionViewer reads its data and sends its actions.
 *
 * - campaign (default, no provider needed): the admin's campaign submissions tab. Every
 *   submission of the campaign, the logged-in user, the app socket, /submissions/v4 endpoints.
 * - reviewLink: the public review page (src/sections/submission-review). One submission,
 *   the link's guest reviewer, a socket scoped to that submission, /submission-review/:token.
 *
 * Members named use* are hooks, so a source object must stay the same for the viewer's
 * lifetime (create it once, e.g. with useMemo keyed on the token).
 *
 * @typedef {object} ViewerSource
 * @property {'campaign' | 'reviewLink'} mode
 * @property {() => { submissions: object[], isPending: boolean, mutateSubmissions: () => Promise<unknown> }} useSubmissions
 * @property {() => object | null} useCurrentUser  { id, name, role } of whoever is reviewing
 * @property {() => object | undefined} useSocket
 * @property {(submissionId: string) => string} commentsUrl
 * @property {(submissionId: string, body: object) => Promise<{ data: object }>} createComment
 * @property {(commentId: string) => Promise<unknown>} deleteOwnComment
 * @property {() => Promise<boolean>} ensureIdentity  resolves false if the reviewer backs out
 * @property {() => { navigate: boolean, adminReview: boolean, canComment: boolean, canDecide: boolean, draftComments: boolean }} useCapabilities
 *   navigate: creator/submission arrows. adminReview: admin actions (send to client/creator, resolve,
 *   edit, caption, posting links). canComment / canDecide: client review actions. draftComments:
 *   client comments stay drafts until "Request changes" (a review link on a campaign with no
 *   client publishes them straight away). feedbackWindowOpen: the client's feedback timer is
 *   running (portal rules: client comments publish immediately, locked once it ends).
 */

const CAMPAIGN_CAPABILITIES = {
  navigate: true,
  adminReview: true,
  canComment: true,
  canDecide: true,
  draftComments: true,
  feedbackWindowOpen: false,
};

/** @type {ViewerSource} */
export const campaignSource = {
  mode: 'campaign',
  useSubmissions: () => {
    const campaignId = useCreatorSubmissionsStore((s) => s.campaignId);
    // Same query as the card list, so react-query serves it from cache
    return useGetSubmissions(campaignId);
  },
  useCurrentUser: () => useAuthContext().user,
  useSocket: () => useSocketContext()?.socket,
  commentsUrl: (submissionId) => endpoints.submission.v4.comments(submissionId),
  createComment: (submissionId, body) =>
    axiosInstance.post(endpoints.submission.v4.comments(submissionId), body),
  deleteOwnComment: (commentId) =>
    axiosInstance.delete(endpoints.submission.v4.deleteComment(commentId)),
  ensureIdentity: async () => true,
  useCapabilities: () => CAMPAIGN_CAPABILITIES,
};

const ViewerSourceContext = createContext(campaignSource);

export const ViewerSourceProvider = ViewerSourceContext.Provider;

/** @returns {ViewerSource} */
export const useViewerSource = () => useContext(ViewerSourceContext);
