import PropTypes from 'prop-types';

import { Box, Stack, Skeleton } from '@mui/material';

import { getSkeletonCount } from './campaign-cache';
import { SHEET_HEAD_SX } from '../masterlist-sheet/sheet-columns';

const BORDER = '#E7E7E7';
const ROW_HEIGHT = 40;

const COLUMNS = [
  { key: 'no', label: 'No.', width: 48, align: 'center' },
  { key: 'name', label: 'Name', width: 230 },
  { key: 'status', label: 'Status', width: 170, chip: true },
  { key: 'outreach', label: 'Outreach', width: 150, chip: true },
  { key: 'platform', label: 'Platform', width: 110 },
  { key: 'handle', label: 'Handle', width: 170 },
  { key: 'followers', label: 'Followers', width: 90, align: 'right' },
  { key: 'er', label: 'ER / Views', width: 90, align: 'right' },
  { key: 'tier', label: 'Tier', width: 100 },
  { key: 'credits', label: 'Credits', width: 76, align: 'right' },
  { key: 'products', label: 'Products', width: 200 },
];

const TABLE_WIDTH = COLUMNS.reduce((sum, c) => sum + c.width, 0);

const ROWS = [
  [110, 96, 84, 60, 96, 40, 36, 56, 20, 120],
  [140, 120, 96, 72, 80, 44, 32, 48, 20, 90],
  [96, 104, 76, 64, 110, 36, 40, 60, 20, 140],
  [124, 88, 90, 56, 88, 42, 34, 52, 20, 100],
  [132, 112, 80, 68, 102, 38, 38, 44, 20, 110],
];

const cellSx = {
  height: ROW_HEIGHT,
  px: 1,
  borderRight: `1px solid ${BORDER}`,
  borderBottom: `1px solid ${BORDER}`,
  bgcolor: '#FFFFFF',
  boxSizing: 'border-box',
  verticalAlign: 'middle',
};

const headSx = { ...SHEET_HEAD_SX, position: 'sticky', top: 0, zIndex: 2 };

const toolbarBoneSx = { borderRadius: 1.15, flexShrink: 0 };

function renderCell(column, bones, index) {
  if (column.key === 'no') return <Skeleton width={12} height={12} sx={{ mx: 'auto' }} />;
  if (column.key === 'name') {
    return (
      <Stack direction="row" alignItems="center" spacing={1}>
        <Skeleton variant="circular" width={24} height={24} sx={{ flexShrink: 0 }} />
        <Skeleton width={bones[0]} height={14} />
      </Stack>
    );
  }
  const width = bones[index - 1];
  if (column.chip) {
    return <Skeleton variant="rounded" width={width} height={24} sx={{ borderRadius: 0.8 }} />;
  }
  return <Skeleton width={width} height={14} sx={{ ml: column.align === 'right' ? 'auto' : 0 }} />;
}

export default function MasterlistSheetSkeleton({ campaignId }) {
  const count = getSkeletonCount(campaignId, 'pitchCount', { fallback: 8, max: 14 });

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Skeleton
          variant="rounded"
          height={40}
          sx={{ ...toolbarBoneSx, width: { xs: '100%', sm: 300 } }}
        />
        <Box sx={{ flex: 1 }} />
        <Skeleton
          variant="rounded"
          width={140}
          height={40}
          sx={{ ...toolbarBoneSx, display: { xs: 'none', sm: 'block' } }}
        />
        <Skeleton
          variant="rounded"
          width={170}
          height={40}
          sx={{ ...toolbarBoneSx, display: { xs: 'none', sm: 'block' } }}
        />
      </Stack>

      <Box
        aria-busy
        aria-label="Loading creators"
        sx={{
          border: `1px solid ${BORDER}`,
          borderRadius: 1,
          overflow: 'hidden',
          bgcolor: '#FFFFFF',
        }}
      >
        <Box
          component="table"
          sx={{
            borderCollapse: 'separate',
            borderSpacing: 0,
            tableLayout: 'fixed',
            width: `max(100%, ${TABLE_WIDTH}px)`,
          }}
        >
          <colgroup>
            {COLUMNS.map((c) => (
              <col key={c.key} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <Box key={c.key} component="th" sx={{ ...headSx, textAlign: c.align ?? 'left' }}>
                  {c.label}
                </Box>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: count }, (_, row) => ROWS[row % ROWS.length]).map(
              (bones, row) => (
                <tr key={row}>
                  {COLUMNS.map((c, index) => (
                    <Box key={c.key} component="td" sx={cellSx}>
                      {renderCell(c, bones, index)}
                    </Box>
                  ))}
                </tr>
              )
            )}
          </tbody>
        </Box>
      </Box>
    </Stack>
  );
}

MasterlistSheetSkeleton.propTypes = { campaignId: PropTypes.string };
