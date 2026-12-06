import PropTypes from 'prop-types';

import { Divider, IconButton, DialogTitle } from '@mui/material';

import Iconify from 'src/components/iconify';

// The platform's standard modal look (same as Add Creators / Add Non-Platform Creator):
// grey paper, large serif title with a close button, a thin divider, 3D-edged buttons.

export const modalPaperProps = { sx: { borderRadius: 2, bgcolor: '#F4F4F4' } };

// Inputs sit on the grey paper, so give them a white fill like the platform's forms.
export const whiteFieldSx = { '& .MuiInputBase-root': { bgcolor: '#FFFFFF' } };

export const secondaryButtonSx = {
  bgcolor: '#FFFFFF',
  border: '1.5px solid #e7e7e7',
  borderBottom: '3px solid #e7e7e7',
  borderRadius: 1.15,
  color: '#1340FF',
  height: 44,
  px: 2.5,
  fontWeight: 600,
  fontSize: '0.85rem',
  textTransform: 'none',
  '&:hover': {
    bgcolor: 'rgba(19, 64, 255, 0.08)',
    border: '1.5px solid #1340FF',
    borderBottom: '3px solid #1340FF',
    color: '#1340FF',
  },
};

export const primaryButtonSx = {
  bgcolor: '#203ff5',
  border: '1px solid #203ff5',
  borderBottom: '3px solid #1933cc',
  borderRadius: 1.15,
  height: 44,
  color: '#ffffff',
  textTransform: 'none',
  fontWeight: 600,
  fontSize: '0.85rem',
  px: 3,
  '&:hover': { bgcolor: '#1933cc', opacity: 0.9 },
  '&:disabled': {
    bgcolor: '#e7e7e7',
    color: '#999999',
    border: '1px solid #e7e7e7',
    borderBottom: '3px solid #d1d1d1',
  },
};

/** White 3D button with a coloured label, for actions like Reject / Maybe. */
export const toneButtonSx = (color) => ({
  ...secondaryButtonSx,
  color,
  '&:hover': {
    bgcolor: `${color}14`,
    border: `1.5px solid ${color}`,
    borderBottom: `3px solid ${color}`,
    color,
  },
  '&:disabled': { color: '#999999' },
});

export function PlatformModalTitle({ children, onClose }) {
  return (
    <>
      <DialogTitle
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: '40px !important',
          fontWeight: 400,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: 2,
          lineHeight: 1.2,
        }}
      >
        {children}
        {onClose && (
          <IconButton onClick={onClose} size="small" aria-label="Close">
            <Iconify icon="mdi:close" width={24} />
          </IconButton>
        )}
      </DialogTitle>
      <Divider sx={{ borderColor: '#EBEBEB', mx: 3 }} />
    </>
  );
}

PlatformModalTitle.propTypes = { children: PropTypes.node, onClose: PropTypes.func };
