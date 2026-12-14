import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Skeleton from '@mui/material/Skeleton';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import InputAdornment from '@mui/material/InputAdornment';
import TableContainer from '@mui/material/TableContainer';

import Iconify from 'src/components/iconify';

import { StaticToolbar } from './static-list-toolbar';
import { useColumnOrder } from '../agreement-column-reorder';
import { SHEET_HEAD_SX } from '../masterlist-sheet/sheet-columns';
import { getSkeletonCount, readCampaignCache } from './campaign-cache';

const CHECKBOX_CELL_SX = { width: 40, minWidth: 40, pl: 1.5, pr: 0 };
const INDEX_CELL_SX = { width: 44, minWidth: 44, px: 0.5, textAlign: 'center' };
const STATUS_CELL_PX = { xs: 0, sm: 2 };
const CHIP_HEIGHT = 31;

const HEADER_SX = { ...SHEET_HEAD_SX, py: 0, px: 2 };

const COLUMN_LABELS = {
  creator: 'Creator',
  tier: 'Tier',
  outreach: 'Outreach',
  status: 'Status',
  budget: 'Budget',
  price: 'Price',
  receipt: 'Receipt',
};

const ROWS = [
  { name: 120, email: 160, tier: 64, outreach: 96, status: 112, amount: 72, cta: 132, view: true },
  { name: 96, email: 140, tier: 52, outreach: 80, status: 88, amount: 64, cta: 132, view: false },
  { name: 140, email: 176, tier: 70, outreach: 104, status: 120, amount: 80, cta: 96, view: true },
  { name: 104, email: 128, tier: 58, outreach: 88, status: 96, amount: 68, cta: 132, view: false },
  { name: 88, email: 150, tier: 66, outreach: 92, status: 104, amount: 76, cta: 96, view: true },
];

const BULK_ICON_URL = 'url(/assets/icons/overview/group2People.svg) center / contain no-repeat';
const BULK_ICON_SX = {
  width: 16,
  height: 16,
  bgcolor: 'currentColor',
  mask: BULK_ICON_URL,
  WebkitMask: BULK_ICON_URL,
};

// Same look as the toolbar buttons with nothing ticked, which is how the page opens.
const ICON_BUTTON_SX = {
  height: 40,
  px: '12px',
  borderRadius: '8px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  boxSizing: 'border-box',
  fontSize: '0.85rem',
  fontWeight: 600,
  whiteSpace: 'nowrap',
};

const BULK_SX = {
  ...ICON_BUTTON_SX,
  bgcolor: 'rgba(145, 158, 171, 0.24)',
  color: '#B0B0B1',
  border: '1px solid #EDEDED',
  pb: '3px',
};

const ADDITIONAL_SX = {
  ...ICON_BUTTON_SX,
  gap: '8px',
  color: '#FFFFFF',
  background:
    'linear-gradient(0deg, #B0B0B1, #B0B0B1), linear-gradient(0deg, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6))',
  boxShadow: '0px -3px 0px 0px #0000001A inset',
  pb: '3px',
};

// Before the campaign loads, the last known campaign flags pick the columns.
function useFallbackColumns(campaignId) {
  const { columnOrder } = useColumnOrder();
  const cached = readCampaignCache(campaignId);
  return columnOrder.filter(
    (id) =>
      (id !== 'tier' || cached.isCreditTier) &&
      (id !== 'receipt' || cached.submissionVersion === 'v4')
  );
}

export default function CampaignAgreementsSkeleton({ columns: knownColumns, campaignId }) {
  const fallbackColumns = useFallbackColumns(campaignId);
  const columns = knownColumns ?? fallbackColumns;
  const count = getSkeletonCount(campaignId, 'agreementCount', { fallback: 5, max: 8 });

  const renderHeader = (id) => (
    <TableCell
      key={id}
      sx={{
        ...HEADER_SX,
        ...(id === 'creator' && {
          width: { xs: '25%', sm: 'auto' },
          minWidth: { xs: 120, sm: 'auto' },
        }),
        ...(id === 'status' && { px: STATUS_CELL_PX }),
        ...(id === 'receipt' && { textAlign: 'center' }),
      }}
    >
      {COLUMN_LABELS[id]}
    </TableCell>
  );

  const renderCell = (id, row) => {
    switch (id) {
      case 'creator':
        return (
          <Stack direction="row" alignItems="center" spacing={1}>
            <Skeleton variant="circular" sx={{ width: 32, height: 32, flexShrink: 0 }} />
            <Stack spacing={0.75} justifyContent="center" sx={{ height: 36 }}>
              <Skeleton width={row.name} height={14} />
              <Skeleton width={row.email} height={12} />
            </Stack>
          </Stack>
        );
      case 'tier':
        return (
          <Stack spacing={1}>
            <Skeleton width={row.tier} height={13} />
            <Skeleton width={row.tier - 12} height={13} />
          </Stack>
        );
      case 'outreach':
        return <Skeleton width={row.outreach} height={CHIP_HEIGHT} sx={{ borderRadius: 0.8 }} />;
      case 'status':
        return <Skeleton width={row.status} height={CHIP_HEIGHT} sx={{ borderRadius: 0.8 }} />;
      case 'budget':
        return <Skeleton width={row.amount} height={14} />;
      case 'price':
        return <Skeleton width={row.amount - 8} height={14} />;
      case 'receipt':
        return (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Skeleton width={108} height={26} sx={{ borderRadius: 13 / 8 }} />
          </Box>
        );
      default:
        return null;
    }
  };

  return (
    <Box aria-busy="true" aria-label="Loading">
      <Stack direction="column" spacing={1.5}>
        <StaticToolbar
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'center' }}
          justifyContent="space-between"
          spacing={1.5}
        >
          <TextField
            size="small"
            placeholder="Search creators"
            sx={{ width: { xs: '100%', sm: 300 }, bgcolor: '#FFFFFF' }}
            inputProps={{ tabIndex: -1, readOnly: true }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon="eva:search-fill" width={18} sx={{ color: '#8E8E93' }} />
                </InputAdornment>
              ),
            }}
          />

          <Stack direction="row" alignItems="center" spacing={1}>
            <Box sx={BULK_SX}>
              <Box component="span" aria-hidden sx={{ ...BULK_ICON_SX, flexShrink: 0 }} />
              Send Bulk Agreement
            </Box>
            <Box sx={ADDITIONAL_SX}>
              <Box
                component="img"
                src="/assets/additional-ag.svg"
                alt=""
                sx={{ width: 14, height: 18 }}
              />
              Send Additional Agreement
            </Box>
          </Stack>
        </StaticToolbar>

        <TableContainer
          sx={{
            width: '100%',
            position: 'relative',
            overflow: 'auto',
            bgcolor: '#FFFFFF',
            borderRadius: 1,
          }}
        >
          <Table size="small" sx={{ borderCollapse: 'separate', borderSpacing: 0 }}>
            <TableHead>
              <TableRow sx={{ '&:last-of-type .MuiTableCell-root': { borderColor: '#E7E7E7' } }}>
                <TableCell
                  padding="checkbox"
                  sx={{ ...HEADER_SX, ...CHECKBOX_CELL_SX, borderRight: 'none' }}
                />
                <TableCell sx={{ ...HEADER_SX, ...INDEX_CELL_SX }}>No.</TableCell>
                {columns.map(renderHeader)}
                <TableCell
                  sx={{
                    ...HEADER_SX,
                    borderRight: 'none',
                    width: { xs: '15%', sm: 'auto' },
                    minWidth: { xs: 70, sm: 'auto' },
                  }}
                >
                  Agreement PDF
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {Array.from({ length: count }, (_, index) => ROWS[index % ROWS.length]).map(
                (row, index) => (
                  <TableRow key={index}>
                    <TableCell padding="checkbox" sx={CHECKBOX_CELL_SX}>
                      <Skeleton width={16} height={16} sx={{ borderRadius: 0.4 }} />
                    </TableCell>
                    <TableCell sx={INDEX_CELL_SX}>
                      <Skeleton width={10} height={12} sx={{ mx: 'auto' }} />
                    </TableCell>
                    {columns.map((id) => (
                      <TableCell key={id} sx={{ ...(id === 'status' && { px: STATUS_CELL_PX }) }}>
                        {renderCell(id, row)}
                      </TableCell>
                    ))}
                    <TableCell sx={{ pr: 0 }}>
                      <Stack direction="row" gap={1}>
                        {row.view && <Skeleton width={46} height={30} />}
                        <Skeleton width={row.cta} height={30} />
                      </Stack>
                    </TableCell>
                  </TableRow>
                )
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Stack>
    </Box>
  );
}

CampaignAgreementsSkeleton.propTypes = {
  columns: PropTypes.arrayOf(PropTypes.string),
  campaignId: PropTypes.string,
};
