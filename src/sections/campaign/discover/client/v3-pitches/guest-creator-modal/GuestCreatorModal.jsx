import { useEffect } from 'react';
import PropTypes from 'prop-types';

import { Dialog, Divider, IconButton, DialogTitle, DialogContent } from '@mui/material';

import Iconify from 'src/components/iconify';

import LinkStep from './components/LinkStep';
import GuestCreatorFields from './components/GuestCreatorFields';
import GuestCreatorActions from './components/GuestCreatorActions';
import {
  setGuestForm,
  formFromPitch,
  setGuestFormField,
  resetGuestCreatorModal,
  closeGuestCreatorDialogs,
  useGuestCreatorModalStore,
} from './store/use-guest-creator-modal-store';

export default function GuestCreatorModal({
  open,
  onClose,
  pitch,
  isAdmin,
  campaign,
  onSwapped,
  isDisabled = false,
}) {
  const linkStepOpen = useGuestCreatorModalStore((s) => s.linkStepOpen);

  useEffect(() => {
    if (pitch) setGuestForm(formFromPitch(pitch));
    if (!open) closeGuestCreatorDialogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pitch?.id, open]);

  useEffect(() => {
    if (!pitch || pitch.pendingExtractionId) return;
    setGuestFormField('followerCount', pitch.followerCount || '');
    setGuestFormField('engagementRate', pitch.engagementRate || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pitch?.pendingExtractionId, pitch?.followerCount, pitch?.engagementRate]);

  useEffect(() => resetGuestCreatorModal, []);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      PaperProps={{
        sx: {
          borderRadius: { xs: 0, sm: 2 },
          bgcolor: '#F4F4F4',
          m: { xs: 0, sm: 4 },
          width: { xs: '100%', sm: '90%', md: '900px' },
          maxWidth: { xs: '100%', sm: '90%', md: '900px' },
          height: { xs: '100%', sm: 'auto' },
          maxHeight: { xs: '100%', sm: 'calc(100% - 64px)' },
        },
      }}
    >
      <DialogTitle
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: { xs: '28px !important', sm: '40px !important' },
          fontWeight: 400,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
          px: { xs: 2, sm: 3 },
          pb: 2,
          lineHeight: 1.2,
        }}
      >
        {linkStepOpen ? 'Link Non-Platform Creator' : 'Non-Platform Creator'}
        <IconButton onClick={onClose} size="small">
          <Iconify icon="mdi:close" width={24} />
        </IconButton>
      </DialogTitle>

      <Divider sx={{ borderColor: '#EBEBEB', mx: { xs: 2, sm: 3 } }} />

      <DialogContent sx={{ pt: 3, px: { xs: 2, sm: 3 } }}>
        <GuestCreatorFields pitch={pitch} isAdmin={isAdmin} />
        {isAdmin && <LinkStep campaign={campaign} />}
      </DialogContent>

      <GuestCreatorActions
        pitch={pitch}
        campaign={campaign}
        isAdmin={isAdmin}
        isDisabled={isDisabled}
        onClose={onClose}
        onSwapped={onSwapped}
      />
    </Dialog>
  );
}

GuestCreatorModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  pitch: PropTypes.object,
  isAdmin: PropTypes.bool,
  campaign: PropTypes.object,
  onSwapped: PropTypes.func,
  isDisabled: PropTypes.bool,
};
