import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import Iconify from 'src/components/iconify';

// Titled card used for every section of the log detail panel
export default function DetailCard({ icon, iconColor, label, action, children }) {
  return (
    <Box
      sx={{
        bgcolor: '#FFFFFF',
        borderRadius: 1.5,
        border: '1px solid #E7E7E9',
        overflow: 'hidden',
        mb: 1,
      }}
    >
      <Box
        sx={{
          bgcolor: '#F7F7F8',
          borderBottom: '1px solid #E7E7E9',
          px: 1.5,
          py: 0.75,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
        }}
      >
        <Iconify icon={icon} width={15} sx={{ color: iconColor || '#636366' }} />
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#221F20' }}>{label}</Typography>
        {action && <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center' }}>{action}</Box>}
      </Box>
      <Box sx={{ px: 1.5, py: 1.25 }}>{children}</Box>
    </Box>
  );
}

DetailCard.propTypes = {
  icon: PropTypes.string.isRequired,
  iconColor: PropTypes.string,
  label: PropTypes.string.isRequired,
  action: PropTypes.node,
  children: PropTypes.node,
};
