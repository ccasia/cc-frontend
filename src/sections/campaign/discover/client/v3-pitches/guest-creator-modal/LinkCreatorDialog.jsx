import { useEffect } from 'react';
import PropTypes from 'prop-types';

import {
  Dialog,
  Divider,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import CtaButton from 'src/components/cta-button';

import LinkStep from './components/LinkStep';
import useLinkOptions from './hooks/use-link-options';
import useLinkCreator from './hooks/use-link-creator';
import {
  startLinking,
  closeLinkStep,
  setGuestSubmitting,
  useGuestCreatorModalStore,
} from './store/use-guest-creator-modal-store';

export default function LinkCreatorDialog({ open, campaign, guest, onClose, onLinked }) {
  const submitting = useGuestCreatorModalStore((s) => s.submitting);
  const { selectedCreator, handleMismatch } = useLinkOptions(campaign);
  const linkCreator = useLinkCreator();

  const guestName = guest?.name;
  const profileLink = guest?.profileLink;
  useEffect(() => {
    if (open) startLinking({ name: guestName, profileLink });
    else closeLinkStep();
  }, [open, guestName, profileLink]);

  const handleLink = async () => {
    if (!selectedCreator || !guest) return;
    setGuestSubmitting(true);
    const linked = await linkCreator({
      campaignId: campaign.id,
      guestUserId: guest.userId,
      platformCreator: selectedCreator,
    });
    setGuestSubmitting(false);
    if (!linked) return;
    onClose();
    onLinked?.();
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 2, bgcolor: '#F4F4F4' } }}
    >
      <DialogTitle
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: { xs: '28px !important', sm: '40px !important' },
          fontWeight: 400,
          lineHeight: 1.2,
          px: { xs: 2, sm: 3 },
          pb: 2,
        }}
      >
        Link Non-Platform Creator
        {guestName && (
          <Typography sx={{ mt: 0.5, color: '#636366', fontSize: 14 }}>{guestName}</Typography>
        )}
      </DialogTitle>

      <Divider sx={{ borderColor: '#EBEBEB', mx: { xs: 2, sm: 3 } }} />

      <DialogContent sx={{ pt: 2, px: { xs: 2, sm: 3 } }}>
        <LinkStep campaign={campaign} />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
        <CtaButton
          variant="white"
          size="large"
          color="#1340FF"
          onClick={onClose}
          disabled={submitting}
        >
          Cancel
        </CtaButton>
        <CtaButton
          variant="blue"
          size="large"
          onClick={handleLink}
          disabled={submitting || !selectedCreator}
        >
          {submitting && 'Linking…'}
          {!submitting && (handleMismatch ? 'Link anyway' : 'Link')}
        </CtaButton>
      </DialogActions>
    </Dialog>
  );
}

LinkCreatorDialog.propTypes = {
  open: PropTypes.bool,
  campaign: PropTypes.object,
  guest: PropTypes.shape({
    userId: PropTypes.string,
    name: PropTypes.string,
    profileLink: PropTypes.string,
  }),
  onClose: PropTypes.func.isRequired,
  onLinked: PropTypes.func,
};
