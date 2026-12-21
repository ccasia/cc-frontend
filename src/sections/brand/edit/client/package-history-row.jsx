import dayjs from 'dayjs';
import PropTypes from 'prop-types';
import React, { useState } from 'react';

import { Box, Button, TableRow, TableCell, Typography } from '@mui/material';

import PackageEditDialog from './package-edit-dialog';
import { UI, Pill, smallButtonSx, primaryTextSx } from './client-detail-ui';

const STATUS = {
  INACTIVE: { label: 'Inactive', tone: 'default' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
};

export const formatPackageValue = (amount, currency) => {
  if (amount == null) return '—';
  const prefix = currency === 'MYR' ? 'RM ' : '$';
  return `${prefix}${new Intl.NumberFormat(currency === 'MYR' ? 'en-MY' : 'en-SG', {
    minimumFractionDigits: 2,
  }).format(amount)}`;
};

/** "27 days left" / "3 days overdue", and whether it needs attention. */
export const packageValidity = (expiredAt) => {
  if (!expiredAt) return { label: '—', tone: null };
  const days = dayjs(expiredAt).diff(dayjs(), 'day');
  if (dayjs().isAfter(dayjs(expiredAt), 'date')) {
    return { label: `${Math.abs(days)} days overdue`, tone: 'danger', days };
  }
  return { label: `${days} days left`, tone: days <= 30 ? 'warning' : null, days };
};

const PackageHistoryRow = ({ row, onEditSuccess }) => {
  const [openEditDialog, setOpenEditDialog] = useState(false);

  const {
    subscriptionId,
    creditsUsed,
    totalCredits,
    packagePrice,
    package: packageItem,
    customPackage,
    expiredAt,
    currency,
    status,
  } = row;

  const used = creditsUsed || 0;
  const available = Math.max((totalCredits || 0) - used, 0);
  const validity = packageValidity(expiredAt);
  const isActive = status === 'ACTIVE';

  const validityColor = {
    danger: '#B42318',
    warning: UI.warn,
  }[validity.tone];

  return (
    <>
      <TableRow sx={{ ...(!isActive && { opacity: 0.75 }) }}>
        <TableCell>
          <Typography sx={primaryTextSx}>
            {packageItem?.name || customPackage?.customName || 'Custom package'}
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: UI.muted, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
          >
            {subscriptionId || '—'}
          </Typography>
        </TableCell>

        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
          {formatPackageValue(packagePrice, currency)}
        </TableCell>

        <TableCell align="right">{used}</TableCell>

        <TableCell align="right">{available}</TableCell>

        <TableCell sx={{ whiteSpace: 'nowrap' }}>
          {isActive ? (
            <Box component="span" sx={{ color: validityColor || 'inherit' }}>
              {validity.label}
            </Box>
          ) : (
            <Pill tone={STATUS[status]?.tone}>{STATUS[status]?.label || status}</Pill>
          )}
        </TableCell>

        <TableCell align="right">
          <Button onClick={() => setOpenEditDialog(true)} sx={smallButtonSx}>
            Edit
          </Button>
        </TableCell>
      </TableRow>

      <PackageEditDialog
        open={openEditDialog}
        onClose={() => setOpenEditDialog(false)}
        packageData={row}
        onSuccess={() => {
          onEditSuccess?.();
          setOpenEditDialog(false);
        }}
      />
    </>
  );
};

export default PackageHistoryRow;

PackageHistoryRow.propTypes = {
  row: PropTypes.object,
  onEditSuccess: PropTypes.func,
};
