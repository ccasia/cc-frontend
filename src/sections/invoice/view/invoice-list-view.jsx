import PropTypes from 'prop-types';
import { useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import { useTheme } from '@mui/material';
import Button from '@mui/material/Button';
import Avatar from '@mui/material/Avatar';
import Tooltip from '@mui/material/Tooltip';
import TableRow from '@mui/material/TableRow';
import Container from '@mui/material/Container';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import ListItemText from '@mui/material/ListItemText';
import InputAdornment from '@mui/material/InputAdornment';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useBoolean } from 'src/hooks/use-boolean';
import { useResponsive } from 'src/hooks/use-responsive';
import useGetInvoiceStats from 'src/hooks/use-get-invoice-stats';
import { useGetAgreements } from 'src/hooks/agreement/use-get-agreements';
import useGetInvoicesByCampId from 'src/hooks/use-get-invoices-by-campId';
import {
  sumReceipts,
  formatReceiptAmount,
  useGetReimbursements,
  RECEIPT_TRACKER_STATUS,
  getReceiptWaitingSince,
  getReceiptTrackerStatus,
} from 'src/hooks/use-get-reimbursements';

import { formatCurrencyAmount } from 'src/utils/currency';
import axiosInstance, { endpoints } from 'src/utils/axios';
import { fDate, fTime, isAfter, isBetween } from 'src/utils/format-time';

import { _invoices } from 'src/_mock';
import { useAuthContext } from 'src/auth/hooks';
import useSocketContext from 'src/socket/hooks/useSocketContext';

import Iconify from 'src/components/iconify';
import Scrollbar from 'src/components/scrollbar';
import { useSnackbar } from 'src/components/snackbar';
import { ConfirmDialog } from 'src/components/custom-dialog';
import { useSettingsContext } from 'src/components/settings';
import {
  useTable,
  emptyRows,
  TableNoData,
  getComparator,
  TableEmptyRows,
  TableSelectedAction,
  TablePaginationCustom,
} from 'src/components/table';

import { COLORS } from 'src/sections/campaign/reimbursement/reimbursement-styles';
import ReceiptReviewDrawer from 'src/sections/campaign/reimbursement/receipt-review-drawer';
import { CONTENT_FADE_IN } from 'src/sections/campaign/discover/admin/components/content-fade';
import { InlineBone } from 'src/sections/campaign/discover/admin/components/static-list-toolbar';
import {
  getSkeletonCount,
  readCampaignCache,
  writeCampaignCache,
} from 'src/sections/campaign/discover/admin/components/campaign-cache';

import NewInvoiceModal from '../new-invoice-modal';
import InvoiceRowsSkeleton from '../components/invoice-row-skeleton';
import InvoiceTableFiltersResult from '../invoice-table-filters-result';
import InvoiceReceiptsPanel, {
  ROW_BUTTON_SX,
  ReceiptStatusLine,
  ROW_PRIMARY_BUTTON_SX,
} from '../invoice-receipts-panel';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
  { id: 'invoiceNumber', label: 'Creator' },
  { id: 'createDate', label: 'Invoice Date' },
  { id: 'dueDate', label: 'Due Date' },
  { id: 'price', label: 'Amount' },
  { id: 'status', label: 'Status' },
  { id: '' },
];

const defaultFilters = {
  name: '',
  service: [],
  status: 'all',
  startDate: null,
  endDate: null,
  campaignName: '',
  currency: '',
};

// ----------------------------------------------------------------------

export default function InvoiceListView({ campId, invoices, isDisabled: propIsDisabled = false }) {
  const { enqueueSnackbar } = useSnackbar();
  const theme = useTheme();
  const settings = useSettingsContext();

  const { user } = useAuthContext();

  const [openNewInvoiceModal, setOpenNewInvoiceModal] = useState(false);

  const { data, isLoading, error } = useGetAgreements(campId);

  const router = useRouter();

  const table = useTable({ defaultOrderBy: 'createDate' });

  const confirm = useBoolean();

  // Initialize filters state first (needed for hook calls below)
  const [filters, setFilters] = useState(defaultFilters);

  // OPTIMIZED: Use invoice stats hook for tab counts
  const {
    stats: invoiceStats,
    isLoading: statsLoading,
    mutate: mutateInvoiceStats,
  } = useGetInvoiceStats(campId);

  // OPTIMIZED: Use optimized hook with pagination and filtering
  const {
    campaigns: invoicesData,
    pagination,
    isLoading: invoicesLoading,
    mutate: mutateInvoices,
  } = useGetInvoicesByCampId(campId, {
    page: table.page + 1, // API uses 1-based pagination
    limit: table.rowsPerPage,
    // "receipts" is a view of this page, not an invoice status
    status: filters.status !== 'all' && filters.status !== 'receipts' ? filters.status : undefined,
    currency: filters.currency || undefined,
    search: filters.name || undefined,
    startDate: filters.startDate ? filters.startDate.toISOString() : undefined,
    endDate: filters.endDate ? filters.endDate.toISOString() : undefined,
  });

  // ---- Reimbursement receipts (campaign Invoices tab only — skipped when there's no campId) ----
  const { reimbursementRounds } = useGetReimbursements(campId);
  const [reviewAgreementId, setReviewAgreementId] = useState(null);
  // Read from the live list so the drawer updates after each approve/reject
  const reviewRound =
    reimbursementRounds.find((round) => round.agreementId === reviewAgreementId) || null;

  // Every round an admin has asked receipts for — the "Receipts" filter lists these
  const requiredRounds = useMemo(
    () => reimbursementRounds.filter((round) => round.required),
    [reimbursementRounds]
  );
  const receiptsToReview = requiredRounds.filter(
    (round) => getReceiptTrackerStatus(round) === 'REVIEW'
  ).length;

  // Every round with receipts (or receipts required), keyed by its invoice(s) — the fee invoice
  // and, for late receipts, the receipts-only child — so each row can show where the receipts
  // are and open the drawer (read-only once billed)
  const roundByInvoiceId = useMemo(() => {
    const map = new Map();
    reimbursementRounds
      .filter((round) => round.required || round.receipts.length > 0)
      .forEach((round) => {
        if (round.invoice) map.set(round.invoice.id, round);
        if (round.reimbursementInvoice) map.set(round.reimbursementInvoice.id, round);
      });
    return map;
  }, [reimbursementRounds]);

  // Creators whose invoice is held until their receipts are approved — submitted or not. No
  // invoice row exists yet, so they get an "On hold" row of their own. Waiting on us first,
  // then the longest wait.
  const heldRounds = useMemo(
    () =>
      requiredRounds
        .filter((round) => !round.billed && !round.invoice)
        .map((round) => ({ round, status: getReceiptTrackerStatus(round) }))
        .sort(
          (a, b) =>
            RECEIPT_TRACKER_STATUS[a.status].order - RECEIPT_TRACKER_STATUS[b.status].order ||
            (getReceiptWaitingSince(a.round, a.status)?.getTime() ?? Infinity) -
              (getReceiptWaitingSince(b.round, b.status)?.getTime() ?? Infinity)
        )
        .map(({ round }) => round),
    [requiredRounds]
  );

  const hasPending = (round) =>
    round?.receipts.some((receipt) => receipt.status === 'PENDING_REVIEW');

  // Badge for a held row: why the invoice isn't generated yet
  const getHeldBadge = (round) => {
    if (hasPending(round)) return { label: 'Pending review', color: '#B7791F' };
    if (round?.receipts.some((receipt) => receipt.status === 'REJECTED')) {
      return { label: 'Receipts rejected', color: COLORS.dangerText };
    }
    return { label: 'On hold', color: '#B7791F' };
  };

  const { socket } = useSocketContext();
  useEffect(() => {
    if (!socket || !campId) return undefined;

    const handleInvoiceGenerated = (payload) => {
      if (payload.campaignId !== campId) return;
      mutateInvoices();
      mutateInvoiceStats();
    };

    socket.emit('join-campaign', campId);
    socket.on('v4:invoice:generated', handleInvoiceGenerated);

    return () => {
      socket.off('v4:invoice:generated', handleInvoiceGenerated);
      socket.emit('leave-campaign', campId);
    };
  }, [socket, campId, mutateInvoices, mutateInvoiceStats]);

  // Use optimized data if available, otherwise fallback to prop
  const [tableData, setTableData] = useState(() => {
    if (invoices?.campaigns) return invoices.campaigns;
    if (invoicesData?.length) return invoicesData;
    return _invoices;
  });

  // OPTIMIZED: Update tableData when invoicesData changes
  useEffect(() => {
    if (invoicesData?.length && campId) {
      setTableData(invoicesData);
    } else if (invoices?.campaigns) {
      setTableData(invoices.campaigns);
    }
  }, [invoicesData, invoices, campId]);

  const dateError = isAfter(filters.startDate, filters.endDate);

  const [sortDirection, setSortDirection] = useState('asc');
  const [alphabetical, setAlphabetical] = useState(false);

  // Filtering only
  const filteredData = useMemo(
    () =>
      applyFilter({
        inputData: tableData || undefined,
        comparator: getComparator(table.order, table.orderBy),
        filters,
        dateError,
      }),
    [tableData, table, filters, dateError]
  );

  // Sorting (alphabetical or default)
  const dataFiltered = useMemo(() => {
    if (alphabetical) {
      return [...filteredData].sort((a, b) => {
        const nameA = (a.invoiceFrom?.name || '').toLowerCase();
        const nameB = (b.invoiceFrom?.name || '').toLowerCase();
        return sortDirection === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      });
    }
    return filteredData;
  }, [filteredData, alphabetical, sortDirection]);

  // "On hold" rows render above the invoices on the first page of "All"
  const showHeldRows = Boolean(campId) && filters.status === 'all' && heldRounds.length > 0;

  // The "Receipts" filter swaps the invoice table for the receipts list
  const isReceiptsView = Boolean(campId) && filters.status === 'receipts';

  const dataInPage = dataFiltered?.slice(
    table.page * table.rowsPerPage,
    table.page * table.rowsPerPage + table.rowsPerPage
  );

  const denseHeight = table.dense ? 56 : 56 + 20;

  const canReset =
    !!filters.name ||
    !!filters.service.length ||
    (filters.status !== 'all' && filters.status !== 'receipts') ||
    (!!filters.startDate && !!filters.endDate);

  const notFound = !dataFiltered.length && !showHeldRows;

  // OPTIMIZED: Use stats from backend if available, otherwise calculate client-side
  const getInvoiceLength = useCallback(
    (status) => {
      if (invoiceStats?.counts && campId) {
        return invoiceStats.counts[status] || 0;
      }
      // Fallback to client-side calculation
      let count = 0;
      for (let i = 0; i < tableData.length; i += 1) {
        if (tableData[i].status === status) {
          count += 1;
        }
      }
      return count;
    },
    [invoiceStats, campId, tableData]
  );

  // OPTIMIZED: Memoize total amount calculation
  const getTotalAmount = useCallback(
    (status) => {
      if (invoiceStats?.amounts && campId) {
        return invoiceStats.amounts[status] || 0;
      }
      // Fallback to client-side calculation
      let total = 0;
      for (let i = 0; i < tableData.length; i += 1) {
        if (tableData[i].status === status) {
          total += tableData[i].amount || tableData[i].totalAmount || 0;
        }
      }
      return total;
    },
    [invoiceStats, campId, tableData]
  );

  // OPTIMIZED: Memoize TABS calculation
  // While loading, the tab counts and page total show the last known numbers for this campaign.
  const cachedTabCounts = useMemo(() => readCampaignCache(campId).invoiceTabCounts, [campId]);
  const rowsLoading = Boolean(invoicesLoading || invoices?.isLoading);

  const TABS = useMemo(() => {
    const totalCount = invoiceStats?.counts?.total || tableData.length;
    return [
      { value: 'all', label: 'All', color: 'default', count: totalCount },
      {
        value: 'paid',
        label: 'Paid',
        color: 'success',
        count: getInvoiceLength('paid'),
      },
      {
        value: 'approved',
        label: 'Approved',
        color: 'success',
        count: getInvoiceLength('approved'),
      },
      {
        value: 'pending',
        label: 'Pending',
        color: 'warning',
        count: getInvoiceLength('pending'),
      },
      {
        value: 'overdue',
        label: 'Overdue',
        color: 'error',
        count: getInvoiceLength('overdue'),
      },
      {
        value: 'draft',
        label: 'Draft',
        color: 'default',
        count: getInvoiceLength('draft'),
      },
    ];
  }, [invoiceStats, tableData.length, getInvoiceLength]);

  useEffect(() => {
    if (!campId || statsLoading) return;
    writeCampaignCache(campId, {
      invoiceTabCounts: Object.fromEntries(TABS.map((tab) => [tab.value, tab.count])),
    });
  }, [campId, statsLoading, TABS]);

  const renderTabCount = (tab) => {
    if (!statsLoading) return tab.count;
    return cachedTabCounts?.[tab.value] ?? <InlineBone sx={{ mx: 0.25 }} />;
  };

  const handleFilters = useCallback(
    (name, value) => {
      table.onResetPage();
      setFilters((prevState) => ({
        ...prevState,
        [name]: value,
      }));
    },
    [table]
  );

  const handleResetFilters = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  const handleDeleteRow = useCallback(
    async (id) => {
      const deleteRow = tableData.filter((row) => row.id !== id);

      try {
        const res = await axiosInstance.delete(endpoints.invoice.delete(id));
        enqueueSnackbar(res?.data?.message);

        setTableData(deleteRow);
      } catch (err) {
        enqueueSnackbar(err?.message, {
          variant: 'error',
        });
      } finally {
        table.onUpdatePageDeleteRow(dataInPage.length);
      }
    },
    [dataInPage.length, enqueueSnackbar, table, tableData]
  );

  const handleDeleteRows = useCallback(async () => {
    try {
      const removed = await Promise.all(
        table.selected.map((id) => axiosInstance.delete(endpoints.invoice.delete(id)))
      );

      enqueueSnackbar(`Successfully deleted ${removed.length} items`);

      const deleteRows = tableData.filter((row) => !table.selected.includes(row.id));

      setTableData(deleteRows);
    } catch (err) {
      enqueueSnackbar(err?.message, {
        variant: 'error',
      });
    } finally {
      table.onUpdatePageDeleteRows({
        totalRowsInPage: dataInPage.length,
        totalRowsFiltered: dataFiltered?.length,
      });
    }
  }, [dataFiltered?.length, dataInPage.length, enqueueSnackbar, table, tableData]);

  const handleEditRow = useCallback(
    (id) => {
      router.push(paths.dashboard.finance.createInvoice(id));
    },
    [router]
  );

  const handleViewRow = useCallback(
    (id) => {
      router.push(paths.dashboard.finance.invoiceDetail(id));
    },
    [router]
  );

  const handleOpenNewInvoiceModal = () => {
    setOpenNewInvoiceModal(true);
  };

  const handleCloseNewInvoiceModal = () => {
    setOpenNewInvoiceModal(false);
  };

  const handleCreateInvoice = async (formData) => {
    try {
      // Format the services for the deliverables field
      const deliverables = formData.service
        .map((service) => {
          // If service is 'Other', use the otherService value
          if (service === 'Other' && formData.otherService) {
            return formData.otherService;
          }
          return service;
        })
        .join(', ');

      // Get the selected creator from the data passed from the modal
      console.log('Creator ID:', formData.creatorId);
      console.log('Creator Data:', formData.creatorData);
      console.log('Agreement Data:', formData.agreementData);

      // Use the complete creator data passed from the modal
      let selectedCreator = formData.agreementData;

      if (!selectedCreator && formData.creatorId && Array.isArray(data)) {
        selectedCreator = data.find(
          (agreement) =>
            agreement?.user?.id === formData.creatorId ||
            agreement?.userId === formData.creatorId ||
            agreement?.creatorId === formData.creatorId
        );
      }

      console.log('Selected Creator:', selectedCreator);

      // Debug payment form data
      console.log('User Object:', selectedCreator?.user);
      console.log('Creator Object:', selectedCreator?.user?.creator);
      console.log(
        'Payment Form:',
        selectedCreator?.user?.paymentForm || selectedCreator?.user?.creator?.paymentForm
      );

      // Get the creator details from the data passed from the modal
      const { creatorDetails } = formData;
      console.log('Creator Details:', creatorDetails);

      // Get the payment form from the creator details or other locations
      const paymentForm =
        creatorDetails?.creator?.paymentForm ||
        selectedCreator?.user?.paymentForm ||
        selectedCreator?.user?.creator?.paymentForm ||
        selectedCreator?.creator?.paymentForm ||
        selectedCreator?.paymentForm ||
        {};

      console.log('Payment Form Found:', paymentForm);
      console.log('Bank Name:', paymentForm.bankName);
      console.log('Bank Account Name:', paymentForm.bankAccountName);
      console.log('Bank Account Number:', paymentForm.bankAccountNumber);

      // Currency symbol mapping
      const currencySymbols = {
        MYR: 'RM',
        SGD: 'S$',
        USD: '$',
        AUD: 'A$',
        JPY: '¥',
        IDR: 'Rp',
      };

      // Get the currency symbol based on selected currency
      const currencySymbol = currencySymbols[formData.currency] || '';

      // Prepare invoice data to match the backend's expected structure
      const invoiceData = {
        invoiceNumber: '', // Generated by the backend as INV-XXXX
        createDate: new Date(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
        status: 'draft',
        campaignId: campId,

        // Creator information
        invoiceFrom: {
          id: formData.creatorId,
          name: formData.creator,
          email: selectedCreator?.user?.email || '',
          phoneNumber: selectedCreator?.user?.phoneNumber || '',
          fullAddress: selectedCreator?.user?.creator?.fullAddress || '',
          company: selectedCreator?.user?.creator?.employment || '',
          addressType: 'Home',
          primary: false,
        },

        // Company information
        invoiceTo: {
          id: '1',
          name: 'Cult Creative Sdn. Bhd.',
          fullAddress:
            '5-3A, Block A, Jaya One, No.72A, Jalan Universiti, 46200 Petaling Jaya, Selangor',
          phoneNumber: '(+60)12-849 6499',
          company: 'Cult Creative',
          addressType: 'Hq',
          email: 'support@cultcreative.asia',
          primary: true,
        },

        // Invoice items
        items: [
          {
            title: 'Service',
            description: formData.otherService || deliverables, // Use otherService if available
            service: deliverables,
            quantity: 1,
            price: parseFloat(formData.amount) || 0,
            total: parseFloat(formData.amount) || 0,
            currency: formData.currency, // Add currency to the item
            currencySymbol, // Add currency symbol to the item
          },
        ],

        // Bank information
        bankInfo: {
          // Use the payment form we found
          bankName: paymentForm.bankName || '',
          accountName: paymentForm.bankAccountName || formData.creator,
          payTo: paymentForm.bankAccountName || formData.creator,
          accountNumber: paymentForm.bankAccountNumber || '',

          // Email from the creator data
          accountEmail:
            creatorDetails?.email ||
            selectedCreator?.user?.email ||
            selectedCreator?.email ||
            formData.creatorData?.email ||
            '',

          // Add these fields to match what's expected in the invoice PDF
          recipientName: formData.creator,
          recipientEmail:
            creatorDetails?.email ||
            selectedCreator?.user?.email ||
            selectedCreator?.email ||
            formData.creatorData?.email ||
            '',
        },

        subTotal: parseFloat(formData.amount) || 0,
        totalAmount: parseFloat(formData.amount) || 0,
        currency: formData.currency, // Add currency to the invoice
        currencySymbol, // Add currency symbol to the invoice
      };

      // Log the bank information specifically
      console.log('Bank Information:', invoiceData.bankInfo);

      console.log('Creating invoice with data:', invoiceData);

      // Make API call to create the invoice
      const response = await axiosInstance.post(endpoints.invoice.create, invoiceData);

      // Show success message
      enqueueSnackbar('Invoice created successfully', { variant: 'success' });

      // Add the new invoice to the table data
      if (response.data) {
        setTableData((prevData) => [response.data, ...prevData]);
        // OPTIMIZED: Invalidate cache to refetch data
        if (mutateInvoices) {
          mutateInvoices();
        }
      }

      // Close the modal
      handleCloseNewInvoiceModal();

      return response.data;
    } catch (err) {
      console.error('Error creating invoice:', err);
      enqueueSnackbar('Failed to create invoice', { variant: 'error' });
      return null;
    }
  };

  const smUp = useResponsive('up', 'sm');

  // Merge prop-based isDisabled with existing Finance role check
  const financeDisabled = useMemo(
    () => user?.admin?.role?.name === 'Finance' && user?.admin?.mode === 'advanced',
    [user]
  );
  const isDisabled = propIsDisabled || financeDisabled;

  console.log('creatorAgreement Data: ', data);

  const getCreatorAgreementCurrency = useCallback(
    (row) => {
      if (!data || !Array.isArray(data)) return 'MYR';

      const creatorAgreement = data.find(
        (agreement) =>
          agreement?.user?.id === row?.invoiceFrom?.id || agreement?.userId === row?.invoiceFrom?.id
      );

      return (
        creatorAgreement?.user?.shortlisted?.[0]?.currency || creatorAgreement?.currency || 'MYR'
      );
    },
    [data]
  );

  const handleToggleSort = () => {
    setAlphabetical(true);
    setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <>
      <Container
        maxWidth={false}
        disableGutters
        sx={{
          width: '100%',
          pl: 0,
          pr: 0,
        }}
      >
        <Box
          sx={{
            mb: 2,
            width: '100%',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            px: 0,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 0.5,
              flexGrow: 1,
              mr: 1,
            }}
          >
            {TABS.map((tab) => (
              <Button
                key={tab.value}
                fullWidth={!smUp}
                onClick={() => handleFilters('status', tab.value)}
                sx={{
                  px: 1.25,
                  py: 1.5,
                  height: '38px',
                  minWidth: 'auto',
                  border: '1px solid #e7e7e7',
                  borderBottom: '3px solid #e7e7e7',
                  borderRadius: 1,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  ...(filters.status === tab.value
                    ? {
                        color: '#203ff5',
                        bgcolor: 'rgba(32, 63, 245, 0.04)',
                      }
                    : {
                        color: '#637381',
                        bgcolor: 'transparent',
                      }),
                  '&:hover': {
                    bgcolor:
                      filters.status === tab.value ? 'rgba(32, 63, 245, 0.04)' : 'transparent',
                  },
                }}
              >
                {tab.label} ({renderTabCount(tab)})
              </Button>
            ))}
            {/* Receipts: only on campaigns where some creator has to send receipts */}
            {campId && requiredRounds.length > 0 && (
              <Button
                fullWidth={!smUp}
                onClick={() => handleFilters('status', 'receipts')}
                sx={{
                  px: 1.25,
                  py: 1.5,
                  height: '38px',
                  minWidth: 'auto',
                  gap: 0.75,
                  border: '1px solid #e7e7e7',
                  borderBottom: '3px solid #e7e7e7',
                  borderRadius: 1,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  ...(isReceiptsView
                    ? { color: '#203ff5', bgcolor: 'rgba(32, 63, 245, 0.04)' }
                    : { color: '#637381', bgcolor: 'transparent' }),
                  '&:hover': {
                    bgcolor: isReceiptsView ? 'rgba(32, 63, 245, 0.04)' : 'transparent',
                  },
                }}
              >
                {`Receipts (${requiredRounds.length})`}
                {receiptsToReview > 0 && (
                  <Tooltip title={`${receiptsToReview} waiting for review`}>
                    <Box
                      component="span"
                      sx={{
                        px: 0.75,
                        borderRadius: 99,
                        bgcolor: COLORS.pending,
                        color: '#221f20',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        lineHeight: '17px',
                      }}
                    >
                      {receiptsToReview}
                    </Box>
                  </Tooltip>
                )}
              </Button>
            )}
            <Button
              onClick={handleToggleSort}
              endIcon={
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  {sortDirection === 'asc' ? (
                    <Stack direction="column" alignItems="center" spacing={0}>
                      <Typography
                        variant="caption"
                        sx={{ lineHeight: 1, fontSize: '10px', fontWeight: 700 }}
                      >
                        A
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ lineHeight: 1, fontSize: '10px', fontWeight: 400 }}
                      >
                        Z
                      </Typography>
                    </Stack>
                  ) : (
                    <Stack direction="column" alignItems="center" spacing={0}>
                      <Typography
                        variant="caption"
                        sx={{ lineHeight: 1, fontSize: '10px', fontWeight: 400 }}
                      >
                        Z
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ lineHeight: 1, fontSize: '10px', fontWeight: 700 }}
                      >
                        A
                      </Typography>
                    </Stack>
                  )}
                  <Iconify
                    icon={
                      sortDirection === 'asc' ? 'eva:arrow-downward-fill' : 'eva:arrow-upward-fill'
                    }
                    width={12}
                  />
                </Stack>
              }
              sx={{
                px: 1.25,
                py: 0.75,
                height: '38px',
                minWidth: 'auto',
                color: '#637381',
                fontWeight: 600,
                fontSize: '0.8rem',
                backgroundColor: 'transparent',
                border: 'none',
                borderRadius: 1,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                boxShadow: 'none',
                '&:hover': {
                  backgroundColor: 'rgba(32, 63, 245, 0.04)',
                  color: '#221f20',
                },
              }}
            >
              Alphabetical
            </Button>
          </Box>

          <Box
            sx={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 1,
              flexShrink: 0,
              flexWrap: 'wrap',
            }}
          >
            <Button
              variant="contained"
              startIcon={<Iconify icon="eva:plus-fill" />}
              onClick={handleOpenNewInvoiceModal}
              disabled={isDisabled}
              sx={{
                width: { xs: 'auto', sm: '130px' },
                height: 38,
                py: '8px',
                px: '12px',
                gap: '4px',
                borderRadius: '8px',
                bgcolor: '#1340FF',
                boxShadow: '0px -3px 0px 0px #00000073 inset',
                '&:hover': {
                  bgcolor: '#0035DF',
                },
                '&.Mui-disabled': {
                  cursor: 'not-allowed',
                  pointerEvents: 'auto',
                },

                textTransform: 'none',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                fontSize: '0.85rem',
              }}
            >
              New Invoice
            </Button>
            <TextField
              placeholder="Search customer or invoice number"
              value={filters.name}
              onChange={(e) => handleFilters('name', e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
                  </InputAdornment>
                ),
                sx: {
                  height: '38px',
                  '& input': {
                    py: 0,
                    height: '100%',
                    fontSize: '0.85rem',
                  },
                },
              }}
              sx={{
                width: { xs: '100%', sm: '220px' },
                '& .MuiOutlinedInput-root': {
                  height: '38px',
                  border: '1px solid #e7e7e7',
                  borderBottom: '3px solid #e7e7e7',
                  borderRadius: 1,
                },
              }}
            />
          </Box>
        </Box>

        {canReset && (
          <InvoiceTableFiltersResult
            filters={filters}
            onFilters={handleFilters}
            onResetFilters={handleResetFilters}
            results={dataFiltered?.length}
            sx={{ mb: 2, ml: 0 }}
          />
        )}

        {isReceiptsView && (
          <Scrollbar>
            <InvoiceReceiptsPanel
              rounds={requiredRounds}
              search={filters.name}
              onOpenReceipts={setReviewAgreementId}
            />
          </Scrollbar>
        )}

        <Box
          sx={{
            display: isReceiptsView ? 'none' : 'block',
            mb: 3,
            ml: 0,
            mr: 0,
            mt: 1,
          }}
        >
          <Scrollbar>
            <TableContainer
              sx={{
                width: '100%',
                minWidth: 1000,
                position: 'relative',
                bgcolor: 'transparent',
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Table
                sx={{
                  width: '100%',
                  borderCollapse: 'collapse',
                }}
              >
                <TableSelectedAction
                  dense={table.dense}
                  numSelected={table.selected.length}
                  rowCount={dataFiltered?.length}
                  onSelectAllRows={(checked) => {
                    table.onSelectAllRows(
                      checked,
                      dataFiltered?.map((row) => row.id)
                    );
                  }}
                  action={
                    <Stack direction="row">
                      <Tooltip title="Download">
                        <IconButton color="primary">
                          <Iconify icon="eva:download-outline" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="Print">
                        <IconButton color="primary">
                          <Iconify icon="solar:printer-minimalistic-bold" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="Delete">
                        <IconButton
                          color="primary"
                          onClick={confirm.onTrue}
                          disabled={isDisabled}
                          sx={{
                            '&.Mui-disabled': { cursor: 'not-allowed', pointerEvents: 'auto' },
                          }}
                        >
                          <Iconify icon="solar:trash-bin-trash-bold" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  }
                />

                <TableHead>
                  <TableRow>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 300,
                        borderRadius: '10px 0 0 10px',
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Creator
                    </TableCell>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 120,
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Invoice Date
                    </TableCell>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 120,
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Due Date
                    </TableCell>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 100,
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Amount
                    </TableCell>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 100,
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Status
                    </TableCell>
                    <TableCell
                      sx={{
                        py: 1,
                        color: '#221f20',
                        fontWeight: 600,
                        width: 240,
                        borderRadius: '0 10px 10px 0',
                        bgcolor: '#f5f5f5',
                        whiteSpace: 'nowrap',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {rowsLoading ? (
                    <InvoiceRowsSkeleton
                      count={getSkeletonCount(campId, 'invoiceCount', {
                        fallback: table.rowsPerPage,
                        max: table.rowsPerPage,
                      })}
                    />
                  ) : (
                    <>
                      {/* "On hold" rows: invoice not generated yet, waiting on this creator's receipts.
                      Shown on the first page of "All" (or the receipts filter). */}
                      {showHeldRows &&
                        table.page === 0 &&
                        heldRounds.map((round) => {
                          const claimed = sumReceipts(
                            round.receipts.filter((receipt) => receipt.status !== 'REJECTED')
                          );
                          const badge = getHeldBadge(round);
                          return (
                            <TableRow
                              key={`held-${round.agreementId}`}
                              sx={{
                                ...CONTENT_FADE_IN,
                                bgcolor: hasPending(round) ? '#FFFBF2' : 'transparent',
                                borderBottom: '1px solid',
                                borderColor: 'divider',
                                '& td': { py: 2 },
                              }}
                            >
                              <TableCell sx={{ width: 300, display: 'flex', alignItems: 'center' }}>
                                <Avatar
                                  src={round.user?.photoURL}
                                  alt={round.user?.name}
                                  sx={{ mr: 2 }}
                                >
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
                                    <Typography
                                      variant="body2"
                                      sx={{ color: 'text.disabled', mt: 0.5 }}
                                    >
                                      Invoice not generated yet
                                    </Typography>
                                  }
                                />
                              </TableCell>
                              <TableCell sx={{ width: 120, color: 'text.disabled' }}>—</TableCell>
                              <TableCell sx={{ width: 120, color: 'text.disabled' }}>—</TableCell>
                              <TableCell sx={{ width: 100 }}>
                                {claimed > 0 ? (
                                  <>
                                    <Typography variant="body2">
                                      {formatReceiptAmount(claimed, round.currency)}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                      Reimbursement
                                    </Typography>
                                  </>
                                ) : (
                                  <Typography variant="body2" sx={{ color: 'text.disabled' }}>
                                    —
                                  </Typography>
                                )}
                              </TableCell>
                              <TableCell sx={{ width: 100 }}>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    textTransform: 'uppercase',
                                    fontWeight: 700,
                                    display: 'inline-block',
                                    px: 1.5,
                                    py: 0.5,
                                    fontSize: '0.75rem',
                                    border: '1px solid',
                                    borderBottom: '3px solid',
                                    borderRadius: 0.8,
                                    bgcolor: 'white',
                                    color: badge.color,
                                    borderColor: badge.color,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {badge.label}
                                </Typography>
                                {/* Why it's held */}
                                <ReceiptStatusLine round={round} />
                              </TableCell>
                              <TableCell sx={{ width: 240, py: 2, px: 2 }}>
                                {round.receipts.length > 0 && (
                                  <Button
                                    onClick={() => setReviewAgreementId(round.agreementId)}
                                    sx={hasPending(round) ? ROW_PRIMARY_BUTTON_SX : ROW_BUTTON_SX}
                                  >
                                    {hasPending(round) ? 'Review' : 'Receipts'}
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}

                      {dataFiltered
                        ?.slice(
                          table.page * table.rowsPerPage,
                          table.page * table.rowsPerPage + table.rowsPerPage
                        )
                        .map((row) => {
                          const selected = table.selected.includes(row.id);
                          // This invoice's round receipts; needsReview = some still waiting (late receipts)
                          const receiptRound = roundByInvoiceId.get(row.id);
                          const needsReview = !receiptRound?.billed && hasPending(receiptRound);
                          // Receipts still in motion on an invoiced round (late receipts): say where
                          const receiptStatus = receiptRound?.required
                            ? getReceiptTrackerStatus(receiptRound)
                            : null;
                          const showReceiptLine =
                            receiptStatus && RECEIPT_TRACKER_STATUS[receiptStatus].owner !== null;

                          const reimbursementLines = Array.isArray(row.reimbursements)
                            ? row.reimbursements
                            : [];
                          const reimbursementAmount = sumReceipts(reimbursementLines);

                          return (
                            <TableRow
                              key={row.id}
                              hover
                              selected={selected}
                              sx={{
                                ...CONTENT_FADE_IN,
                                bgcolor: needsReview ? '#FFFBF2' : 'transparent',
                                borderBottom: '1px solid',
                                borderColor: 'divider',
                                '& td': {
                                  py: 2,
                                },
                                '&:last-child': {
                                  borderBottom: 'none',
                                },
                                '&:hover': {
                                  bgcolor: 'action.hover',
                                },
                              }}
                            >
                              <TableCell sx={{ width: 300, display: 'flex', alignItems: 'center' }}>
                                <Avatar alt={row.invoiceFrom?.name} sx={{ mr: 2 }}>
                                  {row.invoiceFrom?.name?.charAt(0).toUpperCase()}
                                </Avatar>

                                <ListItemText
                                  disableTypography
                                  primary={
                                    <Typography variant="body2" noWrap sx={{ mt: 1 }}>
                                      {row.invoiceFrom?.name}
                                    </Typography>
                                  }
                                  secondary={
                                    <Link
                                      noWrap
                                      variant="body2"
                                      onClick={() => handleViewRow(row.id)}
                                      sx={{ color: 'text.disabled', cursor: 'pointer', mt: 0.5 }}
                                    >
                                      {row.invoiceNumber}
                                    </Link>
                                  }
                                />
                              </TableCell>

                              <TableCell sx={{ width: 120 }}>
                                <ListItemText
                                  primary={fDate(row.createdAt)}
                                  secondary={fTime(row.createdAt)}
                                  primaryTypographyProps={{ typography: 'body2', noWrap: true }}
                                  secondaryTypographyProps={{
                                    mt: 0.5,
                                    component: 'span',
                                    typography: 'caption',
                                  }}
                                />
                              </TableCell>

                              <TableCell sx={{ width: 120 }}>
                                <ListItemText
                                  primary={fDate(row.dueDate)}
                                  secondary={fTime(row.dueDate)}
                                  primaryTypographyProps={{ typography: 'body2', noWrap: true }}
                                  secondaryTypographyProps={{
                                    mt: 0.5,
                                    component: 'span',
                                    typography: 'caption',
                                  }}
                                />
                              </TableCell>

                              <TableCell sx={{ width: 100 }}>
                                {formatCurrencyAmount(
                                  row.amount,
                                  row.currency,
                                  row.task?.currencySymbol || row.currencySymbol
                                )}
                                {/* Breakdown when the invoice carries reimbursement lines */}
                                {reimbursementLines.length > 0 && (
                                  <Typography
                                    variant="caption"
                                    display="block"
                                    sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}
                                  >
                                    {row.invoiceType === 'REIMBURSEMENT'
                                      ? 'Receipts only'
                                      : `Incl. reimb. ${formatReceiptAmount(reimbursementAmount, row.currency || 'MYR')}`}
                                  </Typography>
                                )}
                              </TableCell>

                              <TableCell sx={{ width: 100 }}>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    textTransform: 'uppercase',
                                    fontWeight: 700,
                                    display: 'inline-block',
                                    px: 1.5,
                                    py: 0.5,
                                    fontSize: '0.75rem',
                                    border: '1px solid',
                                    borderBottom: '3px solid',
                                    borderRadius: 0.8,
                                    bgcolor: 'white',
                                    ...(row.status === 'paid' && {
                                      color: '#1340FF',
                                      borderColor: '#1340FF',
                                    }),
                                    ...(row.status === 'approved' && {
                                      color: '#1ABF66',
                                      borderColor: '#1ABF66',
                                    }),
                                    ...(row.status === 'pending' && {
                                      color: '#f19f39',
                                      borderColor: '#f19f39',
                                    }),
                                    ...(row.status === 'overdue' && {
                                      color: '#ff4842',
                                      borderColor: '#ff4842',
                                    }),
                                    ...(row.status === 'draft' && {
                                      color: '#637381',
                                      borderColor: '#637381',
                                    }),
                                  }}
                                >
                                  {row.status || 'pending'}
                                </Typography>
                                {showReceiptLine && <ReceiptStatusLine round={receiptRound} />}
                              </TableCell>

                              <TableCell
                                sx={{
                                  width: 240,
                                  py: 2,
                                  px: 2,
                                  borderBottom: '1px solid',
                                  borderColor: 'divider',
                                  verticalAlign: 'middle',
                                  height: '100%',
                                }}
                              >
                                <Stack direction="row" spacing={1} alignItems="center">
                                  {/* Review (blue) when receipts are waiting, otherwise Receipts to look back */}
                                  {receiptRound?.receipts.length > 0 && (
                                    <Button
                                      onClick={() => setReviewAgreementId(receiptRound.agreementId)}
                                      sx={needsReview ? ROW_PRIMARY_BUTTON_SX : ROW_BUTTON_SX}
                                    >
                                      {needsReview ? 'Review' : 'Receipts'}
                                    </Button>
                                  )}
                                  {/* View Button */}
                                  <Button
                                    sx={{
                                      textTransform: 'none',
                                      fontWeight: 700,
                                      px: 1.5,
                                      py: 0.5,
                                      fontSize: '0.85rem',
                                      border: '1px solid #e0e0e0',
                                      borderBottom: '3px solid #e0e0e0',
                                      borderRadius: 0.8,
                                      bgcolor: 'white',
                                      color: '#221f20',
                                      minWidth: '65px',
                                      height: '32px',
                                    }}
                                    onClick={() => handleViewRow(row.id)}
                                  >
                                    View
                                  </Button>

                                  {/* Edit Button */}
                                  <Button
                                    startIcon={<Iconify icon="solar:pen-bold" width={16} />}
                                    disabled={isDisabled}
                                    sx={{
                                      textTransform: 'none',
                                      fontWeight: 700,
                                      px: 1.5,
                                      py: 0.5,
                                      fontSize: '0.85rem',
                                      border: '1px solid #e0e0e0',
                                      borderBottom: '3px solid #e0e0e0',
                                      borderRadius: 0.8,
                                      bgcolor: 'white',
                                      color: '#221f20',
                                      minWidth: '65px',
                                      height: '32px',
                                      '&.Mui-disabled': {
                                        cursor: 'not-allowed',
                                        pointerEvents: 'auto',
                                      },
                                    }}
                                    onClick={() => handleEditRow(row.id)}
                                  >
                                    Edit
                                  </Button>

                                  {/* Delete Button */}
                                  <Button
                                    disabled={isDisabled}
                                    sx={{
                                      textTransform: 'none',
                                      fontWeight: 700,
                                      px: 1.5,
                                      py: 0.5,
                                      fontSize: '0.85rem',
                                      border: '1px solid #e0e0e0',
                                      borderBottom: '3px solid #e0e0e0',
                                      borderRadius: 0.8,
                                      bgcolor: 'white',
                                      color: '#ff4842',
                                      minWidth: '65px',
                                      height: '32px',
                                      '&.Mui-disabled': {
                                        cursor: 'not-allowed',
                                        pointerEvents: 'auto',
                                      },
                                    }}
                                    onClick={() => {
                                      confirm.onTrue();
                                      table.onSelectRow(row.id);
                                    }}
                                  >
                                    Delete
                                  </Button>
                                </Stack>
                              </TableCell>
                            </TableRow>
                          );
                        })}

                      <TableEmptyRows
                        height={denseHeight}
                        emptyRows={emptyRows(table.page, table.rowsPerPage, dataFiltered.length)}
                      />

                      <TableNoData
                        notFound={notFound}
                        sx={{
                          ml: { xs: 0, md: -4 },
                          '& .MuiTableCell-root': {
                            p: 0,
                            height: 300,
                          },
                        }}
                      />
                    </>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Scrollbar>
        </Box>

        <TablePaginationCustom
          sx={{ display: isReceiptsView ? 'none' : undefined }}
          count={
            pagination?.total || (rowsLoading ? (cachedTabCounts?.all ?? 0) : dataFiltered.length)
          }
          page={table.page}
          rowsPerPage={table.rowsPerPage}
          onPageChange={table.onChangePage}
          onRowsPerPageChange={table.onChangeRowsPerPage}
          dense={table.dense}
          // onChangeDense={table.onChangeDense}
          // sx={{ py: 2 }}
        />
      </Container>

      <NewInvoiceModal
        open={openNewInvoiceModal}
        onClose={handleCloseNewInvoiceModal}
        onSubmit={handleCreateInvoice}
        campId={campId}
      />

      {campId && (
        <ReceiptReviewDrawer
          open={Boolean(reviewRound)}
          onClose={() => setReviewAgreementId(null)}
          round={reviewRound}
          campaignId={campId}
          isDisabled={isDisabled}
        />
      )}

      <ConfirmDialog
        open={confirm.value}
        onClose={confirm.onFalse}
        title="Delete"
        content={
          <>
            Are you sure want to delete <strong> {table.selected.length} </strong> items?
          </>
        }
        action={
          <Button
            variant="contained"
            color="error"
            disabled={isDisabled}
            onClick={() => {
              handleDeleteRows();
              confirm.onFalse();
            }}
            sx={{
              '&.Mui-disabled': {
                cursor: 'not-allowed',
                pointerEvents: 'auto',
              },
            }}
          >
            Delete
          </Button>
        }
      />
    </>
  );
}

InvoiceListView.propTypes = {
  campId: PropTypes.string,
  invoices: PropTypes.object,
  isDisabled: PropTypes.bool,
};

// ----------------------------------------------------------------------

function applyFilter({ inputData, comparator, filters, dateError }) {
  const { name, status, service, startDate, endDate, currency } = filters;

  const stabilizedThis = inputData?.map((el, index) => [el, index]);

  stabilizedThis?.sort((a, b) => {
    const order = comparator(a[0], b[0]);
    if (order !== 0) return order;
    return a[1] - b[1];
  });

  inputData = stabilizedThis.map((el) => el[0]);

  if (name) {
    inputData = inputData?.filter(
      (invoice) =>
        invoice.invoiceNumber.toLowerCase().indexOf(name.toLowerCase()) !== -1 ||
        invoice.invoiceFrom?.name?.toLowerCase().indexOf(name.toLowerCase()) !== -1
    );
  }

  if (status !== 'all') {
    inputData = inputData.filter((invoice) => invoice.status === status);
  }

  // Filter by currency
  if (currency) {
    inputData = inputData.filter((invoice) => {
      // Check for currency in different possible locations
      const invoiceCurrency =
        invoice.currency || invoice.task?.currency || (invoice.items && invoice.items[0]?.currency);
      return invoiceCurrency === currency;
    });
  }

  if (service.length) {
    inputData = inputData.filter((invoice) =>
      invoice.items.some((filterItem) => service.includes(filterItem.service))
    );
  }

  if (!dateError) {
    if (startDate && endDate) {
      inputData = inputData.filter((invoice) => isBetween(invoice.createDate, startDate, endDate));
    }
  }

  return inputData;
}
