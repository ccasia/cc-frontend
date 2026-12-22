import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { enqueueSnackbar } from 'notistack';
import { yupResolver } from '@hookform/resolvers/yup';
import React, { useMemo, useState, useEffect, useCallback } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Tab,
  Tabs,
  Chip,
  Link,
  Table,
  Stack,
  Avatar,
  Button,
  Dialog,
  Divider,
  Tooltip,
  TableRow,
  Container,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  IconButton,
  Typography,
  DialogContent,
  DialogActions,
  LinearProgress,
  CircularProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import { useBoolean } from 'src/hooks/use-boolean';
import useGetCompanyById from 'src/hooks/use-get-company-by-id';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';
import { HEADER } from 'src/layouts/config-layout';

import Iconify from 'src/components/iconify';
import Scrollbar from 'src/components/scrollbar';
import FormProvider from 'src/components/hook-form/form-provider';

import PackageCreateDialog from 'src/sections/packages/package-dialog';

import PICList from './pic/pic-list';
import useUrlState from './use-url-state';
import CompanyEditForm from './edit-from';
import CreateBrand from './brands/create/create-brand';
import { packageValidity } from './package-history-row';
import PackageHistoryList from './pakcage-history-list';
import ChildAccountList from './child-accounts/child-account-list';
import ClientCampaignList from './campaign-client/client-campaign-list';
import {
  UI,
  Pill,
  tableSx,
  panelSx,
  PanelRow,
  PersonCell,
  PanelHeader,
  PanelFooter,
  panelBodySx,
  PANEL_BORDER,
  SectionLabel,
  linkButtonSx,
  smallButtonSx,
  outlineButtonSx,
} from './client-detail-ui';

const findLatestPackage = (packages) => {
  if (!packages?.length) return null;

  return packages.reduce((latest, current) =>
    new Date(current.createdAt) > new Date(latest.createdAt) ? current : latest
  );
};

const TABS = ['overview', 'packages', 'campaigns', 'people'];

// Background of the area under the tabs: a warm off-white, so it doesn't blend into the grey sidebar
const CONTENT_BG = '#FAF8F5';

const CLIENT_TYPE_LABEL = { agency: 'Agency', directClient: 'Direct client' };

const withProtocol = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const defaultValues = {
  companyLogo: {},
  companyName: '',
  companyEmail: '',
  companyPhone: '',
  companyAddress: '',
  companyWebsite: '',
  companyAbout: '',
  type: '',
  companyId: '',
  companyRegistrationNumber: '',
};

const companySchema = Yup.object().shape({
  companyName: Yup.string().required('Name is required'),
  companyPhone: Yup.string().required('Phone is required'),
  type: Yup.string().required('Client type is required'),
});

const companyToForm = (company) => ({
  companyId: company?.clientId,
  companyLogo: company?.logo,
  companyName: company?.name,
  companyEmail: company?.email,
  companyPhone: company?.phone,
  companyAddress: company?.address,
  companyWebsite: company?.website,
  companyAbout: company?.about,
  companyObjectives: company?.objectives,
  companyRegistrationNumber: company?.registration_number,
  type: company?.type,
});

const dialogCancelSx = {
  border: '1px solid #E7E7E7',
  borderRadius: '8px',
  boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
  px: 3,
};

// ----------------------------------------------------------------------

function HeaderStat({ label, value, warn }) {
  return (
    <Box sx={{ textAlign: 'right' }}>
      <SectionLabel sx={{ fontSize: 11 }}>{label}</SectionLabel>
      <Typography sx={{ fontSize: 15, fontWeight: 500, color: warn ? UI.warn : UI.ink }}>
        {value}
      </Typography>
    </Box>
  );
}

HeaderStat.propTypes = {
  label: PropTypes.string,
  value: PropTypes.node,
  warn: PropTypes.bool,
};

function TabLabel({ icon, label, count }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <Iconify icon={icon} width={18} />
      <span>{label}</span>
      {count != null && (
        <Box
          component="span"
          sx={{
            px: 0.75,
            minWidth: 20,
            borderRadius: 10,
            fontSize: 12,
            lineHeight: '18px',
            bgcolor: '#F2F2F4',
            color: UI.muted,
          }}
        >
          {count}
        </Box>
      )}
    </Stack>
  );
}

TabLabel.propTypes = {
  icon: PropTypes.string,
  label: PropTypes.string,
  count: PropTypes.number,
};

// ----------------------------------------------------------------------

const CompanyEditView = ({ id }) => {
  const { user } = useAuthContext();
  const { data: company, isLoading, mutate } = useGetCompanyById(id);
  const [loading, setLoading] = useState(false);
  const [activateDialogOpen, setActivateDialogOpen] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const router = useRouter();
  const dialog = useBoolean();
  const packageDialog = useBoolean();
  const [activeTab, setActiveTab] = useUrlState('tab', 'overview', TABS);
  const [inviteChildDialog, setInviteChildDialog] = useState(false);
  const [childAccountCount, setChildAccountCount] = useState(0);
  const [mainPicStatus, setMainPicStatus] = useState(null);
  const [picDialogOpen, setPicDialogOpen] = useState(false);
  const [picFormData, setPicFormData] = useState({ name: '', email: '', designation: '' });
  const [creditBannerClosed, setCreditBannerClosed] = useState(false);
  const [stepperStep, setStepperStep] = useState(0);
  const [stepperDialogOpen, setStepperDialogOpen] = useState(false);

  const isAdmin = user?.role === 'superadmin' || user?.role === 'admin';

  // Fetch main PIC user status
  useEffect(() => {
    const fetchPICStatus = async () => {
      if (!company?.pic?.[0]?.email) {
        setMainPicStatus(null);
        return;
      }

      try {
        // Normalize email to lowercase for case-insensitive matching
        const response = await axiosInstance.get(
          `/api/user/by-email/${company.pic[0].email?.toLowerCase()}`
        );
        setMainPicStatus(response.data?.status || null);
      } catch (error) {
        console.error('Error fetching PIC status:', error);
        setMainPicStatus(null);
      }
    };

    fetchPICStatus();
  }, [company?.pic]);

  // A client record linked to this company means the account has been activated
  const hasActiveClient =
    company?.clients?.some((client) => client.companyId === company.id) || false;

  // Check if company has a valid PIC with email (required for activation)
  const hasValidPIC = company?.pic?.length > 0 && Boolean(company.pic[0]?.email);

  // Check if main PIC has activated their account (status is 'active', not 'pending')
  const isPicActivated = mainPicStatus === 'active';

  // Can invite child accounts only if client exists AND main PIC is activated
  const canInviteChildAccounts = hasActiveClient && isPicActivated;

  const campaigns = useMemo(() => {
    const brandCampaigns = company?.brand?.flatMap((item) => item?.campaign || []) || [];
    const companyCampaigns = company?.campaign || [];
    const allCampaigns = [...brandCampaigns, ...companyCampaigns];
    return Array.from(new Map(allCampaigns.map((c) => [c.id, c])).values());
  }, [company]);

  const currentPackage = useMemo(() => findLatestPackage(company?.subscriptions), [company]);

  const activeSubscriptions = useMemo(
    () => (company?.subscriptions || []).filter((sub) => sub.status === 'ACTIVE'),
    [company?.subscriptions]
  );

  const creditSummary = useMemo(() => {
    const totalCredits = activeSubscriptions.reduce((sum, sub) => sum + (sub.totalCredits || 0), 0);
    const usedCredits = activeSubscriptions.reduce((sum, sub) => sum + (sub.creditsUsed || 0), 0);

    return {
      totalCredits,
      usedCredits,
      remainingCredits: totalCredits - usedCredits,
      hasActivePackage: activeSubscriptions.length > 0,
    };
  }, [activeSubscriptions]);

  // The package shown on the overview: newest active one, else the newest of any status
  const overviewPackage = useMemo(
    () => findLatestPackage(activeSubscriptions) || currentPackage,
    [activeSubscriptions, currentPackage]
  );

  // Soonest expiry across active packages
  const nextExpiry = useMemo(() => {
    const dates = activeSubscriptions
      .map((sub) => sub.expiredAt)
      .filter(Boolean)
      .sort((a, b) => new Date(a) - new Date(b));
    return dates.length ? packageValidity(dates[0]) : null;
  }, [activeSubscriptions]);

  const methods = useForm({
    resolver: yupResolver(companySchema),
    defaultValues,
  });

  const {
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isDirty },
  } = methods;

  // The header logo is the upload control; a picked file shows at once and saves with the form
  const pickedLogo = watch('companyLogo');
  const logoSrc = pickedLogo?.preview || company?.logo;

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setValue('companyLogo', Object.assign(file, { preview: URL.createObjectURL(file) }), {
      shouldValidate: true,
      shouldDirty: true,
    });
  };

  useEffect(() => {
    reset(companyToForm(company));
  }, [company, reset]);

  // Track what changed for the save bar (Enhancement #5)
  const watchedValues = watch();
  const dirtyFields = useMemo(() => {
    if (!isDirty || !company) return [];
    const original = companyToForm(company);
    const labels = {
      companyLogo: 'Logo changed',
      companyName: 'Company name updated',
      companyEmail: 'Email updated',
      companyPhone: 'Phone updated',
      companyAddress: 'Address updated',
      companyWebsite: 'Website updated',
      companyAbout: 'About updated',
      companyObjectives: 'Objectives updated',
      companyRegistrationNumber: 'Registration number updated',
      type: 'Client type changed',
    };
    return Object.entries(labels).reduce((acc, [key, label]) => {
      const curr = watchedValues[key];
      const orig = original[key];
      // For logo, compare by checking if it's a File object (new upload)
      if (key === 'companyLogo') {
        if (curr instanceof File || curr?.preview) acc.push(label);
      } else if (curr !== orig && (curr || orig)) {
        acc.push(label);
      }
      return acc;
    }, []);
  }, [isDirty, company, watchedValues]);

  const onSubmit = handleSubmit(async (data) => {
    const formData = new FormData();

    formData.append('data', JSON.stringify({ ...data, companyId: company?.id }));
    formData.append('companyLogo', data.companyLogo);

    try {
      setLoading(true);
      const res = await axiosInstance.patch(endpoints.company.edit, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      mutate();
      enqueueSnackbar(res?.data.message);
    } catch (error) {
      enqueueSnackbar('Error has occured', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  });

  const handleActivateButtonClick = () => {
    if (hasValidPIC) {
      // PIC already exists — skip step 1, go straight to confirmation
      setStepperStep(1);
    } else {
      setStepperStep(0);
    }
    setStepperDialogOpen(true);
  };

  const closeStepperDialog = () => {
    setStepperDialogOpen(false);
    setPicFormData({ name: '', email: '', designation: '' });
    setStepperStep(0);
  };

  const closePicDialog = () => {
    setPicDialogOpen(false);
    setPicFormData({ name: '', email: '', designation: '' });
  };

  const handleCreatePIC = async () => {
    try {
      setLoading(true);
      await axiosInstance.post(`/api/pic/company/${id}`, { ...picFormData, companyId: id });
      enqueueSnackbar('Person In Charge added successfully!', { variant: 'success' });
      closePicDialog();
      mutate();
      // A new PIC on an account that isn't active yet continues into activation step
      if (!hasActiveClient && isAdmin) {
        setStepperStep(1);
      }
    } catch (error) {
      const errorMessage =
        error?.response?.data?.message || error?.message || 'Error adding Person In Charge';
      enqueueSnackbar(errorMessage, { variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleActivateClient = async () => {
    setIsActivating(true);
    try {
      const response = await axiosInstance.post(`${endpoints.company.root}/activateClient/${id}`);

      if (response.status === 200) {
        enqueueSnackbar('Client activation email sent successfully!', {
          variant: 'success',
        });
        setActivateDialogOpen(false);
        closeStepperDialog();
        mutate();
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Error activating client';
      enqueueSnackbar(errorMessage, {
        variant: 'error',
      });
    } finally {
      setIsActivating(false);
    }
  };

  const onClose = useCallback(() => {
    dialog.onFalse();
  }, [dialog]);

  if (isLoading) {
    return (
      <Box
        sx={{
          position: 'relative',
          top: 200,
          textAlign: 'center',
        }}
      >
        <CircularProgress
          thickness={7}
          size={25}
          sx={{
            color: (theme) => theme.palette.common.black,
            strokeLinecap: 'round',
          }}
        />
      </Box>
    );
  }

  const handlePackageLinkSuccess = () => {
    packageDialog.onFalse();
    mutate();
    enqueueSnackbar('New package added successfully!', { variant: 'success' });
  };

  const noCreditsLeft = creditSummary.remainingCredits <= 0;
  const picCount = company?.pic?.length || 0;
  const peopleCount = picCount + childAccountCount;
  const metaLine = [CLIENT_TYPE_LABEL[company?.type]].filter(Boolean);

  // ---------------------------------------------------------------- header

  const renderHeader = (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      alignItems={{ xs: 'flex-start', md: 'center' }}
      justifyContent="space-between"
      spacing={3}
    >
      <Stack direction="row" alignItems="center" spacing={2} sx={{ minWidth: 0 }}>
        <Tooltip title="Change logo">
          <Box
            component="label"
            sx={{
              position: 'relative',
              flexShrink: 0,
              cursor: 'pointer',
              borderRadius: 1.5,
              overflow: 'hidden',
              '&:hover .logo-overlay, &:focus-within .logo-overlay': { opacity: 1 },
            }}
          >
            <input hidden type="file" accept="image/*" onChange={handleLogoChange} />
            <Avatar
              variant="rounded"
              src={logoSrc || undefined}
              alt={company?.name}
              sx={{
                width: 56,
                height: 56,
                borderRadius: 1.5,
                border: `1px solid ${UI.border}`,
                bgcolor: '#F2F2F4',
                color: '#636366',
                fontWeight: 500,
              }}
            >
              {company?.name?.[0]?.toUpperCase()}
            </Avatar>
            <Box
              className="logo-overlay"
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'rgba(0,0,0,0.45)',
                color: '#fff',
                opacity: 0,
                transition: 'opacity 0.15s ease',
              }}
            >
              <Iconify icon="solar:camera-add-bold" width={22} />
            </Box>
          </Box>
        </Tooltip>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Typography
              noWrap
              sx={{
                fontFamily: (theme) => theme.typography.fontSecondaryFamily,
                fontSize: 36,
                lineHeight: 1.1,
                color: UI.ink,
              }}
            >
              {company?.name}
            </Typography>
            {hasActiveClient && (
              <Pill tone="success" dot>
                Active
              </Pill>
            )}
          </Stack>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 0.5 }}>
            {company?.clientId && (
              <Typography
                variant="body2"
                sx={{
                  color: UI.muted,
                  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                  fontSize: 13,
                }}
              >
                {company.clientId}
              </Typography>
            )}
            {metaLine.map((item, index) => (
              <React.Fragment key={item}>
                {(index > 0 || company?.clientId) && (
                  <Box component="span" sx={{ color: UI.muted }}>
                    ·
                  </Box>
                )}
                <Typography variant="body2" sx={{ color: UI.muted }}>
                  {item}
                </Typography>
              </React.Fragment>
            ))}
            {company?.website && (
              <>
                {metaLine.length > 0 && (
                  <Box component="span" sx={{ color: UI.muted }}>
                    ·
                  </Box>
                )}
                <Link
                  href={withProtocol(company.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="body2"
                  sx={{ color: UI.brand }}
                >
                  {company.website.replace(/^https?:\/\//i, '')}
                </Link>
              </>
            )}
          </Stack>
        </Box>
      </Stack>

      <Stack direction="row" alignItems="center" spacing={3} sx={{ flexShrink: 0 }}>
        <HeaderStat
          label="Credits"
          value={`${creditSummary.usedCredits} / ${creditSummary.totalCredits}`}
          warn={noCreditsLeft}
        />
        <HeaderStat
          label="Expires"
          value={nextExpiry ? nextExpiry.label.replace(' left', '') : '—'}
          warn={Boolean(nextExpiry?.tone)}
        />
        <Stack direction="row" spacing={1}>
          <Button
            onClick={packageDialog.onTrue}
            startIcon={<Iconify icon="eva:plus-fill" width={16} />}
            sx={outlineButtonSx}
          >
            Add package
          </Button>
          {isAdmin && !hasActiveClient && (
            <Button
              onClick={handleActivateButtonClick}
              startIcon={<Iconify icon="eva:email-outline" width={16} />}
              sx={outlineButtonSx}
            >
              Activate account
            </Button>
          )}
        </Stack>
      </Stack>
    </Stack>
  );

  const renderCreditBanner = noCreditsLeft && !creditBannerClosed && (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1.5}
      sx={{
        px: 2,
        py: 1.25,
        borderRadius: 1.5,
        bgcolor: UI.warnBg,
        border: `1px solid ${UI.warnBorder}`,
      }}
    >
      <Iconify icon="eva:alert-circle-outline" width={18} sx={{ color: UI.warn, flexShrink: 0 }} />
      <Typography variant="body2" sx={{ color: UI.ink, flex: 1 }}>
        No credits remaining. Campaigns for this client will not launch until a package is added.
      </Typography>
      <Button disableRipple onClick={packageDialog.onTrue} sx={linkButtonSx}>
        Add package
      </Button>
      <IconButton size="small" onClick={() => setCreditBannerClosed(true)}>
        <Iconify icon="eva:close-fill" width={16} sx={{ color: UI.muted }} />
      </IconButton>
    </Stack>
  );

  // ---------------------------------------------------------------- overview

  const overviewUsed = overviewPackage?.creditsUsed || 0;
  const overviewTotal = overviewPackage?.totalCredits || 0;
  const overviewValidity = packageValidity(overviewPackage?.expiredAt);

  const overviewExpired = overviewPackage?.status && overviewPackage.status !== 'ACTIVE';

  const renderPackageCard = (
    <Box sx={panelSx}>
      <PanelHeader title="Current package">
        <Button
          onClick={overviewPackage ? () => setActiveTab('packages') : packageDialog.onTrue}
          sx={smallButtonSx}
        >
          {overviewPackage ? 'View' : 'Add package'}
        </Button>
      </PanelHeader>

      <Box sx={panelBodySx}>
        {overviewPackage ? (
          <>
            <PanelRow label="Package">
              {overviewPackage.package?.name ||
                overviewPackage.customPackage?.customName ||
                'Custom package'}
            </PanelRow>
            <PanelRow label="Package ID">{overviewPackage.subscriptionId || '—'}</PanelRow>
            <PanelRow label="Credits used">
              {(() => {
                const pct = overviewTotal > 0 ? (overviewUsed / overviewTotal) * 100 : 0;
                const remaining = overviewTotal > 0 ? ((overviewTotal - overviewUsed) / overviewTotal) * 100 : 0;
                let barColor = '#1ABF66'; // green
                if (remaining < 10) barColor = '#E53935'; // red
                else if (remaining <= 50) barColor = '#F5A623'; // amber
                return (
                  <Stack spacing={0.75} sx={{ minWidth: 140 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography sx={{ fontSize: 13, fontWeight: 600, color: UI.ink }}>
                        {overviewUsed} / {overviewTotal}
                      </Typography>
                      <Typography sx={{ fontSize: 12, color: UI.muted }}>
                        {Math.round(pct)}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(pct, 100)}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: '#F2F2F4',
                        '& .MuiLinearProgress-bar': {
                          borderRadius: 3,
                          bgcolor: barColor,
                        },
                      }}
                    />
                  </Stack>
                );
              })()}
            </PanelRow>
            <PanelRow label="Validity" last>
              <Box
                component="span"
                sx={{ color: overviewExpired || overviewValidity.tone ? UI.warn : 'inherit' }}
              >
                {overviewExpired ? overviewPackage.status.toLowerCase() : overviewValidity.label}
              </Box>
            </PanelRow>
          </>
        ) : (
          <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
            <Iconify icon="eva:archive-outline" width={36} sx={{ color: UI.muted, opacity: 0.5 }} />
            <Typography variant="body2" sx={{ color: UI.muted }}>
              No package is connected yet.
            </Typography>
            <Button
              onClick={packageDialog.onTrue}
              startIcon={<Iconify icon="eva:plus-fill" width={16} />}
              sx={smallButtonSx}
            >
              Add package
            </Button>
          </Stack>
        )}
      </Box>
    </Box>
  );

  const renderPicCard = (
    <Box sx={panelSx}>
      <PanelHeader title="People in charge">
        <Button onClick={() => setActiveTab('people')} sx={smallButtonSx}>
          Manage
        </Button>
      </PanelHeader>

      <Box sx={panelBodySx}>
        {company?.pic?.length ? (
          company.pic.map((pic, index) => (
            <Box
              key={pic.id}
              sx={{
                py: 2,
                ...(index < company.pic.length - 1 && { borderBottom: `1px solid ${UI.border}` }),
              }}
            >
              <PersonCell name={pic.name} secondary={pic.designation || pic.email} />
            </Box>
          ))
        ) : (
          <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
            <Iconify icon="eva:person-outline" width={36} sx={{ color: UI.muted, opacity: 0.5 }} />
            <Typography variant="body2" sx={{ color: UI.muted }}>
              No person in charge yet.
            </Typography>
            <Button
              onClick={() => setPicDialogOpen(true)}
              startIcon={<Iconify icon="eva:plus-fill" width={16} />}
              sx={smallButtonSx}
            >
              Add PIC
            </Button>
          </Stack>
        )}
      </Box>
    </Box>
  );

  const renderOverview = (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 320px' },
          gap: 3,
          alignItems: 'start',
        }}
      >
        <CompanyEditForm />
        <Stack spacing={3}>
          {renderPackageCard}
          {renderPicCard}
        </Stack>
      </Box>
    </FormProvider>
  );

  // Shown on every tab, since the header logo can be changed from any of them
  const renderSaveBar = isDirty && (
    <Stack
      direction="row"
      alignItems="center"
      spacing={2}
      sx={{
        position: 'fixed',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: (theme) => theme.zIndex.appBar + 1,
        pl: 2.5,
        pr: 1,
        py: 1,
        borderRadius: 1.5,
        bgcolor: UI.ink,
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
      }}
    >
      <Typography variant="body2" sx={{ color: '#fff', whiteSpace: 'nowrap' }}>
        Unsaved changes
      </Typography>
      {dirtyFields.length > 0 && (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
          {dirtyFields.map((label) => (
            <Chip
              key={label}
              label={label}
              size="small"
              sx={{
                height: 22,
                fontSize: 11,
                fontWeight: 500,
                bgcolor: 'rgba(255,255,255,0.15)',
                color: '#D1D1D6',
                '& .MuiChip-label': { px: 1 },
              }}
            />
          ))}
        </Stack>
      )}
      <Button
        onClick={() => reset(companyToForm(company))}
        disabled={loading}
        sx={{ color: '#D1D1D6', textTransform: 'none', fontWeight: 500 }}
      >
        Discard
      </Button>
      <LoadingButton onClick={onSubmit} loading={loading} sx={smallButtonSx}>
        Save changes
      </LoadingButton>
    </Stack>
  );

  // ---------------------------------------------------------------- people

  const renderPeople = (
    <Box sx={panelSx}>
      <PanelHeader title="People & accounts">
        {/* Only the first PIC is used (activation email goes to them), so offer it until one exists */}
        {picCount === 0 && (
          <Button
            onClick={() => setPicDialogOpen(true)}
            startIcon={<Iconify icon="eva:plus-fill" width={16} />}
            sx={smallButtonSx}
          >
            Add PIC
          </Button>
        )}
        <Tooltip
          title={
            canInviteChildAccounts
              ? ''
              : 'The account must be activated by its PIC before team members can be invited'
          }
        >
          <span>
            <Button
              onClick={() => setInviteChildDialog(true)}
              disabled={!canInviteChildAccounts}
              startIcon={<Iconify icon="eva:plus-fill" width={16} />}
              sx={smallButtonSx}
            >
              Invite
            </Button>
          </span>
        </Tooltip>
      </PanelHeader>

      <Box sx={panelBodySx}>
        <Scrollbar>
          <Table sx={{ minWidth: 720, ...tableSx }}>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Role / account</TableCell>
                <TableCell align="right">Status</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              <PICList personIncharge={company?.pic} companyId={company?.id} onUpdate={mutate} />
              <ChildAccountList
                company={company}
                inviteDialogOpen={inviteChildDialog}
                onInviteDialogClose={() => setInviteChildDialog(false)}
                onCountChange={setChildAccountCount}
              />
              {peopleCount === 0 && (
                <TableRow>
                  <TableCell colSpan={5} sx={{ py: 5, textAlign: 'center' }}>
                    <Stack alignItems="center" spacing={1.5}>
                      <Iconify icon="eva:people-outline" width={36} sx={{ color: UI.muted, opacity: 0.5 }} />
                      <Typography variant="body2" sx={{ color: UI.muted }}>
                        No people yet. Add a person in charge to activate this client account.
                      </Typography>
                      <Button
                        onClick={() => setPicDialogOpen(true)}
                        startIcon={<Iconify icon="eva:plus-fill" width={16} />}
                        sx={smallButtonSx}
                      >
                        Add PIC
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Scrollbar>
      </Box>

      <PanelFooter
        summary={`${picCount} PIC · ${childAccountCount} child account${
          childAccountCount === 1 ? '' : 's'
        }`}
      />
    </Box>
  );

  // ---------------------------------------------------------------- page

  return (
    <>
      <Container maxWidth="lg">
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2.5 }}>
          <Button
            aria-label="Back to clients"
            onClick={() => router.push(paths.dashboard.company.discover)}
            sx={{ ...smallButtonSx, minWidth: 32, width: 32, px: 0, mr: 0.5 }}
          >
            <Iconify icon="eva:arrow-ios-back-fill" width={18} />
          </Button>
          <Link
            component="button"
            type="button"
            variant="body2"
            underline="hover"
            onClick={() => router.push(paths.dashboard.company.discover)}
            sx={{ color: UI.muted }}
          >
            Clients
          </Link>
          <Typography variant="body2" sx={{ color: UI.muted }}>
            /
          </Typography>
          <Typography variant="body2" sx={{ color: UI.ink }}>
            {company?.name}
          </Typography>
        </Stack>

        {renderHeader}

        <Tabs
          value={activeTab}
          onChange={(e, val) => setActiveTab(val)}
          sx={{
            mt: 3,
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44,
              px: 0,
              mr: 3,
              fontSize: 14,
              fontWeight: 500,
              textTransform: 'none',
              color: UI.muted,
              '&:hover': { color: UI.ink },
            },
            '& .Mui-selected': { color: `${UI.ink} !important` },
            '& .MuiTabs-indicator': { bgcolor: UI.ink, height: 2 },
          }}
        >
          <Tab value="overview" label={<TabLabel icon="eva:grid-outline" label="Overview" />} />
          <Tab
            value="packages"
            label={
              <TabLabel
                icon="eva:archive-outline"
                label="Packages"
                count={company?.subscriptions?.length || 0}
              />
            }
          />
          <Tab
            value="campaigns"
            label={<TabLabel icon="eva:flag-outline" label="Campaigns" count={campaigns.length} />}
          />
          <Tab
            value="people"
            label={
              <TabLabel icon="eva:people-outline" label="People & accounts" count={peopleCount} />
            }
          />
        </Tabs>
      </Container>

      {/* Grey band under the tabs, full width of the page and down to the bottom; cards sit on it */}
      <Box
        sx={{
          flexGrow: 1,
          bgcolor: CONTENT_BG,
          borderTop: `1px solid ${PANEL_BORDER}`,
          // cancel the dashboard main's side/bottom padding so the band reaches the edges
          mx: { lg: -2 },
          mb: { xs: `-${HEADER.H_MOBILE + 8}px`, lg: `-${HEADER.H_DESKTOP + 8}px` },
          pt: 3,
        }}
      >
        <Container maxWidth="lg">
          <Stack spacing={3} sx={{ pb: isDirty ? 14 : 6 }}>
            {renderCreditBanner}

            {activeTab === 'overview' && renderOverview}

            {activeTab === 'packages' && (
              <PackageHistoryList
                dataFiltered={company?.subscriptions}
                onRefresh={() => mutate()}
                onAdd={packageDialog.onTrue}
              />
            )}

            {activeTab === 'campaigns' && <ClientCampaignList campaigns={campaigns} />}

            {/* Kept mounted so the tab badge knows the child account count */}
            <Box sx={{ display: activeTab === 'people' ? 'block' : 'none' }}>{renderPeople}</Box>
          </Stack>
        </Container>
      </Box>

      {renderSaveBar}

      {/* Create new brand dialog */}
      <Dialog open={dialog.value}>
        <DialogContent>
          <CreateBrand companyId={company?.id} onClose={onClose} />
        </DialogContent>
      </Dialog>

      <PackageCreateDialog
        open={packageDialog.value}
        onClose={packageDialog.onFalse}
        clientId={id}
        onRefresh={handlePackageLinkSuccess}
      />

      {/* PIC Creation Dialog (standalone, e.g. from People tab) */}
      <Dialog open={picDialogOpen} onClose={closePicDialog} maxWidth="sm" fullWidth>
        <Box sx={{ p: 3, pb: 2 }}>
          <Typography fontSize={28} fontFamily="Instrument Serif">
            Add Person In Charge
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {hasActiveClient
              ? 'Add another person in charge for this client'
              : 'Please provide PIC information to activate this client account'}
          </Typography>
        </Box>
        <Divider sx={{ mx: 2 }} />
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={2.5}>
            <TextField
              label="Name"
              value={picFormData.name}
              onChange={(e) => setPicFormData({ ...picFormData, name: e.target.value })}
              fullWidth
              required
              placeholder="Enter name"
            />
            <TextField
              label="Email"
              type="email"
              value={picFormData.email}
              onChange={(e) => setPicFormData({ ...picFormData, email: e.target.value })}
              fullWidth
              required
              placeholder="Enter email address"
            />
            <TextField
              label="Designation"
              value={picFormData.designation}
              onChange={(e) => setPicFormData({ ...picFormData, designation: e.target.value })}
              fullWidth
              required
              placeholder="e.g., Manager, Director"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
          <Button onClick={closePicDialog} disabled={loading} sx={dialogCancelSx}>
            Cancel
          </Button>
          <LoadingButton
            onClick={handleCreatePIC}
            variant="contained"
            loading={loading}
            disabled={!picFormData.name || !picFormData.email || !picFormData.designation}
            sx={{
              bgcolor: '#1340FF',
              borderRadius: '8px',
              border: '1px solid #1a32c4',
              borderBottom: '3px solid #102387',
              px: 3,
              '&:hover': { bgcolor: '#1a32c4' },
              '&.Mui-disabled': {
                bgcolor: '#E7E7E7',
                color: '#8E8E93',
                border: '1px solid #E7E7E7',
                borderBottom: '3px solid #C4CDD5',
              },
            }}
          >
            {hasActiveClient ? 'Save' : 'Save & Continue'}
          </LoadingButton>
        </DialogActions>
      </Dialog>

      {/* Stepper Dialog: Add PIC → Confirm Activation */}
      <Dialog open={stepperDialogOpen} onClose={closeStepperDialog} maxWidth="sm" fullWidth>
        <Box sx={{ p: 3, pb: 2 }}>
          <Typography fontSize={28} fontFamily="Instrument Serif">
            {stepperStep === 0 ? 'Add Person In Charge' : 'Activate Client Account?'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {stepperStep === 0
              ? 'Step 1 of 2 — Provide PIC details to continue'
              : `Step 2 of 2 — Confirm activation`}
          </Typography>
        </Box>
        <Divider sx={{ mx: 2 }} />
        <DialogContent sx={{ pt: 3 }}>
          {stepperStep === 0 ? (
            <Stack spacing={2.5}>
              <TextField
                label="Name"
                value={picFormData.name}
                onChange={(e) => setPicFormData({ ...picFormData, name: e.target.value })}
                fullWidth
                required
                placeholder="Enter name"
              />
              <TextField
                label="Email"
                type="email"
                value={picFormData.email}
                onChange={(e) => setPicFormData({ ...picFormData, email: e.target.value })}
                fullWidth
                required
                placeholder="Enter email address"
              />
              <TextField
                label="Designation"
                value={picFormData.designation}
                onChange={(e) => setPicFormData({ ...picFormData, designation: e.target.value })}
                fullWidth
                required
                placeholder="e.g., Manager, Director"
              />
            </Stack>
          ) : (
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                An activation email will be sent to the PIC. They will be able to log in and manage
                campaigns for this company.
              </Typography>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">
                  Company Name
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {company?.name || 'N/A'}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">
                  PIC Email
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {company?.pic?.[0]?.email || picFormData.email || 'N/A'}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" color="text.secondary">
                  Package
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {currentPackage?.package?.name ||
                    currentPackage?.customPackage?.customName ||
                    'No package assigned'}
                </Typography>
              </Stack>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
          {stepperStep === 0 ? (
            <>
              <Button onClick={closeStepperDialog} disabled={loading} sx={dialogCancelSx}>
                Cancel
              </Button>
              <LoadingButton
                onClick={async () => {
                  await handleCreatePIC();
                }}
                variant="contained"
                loading={loading}
                disabled={!picFormData.name || !picFormData.email || !picFormData.designation}
                sx={{
                  bgcolor: '#1340FF',
                  borderRadius: '8px',
                  border: '1px solid #1a32c4',
                  borderBottom: '3px solid #102387',
                  px: 3,
                  '&:hover': { bgcolor: '#1a32c4' },
                  '&.Mui-disabled': {
                    bgcolor: '#E7E7E7',
                    color: '#8E8E93',
                    border: '1px solid #E7E7E7',
                    borderBottom: '3px solid #C4CDD5',
                  },
                }}
              >
                Next
              </LoadingButton>
            </>
          ) : (
            <>
              {!hasValidPIC && (
                <Button
                  onClick={() => setStepperStep(0)}
                  disabled={isActivating}
                  sx={dialogCancelSx}
                >
                  Back
                </Button>
              )}
              <Button onClick={closeStepperDialog} disabled={isActivating} sx={dialogCancelSx}>
                Cancel
              </Button>
              <LoadingButton
                onClick={handleActivateClient}
                variant="contained"
                loading={isActivating}
                sx={{
                  bgcolor: '#1ABF66',
                  borderRadius: '8px',
                  border: '1px solid #15A35A',
                  borderBottom: '3px solid #0D8A4A',
                  px: 3,
                  '&:hover': { bgcolor: '#15A35A' },
                }}
              >
                Activate
              </LoadingButton>
            </>
          )}
        </DialogActions>
      </Dialog>

      {/* Legacy Client Activation Dialog (kept for direct activation calls) */}
      <Dialog
        open={activateDialogOpen}
        onClose={() => setActivateDialogOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <Box sx={{ p: 3, pb: 2 }}>
          <Typography fontSize={28} fontFamily="Instrument Serif">
            Activate Client Account?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Send activation email to the PIC
          </Typography>
        </Box>
        <Divider sx={{ mx: 2 }} />
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                Company Name
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {company?.name || 'N/A'}
              </Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                PIC Email
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {company?.pic?.[0]?.email || 'N/A'}
              </Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                Package
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {currentPackage?.package?.name ||
                  currentPackage?.customPackage?.customName ||
                  'No package assigned'}
              </Typography>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
          <Button
            onClick={() => setActivateDialogOpen(false)}
            disabled={isActivating}
            sx={dialogCancelSx}
          >
            Cancel
          </Button>
          <LoadingButton
            onClick={handleActivateClient}
            variant="contained"
            loading={isActivating}
            sx={{
              bgcolor: '#1ABF66',
              borderRadius: '8px',
              border: '1px solid #15A35A',
              borderBottom: '3px solid #0D8A4A',
              px: 3,
              '&:hover': { bgcolor: '#15A35A' },
            }}
          >
            Activate
          </LoadingButton>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CompanyEditView;

CompanyEditView.propTypes = {
  id: PropTypes.string,
};
