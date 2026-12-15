import PropTypes from 'prop-types';

import { Stack, Tooltip, DialogActions, CircularProgress } from '@mui/material';

import { campaignHasClient } from 'src/utils/campaign-flow';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';

import useLinkOptions from '../hooks/use-link-options';
import RejectPitchDialog from '../../reject-pitch-dialog';
import useGuestDecisions from '../hooks/use-guest-decisions';
import { isClientReview, adminCanDecide } from '../../pitch-decision';
import NoClientConfirmDialog from '../../no-client-guard/NoClientConfirmDialog';
import {
  openLinkStep,
  closeLinkStep,
  setRejectOpen,
  setRejectionReason,
  useGuestCreatorModalStore,
} from '../store/use-guest-creator-modal-store';

const BLUE = '#1340FF';

export default function GuestCreatorActions({
  pitch,
  campaign,
  isAdmin,
  isDisabled,
  onClose,
  onSwapped,
}) {
  const submitting = useGuestCreatorModalStore((s) => s.submitting);
  const linkStepOpen = useGuestCreatorModalStore((s) => s.linkStepOpen);
  const rejectOpen = useGuestCreatorModalStore((s) => s.rejectOpen);
  const rejectionReason = useGuestCreatorModalStore((s) => s.rejectionReason);

  const { selectedCreator, handleMismatch } = useLinkOptions(campaign);
  const {
    isDirty,
    handleUpdate,
    handleReject,
    handleApprove,
    handleSendToClient,
    handleLinkCreator,
    noClientDialogProps,
  } = useGuestDecisions({ pitch, campaign, selectedCreator, onClose, onSwapped });

  const displayStatus = pitch?.displayStatus || pitch?.status;
  const { user } = useAuthContext();
  const canDecide = isAdmin && adminCanDecide(displayStatus, user);
  const waitingOnClient = isAdmin && isClientReview(displayStatus) && !canDecide;
  const canSendToClient =
    isAdmin && displayStatus === 'PENDING_REVIEW' && campaignHasClient(campaign);
  const approveHint = isClientReview(displayStatus) ? "Approves on the client's behalf" : '';

  const busy = submitting || isDisabled;
  const spinner = <CircularProgress size={20} sx={{ color: '#fff' }} />;

  return (
    <>
      <DialogActions
        sx={{
          px: 3,
          pb: 3,
          flexWrap: 'wrap',
          gap: 1,
          '& > :not(style) ~ :not(style)': { ml: 0 },
        }}
      >
        {canDecide && !linkStepOpen && (
          <>
            <CtaButton
              variant="white"
              size="large"
              color={BLUE}
              onClick={handleUpdate}
              disabled={busy || !isDirty}
              sx={{ mr: 'auto' }}
            >
              Save changes
            </CtaButton>
            <CtaButton
              variant="white"
              size="large"
              color="#D4321C"
              onClick={() => setRejectOpen(true)}
              disabled={busy}
            >
              Reject
            </CtaButton>
            <Tooltip arrow title={approveHint}>
              <span>
                <CtaButton
                  variant="white"
                  size="large"
                  color="#1ABF66"
                  onClick={handleApprove}
                  disabled={busy}
                >
                  Approve
                </CtaButton>
              </span>
            </Tooltip>
            {canSendToClient && (
              <CtaButton
                variant="white"
                size="large"
                color={BLUE}
                onClick={handleSendToClient}
                disabled={busy}
              >
                {submitting ? <CircularProgress size={20} color="inherit" /> : 'Send to Client'}
              </CtaButton>
            )}
          </>
        )}

        {waitingOnClient && !linkStepOpen && (
          <CtaButton
            variant="white"
            size="large"
            color={BLUE}
            onClick={handleUpdate}
            disabled={busy || !isDirty}
          >
            Save changes
          </CtaButton>
        )}

        {isAdmin && !canDecide && !waitingOnClient && !linkStepOpen && (
          <>
            <CtaButton
              variant="white"
              size="large"
              color={BLUE}
              onClick={openLinkStep}
              disabled={busy}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <Iconify icon="mdi:account-plus-outline" width={20} />
                <span>Link Creator</span>
              </Stack>
            </CtaButton>
            <CtaButton variant="blue" size="large" onClick={handleUpdate} disabled={busy}>
              {submitting ? spinner : 'Update'}
            </CtaButton>
          </>
        )}

        {isAdmin && linkStepOpen && (
          <>
            <CtaButton
              variant="white"
              size="large"
              color={BLUE}
              onClick={closeLinkStep}
              disabled={submitting}
            >
              Cancel
            </CtaButton>
            <CtaButton
              variant="blue"
              size="large"
              onClick={handleLinkCreator}
              disabled={submitting || !selectedCreator}
            >
              {submitting && spinner}
              {!submitting && (handleMismatch ? 'Link anyway' : 'Link')}
            </CtaButton>
          </>
        )}

        {!isAdmin && (
          <CtaButton variant="white" size="large" color={BLUE} onClick={onClose}>
            Close
          </CtaButton>
        )}
      </DialogActions>

      <RejectPitchDialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        reason={rejectionReason}
        onReasonChange={setRejectionReason}
        onConfirm={handleReject}
        loading={submitting}
      />

      <NoClientConfirmDialog {...noClientDialogProps} />
    </>
  );
}

GuestCreatorActions.propTypes = {
  pitch: PropTypes.object,
  campaign: PropTypes.object,
  isAdmin: PropTypes.bool,
  isDisabled: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  onSwapped: PropTypes.func,
};
