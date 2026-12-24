import React from 'react';
import PropTypes from 'prop-types';

import { Box } from '@mui/material';

import { getStatusChip } from '../utils/utils';

const StatusDot = ({ status, size = 8, forClient = false }) => (
  <Box
    component="span"
    sx={{
      width: size,
      height: size,
      flexShrink: 0,
      borderRadius: '50%',
      bgcolor: getStatusChip(status, forClient).color,
    }}
  />
);

export default StatusDot;

StatusDot.propTypes = {
  status: PropTypes.string,
  size: PropTypes.number,
  forClient: PropTypes.bool,
};
