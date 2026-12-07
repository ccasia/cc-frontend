import PropTypes from 'prop-types';

import Box from '@mui/material/Box';

import Iconify from 'src/components/iconify';

// Grey preview box shared by the receipt and invoice cards; shows an open badge on hover
export default function PreviewFrame({ href, onClick, openIcon = 'eva:external-link-outline', children }) {
  const linkProps = href ? { component: 'a', href, target: '_blank', rel: 'noopener' } : { component: 'button', type: 'button', onClick };

  return (
    <Box
      {...linkProps}
      sx={{
        position: 'relative',
        width: 1,
        height: 180,
        p: 0,
        border: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 1,
        bgcolor: '#F4F4F5',
        overflow: 'hidden',
        cursor: 'pointer',
        '&:hover .preview-open': { opacity: 1 },
      }}
    >
      {children}

      <Box
        className="preview-open"
        sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          width: 28,
          height: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '50%',
          bgcolor: '#FFFFFF',
          color: '#636366',
          boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
          opacity: 0,
          transition: 'opacity 0.15s',
        }}
      >
        <Iconify icon={openIcon} width={16} />
      </Box>
    </Box>
  );
}

PreviewFrame.propTypes = {
  href: PropTypes.string,
  onClick: PropTypes.func,
  openIcon: PropTypes.string,
  children: PropTypes.node,
};
