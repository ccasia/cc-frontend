import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import Iconify from 'src/components/iconify';

// Titled card used for every section of the log detail panel
export default function DetailCard({ icon, iconColor, headerBg, label, action, children }) {
  return (
    <Box
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: 1.5,
        border: '1px solid #F0F0F0',
        overflow: 'hidden',
        mb: 1,
      }}
    >
      <Box
        sx={{
          bgcolor: headerBg || '#F4F4F5',
          px: 1.5,
          py: 0.5,
          display: 'flex',
          alignItems: 'center',
          gap: 0.625,
        }}
      >
        <Iconify icon={icon} width={13} sx={{ color: iconColor || '#8e8e93' }} />
        <Typography
          sx={{
            fontSize: 11,
            fontWeight: 700,
            color: iconColor || '#8e8e93',
            textTransform: 'uppercase',
            letterSpacing: 0.3,
          }}
        >
          {label}
        </Typography>
        {action && <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center' }}>{action}</Box>}
      </Box>
      <Box sx={{ px: 1.5, py: 1.25 }}>{children}</Box>
    </Box>
  );
}

DetailCard.propTypes = {
  icon: PropTypes.string.isRequired,
  iconColor: PropTypes.string,
  headerBg: PropTypes.string,
  label: PropTypes.string.isRequired,
  action: PropTypes.node,
  children: PropTypes.node,
};
