import PropTypes from 'prop-types';
import { m, AnimatePresence } from 'framer-motion';

import { Box, Typography } from '@mui/material';

import { ROW_MOTION, nonPlatformChipSx } from '../constants';
import CreatorScrapeRow from '../../guest-extraction/creator-scrape-row';

function NonPlatformRow({ conflict, children }) {
  return (
    <>
      <Box component="span" sx={nonPlatformChipSx}>
        Non-platform creator
      </Box>
      {children}
      {conflict && (
        <Typography sx={{ mt: 1, color: '#D4321C', fontSize: 13, lineHeight: '18px' }}>
          {conflict}
        </Typography>
      )}
    </>
  );
}

NonPlatformRow.propTypes = {
  conflict: PropTypes.string,
  children: PropTypes.node,
};

const rowSx = { borderBottom: '1px solid #e7e7e7', pb: 2, overflow: 'hidden' };

export default function NonPlatformRows({ nonPlatform, conflictOf, disabled }) {
  const { rows, saving, machine } = nonPlatform;

  return (
    <AnimatePresence initial={false}>
      {rows.map((row) => (
        <Box key={`guest-${row.id}`} component={m.div} {...ROW_MOTION} sx={rowSx}>
          <NonPlatformRow conflict={conflictOf(row)}>
            <CreatorScrapeRow
              row={row}
              isDuplicate={machine.duplicateIds.includes(row.id)}
              disabled={disabled || saving}
              dispatch={machine.dispatch}
              onLinkChange={machine.setLink}
              onRetry={machine.fetchRow}
            />
          </NonPlatformRow>
        </Box>
      ))}
    </AnimatePresence>
  );
}

NonPlatformRows.propTypes = {
  nonPlatform: PropTypes.object.isRequired,
  conflictOf: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};
