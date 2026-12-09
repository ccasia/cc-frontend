import PropTypes from 'prop-types';
import { io } from 'socket.io-client';
import { useParams } from 'react-router-dom';
import { useMemo, useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { Box, Stack, Typography, CircularProgress } from '@mui/material';

import { paths } from 'src/routes/paths';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';

import SubmissionViewer from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/SubmissionViewer';
import { ViewerSourceProvider } from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/viewer-source';
import {
  setCampaign,
  openSubmissionViewer,
  resetCreatorSubmissions,
} from 'src/sections/campaign/discover/admin/creator-submissions/store/use-creator-submissions-store';

import ReviewHeader from '../components/ReviewHeader';
import IdentifyDialog from '../components/IdentifyDialog';
import PassphraseForm from '../components/PassphraseForm';
import { settleIdentity } from '../review-identity-store';
import AdminMemberReview from '../components/AdminMemberReview';
import { ReviewSocketContext, createReviewLinkSource } from '../review-link-source';
import useSubmissionReview, { submissionReviewKey } from '../hooks/use-submission-review';

// Submission-level changes the server nudges the review room about; comment events are
// handled inside the viewer (use-comment-socket)
const REFRESH_EVENTS = ['v4:submission:updated', 'v4:content:submitted', 'v4:content:processed'];

function CenteredMessage({ icon, title, children }) {
  return (
    <Stack alignItems="center" justifyContent="center" spacing={1.5} sx={{ flex: 1, p: 3, textAlign: 'center' }}>
      {icon && <Iconify icon={icon} width={48} sx={{ color: 'text.disabled' }} />}
      <Typography variant="h5">{title}</Typography>
      {children && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {children}
        </Typography>
      )}
    </Stack>
  );
}

CenteredMessage.propTypes = {
  icon: PropTypes.string,
  title: PropTypes.string.isRequired,
  children: PropTypes.node,
};

/**
 * The token-scoped socket. Connects once the review has loaded, since a passphrase-protected
 * link only accepts the handshake after the unlock cookie is set.
 */
function useReviewSocket(token, enabled) {
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState();

  useEffect(() => {
    if (!enabled) return undefined;

    const connection = io({
      transports: ['websocket'],
      path: '/socket.io/',
      reconnection: true,
      auth: { reviewToken: token },
    });

    const refresh = () => queryClient.invalidateQueries({ queryKey: submissionReviewKey(token) });
    REFRESH_EVENTS.forEach((event) => connection.on(event, refresh));
    // Catch up on anything missed while disconnected (the server rejoins the room itself)
    connection.on('connect', refresh);
    setSocket(connection);

    return () => {
      connection.disconnect();
      setSocket(undefined);
    };
  }, [token, enabled, queryClient]);

  return socket;
}

export default function SubmissionReviewView() {
  const { token } = useParams();
  const queryClient = useQueryClient();
  const { authenticated } = useAuthContext();
  const { data, error, isPending } = useSubmissionReview(token);

  // A signed-in admin on the campaign gets the dashboard's admin viewer; everyone else (a
  // signed-in client member, or a guest) the client review
  const isAdminMember = data?.member?.role === 'admin';

  const source = useMemo(() => createReviewLinkSource({ token, queryClient }), [token, queryClient]);
  const socket = useReviewSocket(token, Boolean(data?.visible) && !isAdminMember);

  const submissionId = data?.submission?.id;
  const creatorId = data?.submission?.user?.id;
  const campaignId = data?.submission?.campaign?.id;
  const hasClient = data?.stage === 'client';

  // Who's acting depends on the platform session: recheck after signing in or out
  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: submissionReviewKey(token) });
  }, [authenticated, queryClient, token]);

  // Point the viewer store at this one submission
  useEffect(() => {
    if (!submissionId || !creatorId) return;
    setCampaign({ id: campaignId, hasClient });
    openSubmissionViewer({ userId: creatorId, submissionId });
  }, [submissionId, creatorId, campaignId, hasClient]);

  useEffect(
    () => () => {
      // Back out of a pending "Who's reviewing?" so its action doesn't hang
      settleIdentity(false);
      resetCreatorSubmissions();
    },
    []
  );

  const signInHref = `${paths.auth.jwt.login}?returnTo=${encodeURIComponent(
    `/public/submission-review/${token}`
  )}`;

  let body;
  if (isPending) {
    body = (
      <Stack alignItems="center" justifyContent="center" sx={{ flex: 1 }}>
        <CircularProgress />
      </Stack>
    );
  } else if (error?.passphraseRequired) {
    body = (
      <Stack alignItems="center" justifyContent="center" sx={{ flex: 1, p: 3 }}>
        <PassphraseForm token={token} />
      </Stack>
    );
  } else if (error || !data?.submission) {
    body = (
      <CenteredMessage icon="solar:link-broken-linear" title="This link isn't available">
        {error?.message || 'It may have been turned off. Ask your Cult Creative contact for a new link.'}
      </CenteredMessage>
    );
  } else if (isAdminMember) {
    body = <AdminMemberReview campaignId={campaignId} submissionId={submissionId} />;
  } else if (!data.visible) {
    body = (
      <CenteredMessage icon="solar:hourglass-linear" title="Not ready for review yet">
        {data.stage === 'admin'
          ? "The creator hasn't submitted this content yet. Check back on this link later."
          : "The team is still preparing this content. Check back on this link once it's been sent to you."}
      </CenteredMessage>
    );
  } else {
    body = (
      <ReviewSocketContext.Provider value={socket}>
        <ViewerSourceProvider value={source}>
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <SubmissionViewer variant="page" />
          </Box>
          {/* Only signed-out visitors get a sign-in link; a signed-in non-member can't use it */}
          <IdentifyDialog token={token} signInHref={authenticated ? undefined : signInHref} />
        </ViewerSourceProvider>
      </ReviewSocketContext.Provider>
    );
  }

  return (
    <Stack sx={{ height: '100dvh', bgcolor: 'background.default', overflow: 'hidden' }}>
      <ReviewHeader
        campaign={data?.campaign}
        creator={data?.submission?.user}
        reviewer={data?.reviewer}
        member={data?.member}
        signedIn={authenticated}
        signedInWithoutAccess={Boolean(data?.signedInWithoutAccess)}
        signInHref={signInHref}
      />
      {body}
    </Stack>
  );
}
