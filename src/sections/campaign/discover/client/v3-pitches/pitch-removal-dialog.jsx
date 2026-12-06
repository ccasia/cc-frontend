import PropTypes from 'prop-types';
import { useState } from 'react';
import { useSnackbar } from 'notistack';

import { LoadingButton } from '@mui/lab';
import { Box, Stack, Button, Dialog, Typography, DialogContent } from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

// Approved creators are withdrawn from the campaign; everyone else is removed from the list.
const APPROVED_STATUSES = ['APPROVED', 'approved', 'AGREEMENT_PENDING', 'AGREEMENT_SUBMITTED'];

export const isApprovedPitch = (pitch) =>
  APPROVED_STATUSES.includes(pitch?.displayStatus || pitch?.status);

// Shortlisted creators without a pitch record show up with a synthetic "shortlisted-" id.
const isSyntheticPitch = (pitch) => Boolean(pitch?.id?.startsWith('shortlisted-'));

/**
 * Confirm + run "Withdraw" (approved creators) or "Remove" (everyone else).
 * Shared by the Creator Master List sheet and the older row actions.
 */
export default function PitchRemovalDialog({ open, onClose, pitch, campaignId, onDone }) {
  const { enqueueSnackbar } = useSnackbar();
  const [loading, setLoading] = useState(false);

  if (!pitch) return null;

  const isApproved = isApprovedPitch(pitch);
  const creatorName = pitch.user?.name || 'Creator';

  const run = async () => {
    setLoading(true);
    try {
      let res;
      if (isApproved && !isSyntheticPitch(pitch)) {
        res = await axiosInstance.patch(endpoints.campaign.pitch.v3.withdraw(pitch.id), {
          reason: 'Withdrawn by admin',
        });
      } else {
        // Remove, or withdraw a shortlisted creator that has no pitch record.
        res = await axiosInstance.post(endpoints.campaign.removeCreator, {
          creatorId: pitch.userId,
          campaignId,
        });
      }
      enqueueSnackbar(
        res?.data?.message ||
          (isApproved ? 'Creator withdrawn successfully' : 'Creator removed successfully')
      );
      onClose();
      onDone?.();
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.message ||
          error?.message ||
          (isApproved ? 'Failed to withdraw creator' : 'Failed to remove creator'),
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={(e) => {
        if (e?.stopPropagation) e.stopPropagation();
        if (!loading) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
      maxWidth="xs"
      fullWidth
      PaperProps={{ sx: { borderRadius: 2, p: 3, textAlign: 'center' } }}
    >
      <DialogContent sx={{ p: 0 }}>
        <Box
          sx={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            bgcolor: isApproved ? '#D4321C' : '#2C2C2C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mx: 'auto',
            mb: 3,
          }}
        >
          <Typography sx={{ fontSize: 40 }}>{isApproved ? '✋' : '🗑️'}</Typography>
        </Box>

        <Typography
          sx={{
            fontFamily: (theme) => theme.typography.fontSecondaryFamily,
            fontSize: 36,
            fontWeight: 400,
            mb: 1,
            lineHeight: 1.2,
          }}
        >
          {isApproved
            ? `Withdraw ${creatorName} from the Campaign?`
            : `Remove ${creatorName} from the Master List?`}
        </Typography>

        <Typography sx={{ color: '#636366', fontSize: '0.875rem', mb: 3, mt: 1, lineHeight: 1.5 }}>
          {isApproved
            ? 'This will remove the creator from the campaign, delete their agreement, submissions, and mark their pitch as withdrawn. This action cannot be undone.'
            : 'This will remove the creator from the master list. Their pitch will be deleted and they can re-apply to the campaign.'}
        </Typography>

        <Stack spacing={1.5}>
          <LoadingButton
            fullWidth
            variant="contained"
            loading={loading}
            onClick={(e) => {
              e.stopPropagation();
              run();
            }}
            sx={{
              bgcolor: isApproved ? '#D4321C' : '#3A3A3C',
              borderBottom: isApproved ? '3px solid #b71c1c' : '3px solid #00000073',
              color: '#fff',
              py: 1,
              fontSize: '1rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              '&:hover': { bgcolor: isApproved ? '#B71C1C' : '#2C2C2C' },
            }}
          >
            Yes
          </LoadingButton>
          <Button
            fullWidth
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            disabled={loading}
            sx={{
              color: '#3A3A3C',
              border: '1px solid #E7E7E7',
              borderBottom: '3px solid #e7e7e7',
              py: 1,
              fontSize: '1rem',
              fontWeight: 600,
              borderRadius: 1.5,
              bgcolor: 'transparent',
              textTransform: 'none',
              '&:hover': { bgcolor: 'transparent' },
            }}
          >
            Cancel
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

PitchRemovalDialog.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  pitch: PropTypes.object,
  campaignId: PropTypes.string,
  onDone: PropTypes.func,
};
