import PropTypes from 'prop-types';
import React, { useState } from 'react';

import { Stack, Button } from '@mui/material';

import { VIEW_BUTTON_SX, ACTION_BUTTON_SX } from '../../master-list-row-kit';
import PitchRemovalDialog, { isApprovedPitch } from './pitch-removal-dialog';

const disabledSx = (shadow) => ({
  '&.Mui-disabled': {
    bgcolor: '#bdbdbd',
    color: '#fff',
    boxShadow: `inset 0px -3px 0px rgba(0, 0, 0, ${shadow})`,
    cursor: 'not-allowed',
    pointerEvents: 'auto',
  },
});

const V3PitchActions = ({ pitch, onViewPitch, campaignId, onRemoved, isDisabled = false }) => {
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  // Approved creators get Withdraw; everyone else gets Remove.
  const isApproved = isApprovedPitch(pitch);

  return (
    <>
      <Stack direction="column" spacing={0.75} alignItems="flex-end">
        <Button onClick={() => onViewPitch(pitch)} sx={VIEW_BUTTON_SX}>
          View
        </Button>
        <Button
          onClick={(e) => {
            e.stopPropagation();
            setConfirmDialogOpen(true);
          }}
          disabled={isDisabled}
          sx={{
            ...ACTION_BUTTON_SX,
            cursor: isDisabled ? 'not-allowed' : 'pointer',
            border: 'none',
            color: '#fff',
            bgcolor: isApproved ? '#D4321C' : '#3A3A3C',
            boxShadow: 'inset 0px -3px 0px rgba(0, 0, 0, 0.45)',
            '&:hover': {
              bgcolor: isApproved ? '#B71C1C' : '#2C2C2C',
              boxShadow: 'inset 0px -3px 0px rgba(0, 0, 0, 0.45)',
            },
            ...disabledSx(0.25),
          }}
        >
          {isApproved ? 'Withdraw' : 'Remove'}
        </Button>
      </Stack>

      <PitchRemovalDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        pitch={pitch}
        campaignId={campaignId}
        onDone={onRemoved}
      />
    </>
  );
};

export default V3PitchActions;

V3PitchActions.propTypes = {
  pitch: PropTypes.object.isRequired,
  onViewPitch: PropTypes.func.isRequired,
  campaignId: PropTypes.string.isRequired,
  onRemoved: PropTypes.func,
  isDisabled: PropTypes.bool,
};
