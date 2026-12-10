import { useState } from 'react';
import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import {
  sumReceipts,
  isPdfReceipt,
  RECEIPT_STATUS,
  formatReceiptAmount,
  useGetReimbursements,
} from 'src/hooks/use-get-reimbursements';

import Iconify from 'src/components/iconify';

import DetailCard from './campaign-log-detail-card';
import PreviewFrame from './campaign-log-preview-frame';
import { renderChip } from './campaign-log-render-utils';
import { findLogReceipts } from './campaign-log-detail-utils';

// Darker text shades so status chips pass 4.5:1 on white
const STATUS_TEXT = { DRAFT: '#6E6E73', PENDING_REVIEW: '#B54708', APPROVED: '#22C55E', REJECTED: '#B42318' };
const statusChipColor = (status) => STATUS_TEXT[status] || RECEIPT_STATUS[status]?.color;

function ReceiptPreview({ receipt }) {
  const [failed, setFailed] = useState(false);
  const isPdf = isPdfReceipt(receipt);

  return (
    <PreviewFrame href={receipt.fileUrl}>
      {!isPdf && !failed ? (
        <Box
          component="img"
          src={receipt.fileUrl}
          alt={receipt.fileName}
          onError={() => setFailed(true)}
          sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
        />
      ) : (
        <Stack alignItems="center" spacing={0.5} sx={{ color: '#8E8E93', px: 2 }}>
          <Iconify icon={isPdf ? 'solar:file-text-bold' : 'solar:gallery-remove-bold'} width={32} />
          <Typography sx={{ fontSize: 12, textAlign: 'center' }}>{receipt.fileName}</Typography>
        </Stack>
      )}
    </PreviewFrame>
  );
}

ReceiptPreview.propTypes = {
  receipt: PropTypes.object.isRequired,
};

function ReceiptItem({ receipt }) {
  const status = RECEIPT_STATUS[receipt.status];

  return (
    <Box>
      <ReceiptPreview receipt={receipt} />

      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mt: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: '#221F20' }}>
            {receipt.description}
          </Typography>
          <Typography sx={{ fontSize: 12, color: '#8E8E93' }}>{receipt.reference}</Typography>
        </Box>
        <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#221F20' }}>
            {formatReceiptAmount(receipt.amount, receipt.currency)}
          </Typography>
          {status && renderChip(receipt.id, status.label, statusChipColor(receipt.status))}
        </Stack>
      </Stack>

      {receipt.status === 'REJECTED' && receipt.rejectionReason && (
        <Typography sx={{ fontSize: 12, color: '#B42318', mt: 0.5 }}>{receipt.rejectionReason}</Typography>
      )}
    </Box>
  );
}

ReceiptItem.propTypes = {
  receipt: PropTypes.object.isRequired,
};

export default function DetailReceiptSection({ log, campaignId, creatorName }) {
  const { reimbursementRounds, reimbursementsLoading } = useGetReimbursements(campaignId);
  const receipts = findLogReceipts(log, reimbursementRounds, creatorName);

  const renderBody = () => {
    if (reimbursementsLoading) {
      return <Typography sx={{ fontSize: 12, color: '#8e8e93' }}>Loading receipts...</Typography>;
    }

    if (!receipts.length) {
      return <Typography sx={{ fontSize: 12, color: '#8e8e93' }}>This receipt is no longer available.</Typography>;
    }

    return (
      <Stack spacing={2}>
        {receipts.map((receipt) => (
          <ReceiptItem key={receipt.id} receipt={receipt} />
        ))}

        {receipts.length > 1 && (
          <Stack direction="row" justifyContent="space-between" sx={{ pt: 1.25, borderTop: '1px solid #F0F0F0' }}>
            <Typography sx={{ fontSize: 13, color: '#636366' }}>Total</Typography>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#221F20' }}>
              {formatReceiptAmount(sumReceipts(receipts), receipts[0].currency)}
            </Typography>
          </Stack>
        )}
      </Stack>
    );
  };

  return (
    <DetailCard
      icon="solar:document-medicine-bold"
      iconColor="#006C9C"
      label={receipts.length > 1 ? `Receipts (${receipts.length})` : 'Receipt'}
    >
      {renderBody()}
    </DetailCard>
  );
}

DetailReceiptSection.propTypes = {
  log: PropTypes.object.isRequired,
  campaignId: PropTypes.string,
  creatorName: PropTypes.string,
};
