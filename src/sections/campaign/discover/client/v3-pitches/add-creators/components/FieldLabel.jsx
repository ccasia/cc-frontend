import PropTypes from 'prop-types';

import { Box, Stack, Typography } from '@mui/material';

export default function FieldLabel({ text, provenance, hint }) {
  const label = (
    <Typography
      sx={{
        mb: hint ? 0 : '4px',
        display: 'block',
        color: '#636366',
        fontSize: '12px !important',
        lineHeight: '16px',
        fontWeight: 500,
      }}
    >
      {text}
      {provenance ? (
        <Box component="span" sx={{ fontStyle: 'italic', fontWeight: 400 }}>
          {` (${provenance})`}
        </Box>
      ) : null}
    </Typography>
  );

  if (!hint) return label;

  return (
    <Stack direction="row" alignItems="center" spacing={0.25} sx={{ mb: '4px', height: '16px' }}>
      {label}
      {hint}
    </Stack>
  );
}

FieldLabel.propTypes = {
  text: PropTypes.string.isRequired,
  provenance: PropTypes.string,
  hint: PropTypes.node,
};
