import dayjs from 'dayjs';
import { useState } from 'react';
import PropTypes from 'prop-types';
import { PDFViewer } from '@react-pdf/renderer';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import useGetInvoiceById from 'src/hooks/use-get-invoice';
import { formatReceiptAmount } from 'src/hooks/use-get-reimbursements';

import Iconify from 'src/components/iconify';

import InvoicePDF from 'src/sections/invoice/invoice-pdf';

import DetailCard from './campaign-log-detail-card';
import PreviewFrame from './campaign-log-preview-frame';
import { renderChip } from './campaign-log-render-utils';

const STATUS_TEXT = {
  draft: '#6E6E73',
  pending: '#B54708',
  pending_approval: '#B54708',
  pending_payment: '#B54708',
  approved: '#22C55E',
  paid: '#22C55E',
  rejected: '#B42318',
};

const LINE_SX = { height: 4, borderRadius: 1, bgcolor: '#EDEDEF' };

// Paper-style thumbnail of the invoice, clicks open the full PDF
function InvoiceSheet({ invoice }) {
  return (
    <Stack
      spacing={0.75}
      sx={{ width: 112, height: 148, p: 1.25, bgcolor: '#FFFFFF', borderRadius: 0.5, boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
    >
      <Typography sx={{ fontSize: 8, fontWeight: 700, letterSpacing: 0.6, color: '#8E33FF' }}>INVOICE</Typography>
      <Typography sx={{ fontSize: 9, fontWeight: 600, color: '#221F20' }}>{invoice.invoiceNumber}</Typography>
      <Box sx={{ ...LINE_SX, width: '70%' }} />
      <Box sx={{ ...LINE_SX, width: '50%' }} />
      <Box sx={{ flex: 1 }} />
      <Box sx={{ ...LINE_SX, width: '100%' }} />
      <Box sx={{ ...LINE_SX, width: '100%' }} />
      <Stack direction="row" justifyContent="space-between" sx={{ pt: 0.5, borderTop: '1px solid #EDEDEF' }}>
        <Typography sx={{ fontSize: 7, color: '#8E8E93' }}>Total</Typography>
        <Typography sx={{ fontSize: 8, fontWeight: 700, color: '#221F20' }}>
          {formatReceiptAmount(invoice.amount, invoice.currency)}
        </Typography>
      </Stack>
    </Stack>
  );
}

InvoiceSheet.propTypes = {
  invoice: PropTypes.object.isRequired,
};

function InvoicePdfDialog({ invoiceId, open, onClose }) {
  const { invoice, isLoading } = useGetInvoiceById(open ? invoiceId : null);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{ sx: { bgcolor: '#F4F4F4', borderRadius: 2, height: '90vh', overflow: 'hidden' } }}
    >
      <IconButton onClick={onClose} sx={{ position: 'absolute', right: 12, top: 12, color: '#636366', zIndex: 1 }}>
        <Iconify icon="eva:close-fill" width={22} />
      </IconButton>
      <Box sx={{ height: 1, pt: 6, pb: 2, px: 2 }}>
        {open && isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 1 }}>
            <Typography sx={{ color: '#8E8E93' }}>Loading invoice...</Typography>
          </Box>
        )}
        {open && invoice && (
          <PDFViewer width="100%" height="100%" style={{ border: 'none' }}>
            <InvoicePDF invoice={invoice} currentStatus={invoice.status} />
          </PDFViewer>
        )}
      </Box>
    </Dialog>
  );
}

InvoicePdfDialog.propTypes = {
  invoiceId: PropTypes.string,
  open: PropTypes.bool,
  onClose: PropTypes.func,
};

export default function DetailInvoiceSection({ invoice, invoices, invoicesLoading }) {
  const [pdfOpen, setPdfOpen] = useState(false);

  const targetNum = invoice?.invoiceNumber?.trim()?.toUpperCase();
  const matched = invoices?.find((inv) => inv.invoiceNumber?.trim()?.toUpperCase() === targetNum);
  const status = matched?.status?.toLowerCase();

  const renderBody = () => {
    if (invoicesLoading && !matched) {
      return <Typography sx={{ fontSize: 12, color: '#8E8E93' }}>Loading invoice...</Typography>;
    }

    if (!matched) {
      return <Typography sx={{ fontSize: 12, color: '#8E8E93' }}>This invoice is no longer available.</Typography>;
    }

    return (
      <>
        <PreviewFrame onClick={() => setPdfOpen(true)} openIcon="solar:eye-linear">
          <InvoiceSheet invoice={matched} />
        </PreviewFrame>

        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mt: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: 13, fontWeight: 600, color: '#221F20' }}>
              {matched.invoiceNumber}
            </Typography>
            {matched.dueDate && (
              <Typography sx={{ fontSize: 12, color: '#8E8E93' }}>
                Due {dayjs(matched.dueDate).format('MMM D, YYYY')}
              </Typography>
            )}
          </Box>
          <Stack alignItems="flex-end" spacing={0.5} sx={{ flexShrink: 0 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#221F20' }}>
              {formatReceiptAmount(matched.amount, matched.currency)}
            </Typography>
            {status && renderChip(matched.id, status.replace(/_/g, ' '), STATUS_TEXT[status] || '#6E6E73')}
          </Stack>
        </Stack>
      </>
    );
  };

  return (
    <>
      <DetailCard icon="solar:bill-list-bold" iconColor="#8E33FF" label="Invoice">
        {renderBody()}
      </DetailCard>
      <InvoicePdfDialog invoiceId={matched?.id} open={pdfOpen} onClose={() => setPdfOpen(false)} />
    </>
  );
}

DetailInvoiceSection.propTypes = {
  invoice: PropTypes.object,
  invoices: PropTypes.array,
  invoicesLoading: PropTypes.bool,
};
