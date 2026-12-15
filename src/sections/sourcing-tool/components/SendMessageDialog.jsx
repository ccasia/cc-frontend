import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import {
  Stack,
  Alert,
  Button,
  Dialog,
  TextField,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import axiosInstance, { fetcher, endpoints } from 'src/utils/axios';

import { ONYX, MUTED_GREY, PLACEHOLDER_GREY, PRIMARY_BUTTON_SX } from '../constants';

/**
 * Compose a partnership message. Shows Meta's outreach limits up front:
 * 2 messages per creator per 30 days, 250 unique creators per 24 hours.
 */
export default function SendMessageDialog({ creator, open, onClose, onSent }) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sourcedCreatorId = creator?.sourcedCreatorId;

  const { data: limits } = useSWR(
    open && sourcedCreatorId ? endpoints.sourcing.outreachLimits(sourcedCreatorId) : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  useEffect(() => {
    if (open) {
      setText('');
      setError('');
    }
  }, [open]);

  const blocked = Boolean(limits?.blocked30d || limits?.blockedDailyCap);
  const remaining = limits ? Math.max(0, 2 - limits.messagesToCreator30d) : null;

  const handleSend = async () => {
    if (!text.trim() || !sourcedCreatorId) return;
    setSubmitting(true);
    setError('');
    try {
      await axiosInstance.post(endpoints.sourcing.messages, {
        sourcedCreatorId,
        text: text.trim(),
      });
      onSent?.();
      onClose();
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          requestError?.message ||
          'Failed to send message'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ sx: { borderRadius: '20px' } }}
    >
      <DialogTitle sx={{ color: ONYX, fontSize: 18, fontWeight: 600 }}>
        Message @{creator?.username}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography sx={{ color: MUTED_GREY, fontSize: 13, lineHeight: '18px' }}>
            Delivered to the creator&apos;s Instagram Partnership folder. Meta allows 2 outreach
            messages per creator every 30 days until they reply.
          </Typography>

          {limits && (
            <Typography
              sx={{
                fontSize: 12,
                lineHeight: '16px',
                color: blocked ? 'error.main' : MUTED_GREY,
              }}
            >
              {limits.blocked30d
                ? 'Limit reached: 2 messages already sent to this creator in the last 30 days.'
                : `${remaining} outreach message${remaining === 1 ? '' : 's'} left for this creator in the current 30-day window.`}
              {limits.blockedDailyCap &&
                ' Daily cap reached: 250 unique creators contacted in the last 24 hours.'}
            </Typography>
          )}

          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={4}
            placeholder="Hi! We'd love to collaborate with you on an upcoming campaign…"
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={blocked || submitting}
            inputProps={{ 'aria-label': 'Partnership message' }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: '8px',
                fontSize: 14,
                color: ONYX,
              },
              '& .MuiInputBase-input::placeholder': { color: PLACEHOLDER_GREY, opacity: 1 },
            }}
          />

          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} sx={{ color: MUTED_GREY, textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSend}
          disabled={!text.trim() || blocked || submitting}
          startIcon={
            submitting ? <CircularProgress size={14} sx={{ color: 'inherit' }} /> : null
          }
          sx={{ ...PRIMARY_BUTTON_SX, px: 2.5 }}
        >
          Send Message
        </Button>
      </DialogActions>
    </Dialog>
  );
}

SendMessageDialog.propTypes = {
  creator: PropTypes.object,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSent: PropTypes.func,
};
