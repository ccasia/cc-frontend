import dayjs from 'dayjs';
import PropTypes from 'prop-types';
import { useMemo, useState } from 'react';

import {
  Box,
  Stack,
  Table,
  Avatar,
  Button,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  Typography,
  ButtonBase,
  ListItemText,
  TableContainer,
} from '@mui/material';

import {
  sumReceipts,
  formatReceiptAmount,
  RECEIPT_TRACKER_ORDER,
  RECEIPT_TRACKER_STATUS,
  getReceiptWaitingSince,
  getReceiptTrackerStatus,
} from 'src/hooks/use-get-reimbursements';

import { COLORS } from 'src/sections/campaign/reimbursement/reimbursement-styles';

// ----------------------------------------------------------------------

// A creator who hasn't acted for this long is flagged red
const LATE_AFTER_DAYS = 7;

const daysSince = (date) => (date ? dayjs().diff(dayjs(date), 'day') : null);

// Same lipped buttons as the rest of the invoice table
export const ROW_BUTTON_SX = {
  textTransform: 'none',
  fontWeight: 700,
  px: 1.5,
  fontSize: '0.85rem',
  height: '32px',
  minWidth: '65px',
  borderRadius: 0.8,
  bgcolor: 'white',
  color: '#221f20',
  border: '1px solid #e0e0e0',
  borderBottom: '3px solid #e0e0e0',
  whiteSpace: 'nowrap',
};

export const ROW_PRIMARY_BUTTON_SX = {
  ...ROW_BUTTON_SX,
  bgcolor: COLORS.brand,
  color: COLORS.white,
  border: `1px solid ${COLORS.brand}`,
  borderBottom: `3px solid ${COLORS.brandDark}`,
  '&:hover': { bgcolor: COLORS.brandDark },
};

// ----------------------------------------------------------------------

/**
 * One line under an invoice's status: where the round's receipts are and how long it's waited,
 * e.g. "● Not uploaded · 9d" or "● Needs review · 2 to review".
 */
export function ReceiptStatusLine({ round, sx }) {
  const status = getReceiptTrackerStatus(round);
  const { label, color, owner } = RECEIPT_TRACKER_STATUS[status];

  const days = daysSince(getReceiptWaitingSince(round, status));
  const isLate = owner === 'creator' && days !== null && days >= LATE_AFTER_DAYS;

  let detail = '';
  if (status === 'REVIEW') {
    const pending = round.receipts.filter((receipt) => receipt.status === 'PENDING_REVIEW').length;
    detail = `${pending} to review`;
  } else if (owner === 'creator' && days !== null) {
    detail = `${days}d`;
  }

  return (
    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 0.75, ...sx }}>
      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
      <Typography
        variant="caption"
        sx={{ fontWeight: 600, color: '#221f20', whiteSpace: 'nowrap', lineHeight: 1.4 }}
      >
        {label}
        {detail && (
          <Box
            component="span"
            sx={{
              ml: 0.5,
              fontWeight: isLate ? 600 : 500,
              color: isLate ? COLORS.dangerText : 'text.secondary',
            }}
          >
            · {detail}
          </Box>
        )}
      </Typography>
    </Stack>
  );
}

ReceiptStatusLine.propTypes = { round: PropTypes.object, sx: PropTypes.object };

// ----------------------------------------------------------------------

// "3 receipts" with "2 approved · 1 rejected" underneath
const RECEIPT_COUNT_LABELS = [
  ['APPROVED', 'approved'],
  ['PENDING_REVIEW', 'pending'],
  ['REJECTED', 'rejected'],
  ['DRAFT', 'draft'],
];

function ReceiptCount({ receipts }) {
  if (!receipts.length) {
    return (
      <Typography variant="body2" sx={{ color: 'text.disabled' }}>
        None yet
      </Typography>
    );
  }

  const breakdown = RECEIPT_COUNT_LABELS.map(([status, label]) => {
    const count = receipts.filter((receipt) => receipt.status === status).length;
    return count ? `${count} ${label}` : null;
  })
    .filter(Boolean)
    .join(' · ');

  return (
    <ListItemText
      primary={`${receipts.length} ${receipts.length === 1 ? 'receipt' : 'receipts'}`}
      secondary={breakdown}
      primaryTypographyProps={{ typography: 'body2', noWrap: true }}
      secondaryTypographyProps={{ mt: 0.5, component: 'span', typography: 'caption' }}
    />
  );
}

ReceiptCount.propTypes = { receipts: PropTypes.array };

const HEAD_CELL_SX = {
  py: 1,
  color: '#221f20',
  fontWeight: 600,
  bgcolor: '#f5f5f5',
  whiteSpace: 'nowrap',
  borderBottom: '1px solid',
  borderColor: 'divider',
};

// ----------------------------------------------------------------------

/**
 * The Invoices tab's "Receipts" filter: every creator who has to send receipts and where
 * they're stuck.
 */
export default function InvoiceReceiptsPanel({ rounds, search, onOpenReceipts }) {
  const [statusFilter, setStatusFilter] = useState(null);

  const rows = useMemo(
    () =>
      rounds.map((round) => {
        const status = getReceiptTrackerStatus(round);
        return { round, status, waitingSince: getReceiptWaitingSince(round, status) };
      }),
    [rounds]
  );

  const counts = useMemo(
    () =>
      RECEIPT_TRACKER_ORDER.reduce(
        (acc, key) => ({ ...acc, [key]: rows.filter((row) => row.status === key).length }),
        {}
      ),
    [rows]
  );

  const shown = useMemo(() => {
    const query = (search || '').trim().toLowerCase();

    return rows
      .filter((row) => !statusFilter || row.status === statusFilter)
      .filter((row) => !query || (row.round.user?.name || '').toLowerCase().includes(query))
      .sort(
        (a, b) =>
          RECEIPT_TRACKER_STATUS[a.status].order - RECEIPT_TRACKER_STATUS[b.status].order ||
          // Longest wait first
          (a.waitingSince?.getTime() ?? Infinity) - (b.waitingSince?.getTime() ?? Infinity)
      );
  }, [rows, statusFilter, search]);

  const chips = [
    { key: null, label: 'All', count: rows.length },
    ...RECEIPT_TRACKER_ORDER.map((key) => ({
      key,
      label: RECEIPT_TRACKER_STATUS[key].label,
      color: RECEIPT_TRACKER_STATUS[key].color,
      count: counts[key],
    })),
  ];

  return (
    <Box sx={{ mb: 3 }}>
      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 2 }}>
        {chips.map(({ key, label, color, count }) => {
          const active = statusFilter === key;
          return (
            <ButtonBase
              key={label}
              disabled={key !== null && !count}
              onClick={() => setStatusFilter(active ? null : key)}
              sx={{
                gap: 0.75,
                px: 1.25,
                py: 0.5,
                borderRadius: 99,
                fontSize: '0.8rem',
                fontWeight: 500,
                color: active ? '#221f20' : '#637381',
                bgcolor: active ? COLORS.surfaceSubtle : 'white',
                border: `1px solid ${active ? '#221f20' : '#e7e7e7'}`,
                '&.Mui-disabled': { opacity: 0.45 },
              }}
            >
              {color && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />}
              {label}
              <Box component="span" sx={{ fontWeight: 700, color: '#221f20' }}>
                {count}
              </Box>
            </ButtonBase>
          );
        })}
      </Stack>

      <TableContainer sx={{ minWidth: 1000 }}>
        <Table sx={{ width: '100%', borderCollapse: 'collapse' }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 300, borderRadius: '10px 0 0 10px' }}>
                Creator
              </TableCell>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 200 }}>Receipt status</TableCell>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 160 }}>Receipts</TableCell>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 120 }}>Claimed</TableCell>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 160 }}>Invoice</TableCell>
              <TableCell sx={{ ...HEAD_CELL_SX, width: 140, borderRadius: '0 10px 10px 0' }}>
                Actions
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {shown.map(({ round, status }) => {
              const hasReceipts = round.receipts.length > 0;
              const invoice = round.reimbursementInvoice || round.invoice;

              return (
                <TableRow
                  key={round.agreementId}
                  sx={{
                    bgcolor: status === 'REVIEW' ? '#FFFBF2' : 'transparent',
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    '& td': { py: 2 },
                  }}
                >
                  <TableCell sx={{ display: 'flex', alignItems: 'center' }}>
                    <Avatar src={round.user?.photoURL} alt={round.user?.name} sx={{ mr: 2 }}>
                      {round.user?.name?.charAt(0).toUpperCase()}
                    </Avatar>
                    <ListItemText
                      disableTypography
                      primary={
                        <Typography variant="body2" noWrap sx={{ mt: 1 }}>
                          {round.user?.name}
                        </Typography>
                      }
                      secondary={
                        <Typography variant="body2" sx={{ color: 'text.disabled', mt: 0.5 }}>
                          Agreement {round.round}
                        </Typography>
                      }
                    />
                  </TableCell>

                  <TableCell>
                    <ReceiptStatusLine round={round} sx={{ mt: 0 }} />
                  </TableCell>

                  <TableCell>
                    <ReceiptCount receipts={round.receipts} />
                  </TableCell>

                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {hasReceipts ? (
                      formatReceiptAmount(sumReceipts(round.receipts), round.currency)
                    ) : (
                      <Typography variant="body2" sx={{ color: 'text.disabled' }}>
                        —
                      </Typography>
                    )}
                  </TableCell>

                  <TableCell>
                    {invoice ? (
                      <ListItemText
                        primary={invoice.invoiceNumber}
                        secondary={invoice.status}
                        primaryTypographyProps={{ typography: 'body2', noWrap: true }}
                        secondaryTypographyProps={{
                          mt: 0.5,
                          component: 'span',
                          typography: 'caption',
                          textTransform: 'capitalize',
                        }}
                      />
                    ) : (
                      <Typography variant="body2" sx={{ color: '#B7791F', fontWeight: 600 }}>
                        On hold
                      </Typography>
                    )}
                  </TableCell>

                  <TableCell>
                    {hasReceipts && (
                      <Button
                        onClick={() => onOpenReceipts(round.agreementId)}
                        sx={status === 'REVIEW' ? ROW_PRIMARY_BUTTON_SX : ROW_BUTTON_SX}
                      >
                        {status === 'REVIEW' ? 'Review' : 'Receipts'}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}

            {!shown.length && (
              <TableRow>
                <TableCell colSpan={6} sx={{ py: 6, textAlign: 'center', color: 'text.disabled' }}>
                  No creators here.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

InvoiceReceiptsPanel.propTypes = {
  // Only rounds with receipts required, from useGetReimbursements(campaignId)
  rounds: PropTypes.array,
  search: PropTypes.string,
  onOpenReceipts: PropTypes.func,
};
