import PropTypes from 'prop-types';

import CircularProgress from '@mui/material/CircularProgress';
import {
  Box,
  Stack,
  Dialog,
  Button,
  TextField,
  Typography,
  DialogContent,
  DialogActions,
} from '@mui/material';

export default function RejectPitchDialog({
  open,
  onClose,
  reason,
  onReasonChange,
  onConfirm,
  loading,
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogContent>
        <Stack spacing={3} alignItems="center" sx={{ py: 4 }}>
          <Box
            sx={{
              width: 100,
              height: 100,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
              bgcolor: '#ff3b30',
              fontSize: '50px',
              mb: -2,
            }}
          >
            🥹
          </Box>
          <Stack spacing={1} alignItems="center">
            <Typography
              variant="h6"
              sx={{
                fontFamily: 'Instrument Serif, serif',
                fontSize: { xs: '1.5rem', sm: '2.5rem' },
                fontWeight: 550,
              }}
            >
              Reject Pitch?
            </Typography>
            <Typography
              variant="body1"
              sx={{
                color: '#636366',
                mt: -0.5,
                mb: -3,
              }}
            >
              Are you sure you want to reject this pitch?
            </Typography>
          </Stack>
          <Box mt={2} width={1}>
            <TextField
              fullWidth
              multiline
              rows={4}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Enter rejection reason..."
              variant="outlined"
              label="Rejection Reason"
            />
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ pb: 3, px: 3 }}>
        <Button
          onClick={onClose}
          disabled={loading}
          sx={{
            bgcolor: '#ffffff',
            color: '#636366',
            border: '1.5px solid',
            borderColor: '#e7e7e7',
            borderBottom: '3px solid',
            borderBottomColor: '#e7e7e7',
            borderRadius: 1.15,
            px: 2.5,
            py: 1.2,
            flex: 1,
            mr: 1,
            fontWeight: 600,
            '&:hover': {
              bgcolor: '#e7e7e7',
            },
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          disabled={loading || !reason.trim()}
          sx={{
            bgcolor: '#ffffff',
            color: '#ff3b30',
            border: '1.5px solid #e7e7e7',
            borderBottom: '3px solid',
            borderBottomColor: '#e7e7e7',
            borderRadius: 1.15,
            px: 2.5,
            py: 1.2,
            flex: 1,
            ml: 1,
            fontWeight: 600,
            '&:hover': {
              bgcolor: '#e7e7e7',
            },
          }}
        >
          {loading ? <CircularProgress size={20} color="inherit" /> : 'Yes, reject!'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

RejectPitchDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  reason: PropTypes.string.isRequired,
  onReasonChange: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  loading: PropTypes.bool,
};
