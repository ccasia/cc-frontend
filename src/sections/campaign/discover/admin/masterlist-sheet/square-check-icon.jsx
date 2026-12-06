import PropTypes from 'prop-types';

import { Box } from '@mui/material';

import Iconify from 'src/components/iconify';

const BLUE = '#1340FF';

/** Square checkbox: white box, blue tick when checked. Used by every tick box on the sheet. */
export default function SquareCheckIcon({ checked = false }) {
  return (
    <Box
      component="span"
      sx={{
        width: 18,
        height: 18,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: '#FFFFFF',
        border: `1.5px solid ${checked ? BLUE : '#C7C7CC'}`,
        borderRadius: 0,
        boxSizing: 'border-box',
      }}
    >
      {checked && <Iconify icon="eva:checkmark-fill" width={14} sx={{ color: BLUE }} />}
    </Box>
  );
}

SquareCheckIcon.propTypes = { checked: PropTypes.bool };
