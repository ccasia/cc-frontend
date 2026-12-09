import PropTypes from 'prop-types';

import { Box, Stack, Typography, CircularProgress } from '@mui/material';

import { useAuthContext } from 'src/auth/hooks';
import useSocketContext from 'src/socket/hooks/useSocketContext';

import useGetSubmissions from 'src/sections/campaign/discover/admin/creator-submissions/hooks/use-get-submissions';
import SubmissionViewer from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/SubmissionViewer';
import { ViewerSourceProvider } from 'src/sections/campaign/discover/admin/creator-submissions/submission-viewer/viewer-source';
import useV4SubmissionListSocket from 'src/sections/campaign/discover/admin/submissions/v4/shared/use-v4-submission-list-socket';

import { adminMemberSource } from '../review-link-source';

/**
 * The link page for a signed-in admin on the campaign: the same admin viewer as the dashboard,
 * on the same data and live updates (campaign room on the app socket), for this one submission.
 */
export default function AdminMemberReview({ campaignId, submissionId }) {
  const { user } = useAuthContext();
  const { socket } = useSocketContext() ?? {};
  // Same query (and cache) the viewer's campaign source reads
  const { submissions, isPending, mutateSubmissions } = useGetSubmissions(campaignId);

  useV4SubmissionListSocket({ socket, campaignId, onUpdate: mutateSubmissions, userId: user?.id });

  if (isPending) {
    return (
      <Stack alignItems="center" justifyContent="center" sx={{ flex: 1 }}>
        <CircularProgress />
      </Stack>
    );
  }

  if (!submissions.some((s) => s.id === submissionId)) {
    return (
      <Stack alignItems="center" justifyContent="center" sx={{ flex: 1, p: 3 }}>
        <Typography color="text.secondary">
          Couldn&apos;t load this submission. Open it from the campaign in the dashboard instead.
        </Typography>
      </Stack>
    );
  }

  return (
    <ViewerSourceProvider value={adminMemberSource}>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <SubmissionViewer variant="page" />
      </Box>
    </ViewerSourceProvider>
  );
}

AdminMemberReview.propTypes = {
  campaignId: PropTypes.string.isRequired,
  submissionId: PropTypes.string.isRequired,
};
