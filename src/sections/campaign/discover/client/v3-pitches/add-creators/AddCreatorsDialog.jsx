import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { m, AnimatePresence } from 'framer-motion';
import React, { useMemo, useState, useEffect, useCallback } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Stack,
  Dialog,
  Button,
  Divider,
  Tooltip,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogContent,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { useBlockSwipeBack } from 'src/hooks/use-block-swipe-back';

import axiosInstance from 'src/utils/axios';
import { campaignHasClient } from 'src/utils/campaign-flow';
import {
  metricLabel,
  metricError,
  PLATFORM_LIST,
  hasSafePrimaryMetric,
  isRecentViewsPlatform,
  normalizePrimaryMetric,
  formatPrimaryMetricInput,
  sanitizePrimaryMetricInput,
} from 'src/utils/platform-metric';

import { useAuthContext } from 'src/auth/hooks';
import { useGetAllCreators } from 'src/api/creator';

import Iconify from 'src/components/iconify';

import FieldLabel from './components/FieldLabel';
import useLinkSearch from './hooks/use-link-search';
import NonPlatformRows from './components/NonPlatformRows';
import ProfileLinkField from './components/ProfileLinkField';
import useNonPlatformRows from './hooks/use-non-platform-rows';
import CreatorSearchField from './components/CreatorSearchField';
import useNoClientGuard from '../no-client-guard/use-no-client-guard';
import useGuestExtraction from '../guest-extraction/use-guest-extraction';
import CreatorFieldLoading from '../guest-extraction/creator-field-loading';
import NoClientConfirmDialog from '../no-client-guard/NoClientConfirmDialog';
import { validateProfileLink } from '../guest-extraction/profile-link-validation';
import ScrapeTextFieldReveal, { ScrapeRevealGate } from '../scrape-text-field-reveal';
import EngagementBreakdownDialog from '../guest-extraction/engagement-breakdown-dialog';
import { FIELD_SX, ROW_MOTION, FIELD_HEIGHT, SCRAPE_FETCHING, ACTION_BUTTON_SX } from './constants';
import {
  ACTIONS,
  MAX_ROWS,
  ROW_STATUS,
  isRowActive,
  fieldProvenanceOf,
  FIELD_UPDATE_SOURCE,
  hasSafeFollowerCount,
} from '../guest-extraction/creator-row-machine';
import {
  metricFieldProps,
  getCreditsRemaining,
  getStoredProfileLink,
  getPlatformSaveResult,
  hasMediaKitForPlatform,
  normalizeSaveErrorBody,
  getPlatformFollowerCount,
  getPlatformEngagementRate,
  formatFollowerCountDisplay,
  getDefaultPlatformFromMediaKit,
  resolveInitialPlatformForCreator,
} from './utils';

function CreditsRemainingBadge({ campaign }) {
  const creditsRemaining = getCreditsRemaining(campaign);
  if (creditsRemaining === null) return null;

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        gap: 0.75,
        bgcolor: '#fff',
        border: '1px solid #E7E7E7',
        borderRadius: 1,
        px: 1,
        py: 1,
      }}
    >
      <Typography
        variant="body2"
        sx={{
          color: '#636366',
          fontWeight: 500,
          fontSize: '0.8125rem',
        }}
      >
        Credits Remaining
      </Typography>
      <Box
        sx={{
          bgcolor: '#1340FF',
          color: '#fff',
          fontWeight: 600,
          fontSize: '0.75rem',
          px: 1,
          py: 0.25,
          borderRadius: 0.5,
          minWidth: 24,
          textAlign: 'center',
        }}
      >
        {creditsRemaining}
      </Box>
    </Box>
  );
}

CreditsRemainingBadge.propTypes = {
  campaign: PropTypes.object,
};

export default function AddCreatorsDialog({
  open,
  onClose,
  campaign,
  pitches,
  onUpdated,
  scrapeEnabled,
  allowGuests = false,
}) {
  const { data, isLoading } = useGetAllCreators(open);
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useAuthContext();
  useBlockSwipeBack(open);

  const showShortlistActionChoice =
    user?.role !== 'client' && campaign?.submissionVersion === 'v4' && campaignHasClient(campaign);
  const { guard, dialogProps: noClientDialogProps } = useNoClientGuard(campaign);
  const skipDraftRow = useCallback(
    (row) => hasMediaKitForPlatform(row.creator, row.selectedPlatform),
    []
  );
  const resolveCreator = useCallback(
    (creatorId) => (data || []).find((creator) => creator.id === creatorId) ?? null,
    [data]
  );

  const {
    state: rowState,
    dispatch,
    removeRow,
    setLink,
    setCreator,
    setSource,
    applySaveResult,
    completeSuccessfulSave,
  } = useGuestExtraction({
    campaignId: campaign?.id,
    enabled: open,
    kind: 'platform',
    skipDraftRow,
    resolveCreator,
    recoveryReady: !isLoading,
  });

  const creatorRows = useMemo(
    () =>
      rowState.rows.map((row) => ({
        ...row,
        selectedPlatform: row.selectedPlatform ?? '',
        hasMediaKit: hasMediaKitForPlatform(row.creator, row.selectedPlatform),
      })),
    [rowState.rows]
  );

  const [submitting, setSubmitting] = useState(false);
  const [breakdownRowId, setBreakdownRowId] = useState(null);
  const breakdownRow = creatorRows.find((row) => row.id === breakdownRowId);

  const { conflictOf, linkSearchOptions } = useLinkSearch({
    pitches,
    creators: data,
    enabled: allowGuests,
  });

  const nonPlatform = useNonPlatformRows({
    campaign,
    open,
    allowGuests,
    scrapeEnabled,
    conflictOf,
    onUpdated,
  });

  const totalRows = creatorRows.length + nonPlatform.rows.length;

  const convertToGuest = (platformRowId, link) => {
    nonPlatform.addFromLink(link);
    removeRow(platformRowId);
  };

  const shortlistedCreators = campaign?.shortlisted || [];
  const shortlistedIds = new Set(shortlistedCreators.map((c) => c.userId));

  const pitchUserIds = new Set((pitches || []).filter((p) => p.userId).map((p) => p.userId));

  const isInMasterList = (creator) =>
    shortlistedIds.has(creator?.id) || pitchUserIds.has(creator?.id);

  const getFilteredOptions = (currentRowId) => {
    const selectedInOtherRows = creatorRows
      .filter((row) => row.id !== currentRowId && row.creator)
      .map((row) => row.creator.id);

    return (data || [])
      .filter((item) => item.status === 'active' && item?.creator?.isFormCompleted)
      .filter((item) => !selectedInOtherRows.includes(item.id));
  };

  const handleAddCreatorRow = () => {
    if (totalRows < MAX_ROWS) dispatch({ type: ACTIONS.ADD_ROW });
  };

  const handleRemoveCreatorRow = () => {
    if (totalRows <= 1) return;
    if (nonPlatform.removeLast()) return;
    removeRow(creatorRows[creatorRows.length - 1].id);
  };

  const handleCreatorRowChange = (rowId, selectedCreator) => {
    const row = creatorRows.find((r) => r.id === rowId);
    if (!row) return;

    if (selectedCreator === null) {
      setCreator(rowId, null);
      return;
    }

    const selectedPlatform = scrapeEnabled
      ? getDefaultPlatformFromMediaKit(selectedCreator) || 'instagram'
      : resolveInitialPlatformForCreator(selectedCreator, row.selectedPlatform);
    const hasSelectedMediaKit = hasMediaKitForPlatform(selectedCreator, selectedPlatform);
    const hasStoredLink = Boolean(getStoredProfileLink(selectedCreator, selectedPlatform));
    const followerCount =
      selectedCreator && selectedPlatform
        ? getPlatformFollowerCount(selectedCreator, selectedPlatform) || ''
        : '';

    let sourceMode = null;
    if (scrapeEnabled && !hasStoredLink) sourceMode = hasSelectedMediaKit ? 'connected' : 'manual';

    setCreator(rowId, selectedCreator, {
      selectedPlatform: selectedPlatform || null,
      sourceMode,
      platform: selectedPlatform || null,
      followerCount,
      engagementRate:
        scrapeEnabled && selectedPlatform
          ? (getPlatformEngagementRate(selectedCreator, selectedPlatform) ?? '')
          : '',
    });
  };

  const handleSourceChange = useCallback(
    (rowId, platform) => {
      const row = creatorRows.find((entry) => entry.id === rowId);
      if (!row?.creator || !platform) return;

      const connected = hasMediaKitForPlatform(row.creator, platform);
      const storedLink = getStoredProfileLink(row.creator, platform);
      let sourceMode = 'manual';
      if (connected) sourceMode = 'connected';
      else if (storedLink) sourceMode = 'stored';
      setSource(rowId, {
        selectedPlatform: platform,
        sourceMode,
        profileLink: connected ? '' : storedLink,
        platform: connected ? platform : null,
        followerCount: getPlatformFollowerCount(row.creator, platform) || '',
        engagementRate: getPlatformEngagementRate(row.creator, platform) ?? '',
      });
    },
    [creatorRows, setSource]
  );

  const handleManualLinkInput = useCallback(
    (rowId, value) => {
      const row = creatorRows.find((entry) => entry.id === rowId);
      const detected = validateProfileLink(value);
      if (!row?.creator || !detected.ok || detected.profile.platform === row.selectedPlatform) {
        setLink(rowId, value);
        return;
      }

      const { platform } = detected.profile;
      if (hasMediaKitForPlatform(row.creator, platform)) {
        handleSourceChange(rowId, platform);
        return;
      }

      setSource(rowId, {
        selectedPlatform: platform,
        sourceMode: 'manual',
        profileLink: value,
        platform: null,
        followerCount: getPlatformFollowerCount(row.creator, platform) || '',
        engagementRate: getPlatformEngagementRate(row.creator, platform) ?? '',
      });
    },
    [creatorRows, handleSourceChange, setLink, setSource]
  );

  useEffect(() => {
    if (!open || !scrapeEnabled) return;
    creatorRows.forEach((row) => {
      if (row.creator && row.selectedPlatform && !row.sourceMode) {
        handleSourceChange(row.id, row.selectedPlatform);
      }
    });
  }, [creatorRows, handleSourceChange, open, scrapeEnabled]);

  const handlePlatformChange = (rowId, platform) => {
    const row = creatorRows.find((r) => r.id === rowId);
    if (!row) return;

    const hasMediaKit = hasMediaKitForPlatform(row.creator, platform);
    const resolvedFollowerCount = getPlatformFollowerCount(row.creator, platform);
    const previousPlatform = row.selectedPlatform;
    const previousResolvedFollowerCount =
      row.creator && previousPlatform ? getPlatformFollowerCount(row.creator, previousPlatform) : 0;
    const isUsingPreviousPlatformStoredValue =
      previousResolvedFollowerCount > 0 &&
      Number(row.followerCount || 0) === Number(previousResolvedFollowerCount);
    let nextFollowerCount = '';
    if (row.creator && hasMediaKit) nextFollowerCount = resolvedFollowerCount || '';
    else if (row.creator && resolvedFollowerCount > 0) nextFollowerCount = resolvedFollowerCount;
    else if (row.creator && !isUsingPreviousPlatformStoredValue) {
      nextFollowerCount = row.followerCount;
    }

    if (!scrapeEnabled) {
      setSource(rowId, {
        selectedPlatform: platform || null,
        sourceMode: null,
        profileLink: '',
        platform: platform || null,
        followerCount: nextFollowerCount,
        engagementRate: '',
      });
    }
  };

  const handleFollowerCountChange = (rowId, value) => {
    const row = creatorRows.find((r) => r.id === rowId);
    if (!row || row.hasMediaKit) return;
    dispatch({ type: ACTIONS.EDIT_FIELD, rowId, field: 'followerCount', value });
  };

  const handleAdminCommentsChange = (rowId, value) => {
    dispatch({ type: ACTIONS.SET_COMMENTS, rowId, value });
  };

  const getValidCreatorsFromRows = () =>
    creatorRows.filter((row) => row.creator !== null).map((row) => row.creator);
  const hasMissingPlatformSelection = creatorRows.some(
    (row) => row.creator && !row.selectedPlatform
  );
  const hasPlatformMismatch = creatorRows.some(
    (row) =>
      scrapeEnabled &&
      row.creator &&
      row.sourceMode !== 'connected' &&
      row.platform !== row.selectedPlatform
  );
  const hasMissingFollowerCount = creatorRows.some((row) => {
    if (!row.creator) return false;
    if (row.followerCount && Number(row.followerCount) > 0) return false;
    const scrapeInFlight =
      scrapeEnabled && !row.hasMediaKit && isRowActive(row) && Boolean(row.extractionId);
    return !scrapeInFlight;
  });
  const hasUsableScrapeEvidence = (row) =>
    Boolean(row.completionReceipt) || (isRowActive(row) && Boolean(row.extractionId));
  const isManualPlatformMetricsRow = (row) =>
    !row.hasMediaKit && !hasUsableScrapeEvidence(row) && hasSafeFollowerCount(row.followerCount);
  const hasBlockingSaveError = creatorRows.some(
    (row) =>
      row.creator &&
      row.saveError &&
      !(row.saveError.code === 'FALLBACK_NOT_ALLOWED' && isManualPlatformMetricsRow(row))
  );

  const nothingToAdd = getValidCreatorsFromRows().length + nonPlatform.rowsToSave.length === 0;
  const submitDisabled =
    nothingToAdd ||
    hasMissingPlatformSelection ||
    hasPlatformMismatch ||
    hasMissingFollowerCount ||
    hasBlockingSaveError ||
    nonPlatform.hasBlocking ||
    nonPlatform.saving;

  const resetLocalState = () => {
    setSubmitting(false);
    setBreakdownRowId(null);
  };

  const handleCloseAll = () => {
    resetLocalState();
    onClose?.();
  };

  const handleSubmit = async (action) => {
    const explicitAction = action === 'approve' || action === 'send_to_client' ? action : undefined;

    const validRows = creatorRows.filter((row) => row.creator !== null);
    const nonPlatformRows = nonPlatform.rowsToSave;
    const guestCount = nonPlatformRows.length;
    if ((!validRows.length && !guestCount) || !campaign?.id) return;
    if (
      validRows.some(
        (row) =>
          row.saveError &&
          !(row.saveError.code === 'FALLBACK_NOT_ALLOWED' && isManualPlatformMetricsRow(row))
      )
    ) {
      return;
    }

    const MAX_FOLLOWER_COUNT = 2_000_000_000;
    const invalidRow = validRows.find((row) => {
      const count = row.followerCount ? parseInt(row.followerCount, 10) : 0;
      return count > MAX_FOLLOWER_COUNT;
    });
    if (invalidRow) {
      enqueueSnackbar('Follower count is too large. Please enter a valid number.', {
        variant: 'error',
      });
      return;
    }

    const invalidEngagementRow = validRows.find((row) => {
      const rate = String(row.engagementRate ?? '').trim();
      return rate.length > 0 && !hasSafePrimaryMetric(row.selectedPlatform, rate);
    });
    if (invalidEngagementRow) {
      enqueueSnackbar(
        isRecentViewsPlatform(invalidEngagementRow.selectedPlatform)
          ? metricError('threads')
          : 'Engagement rate must be between 0 and 1000.',
        { variant: 'error' }
      );
      return;
    }

    const missingPlatformRow = validRows.find((row) => !row.selectedPlatform);
    if (missingPlatformRow) {
      enqueueSnackbar('Please select Instagram, TikTok, or Threads for each creator.', {
        variant: 'error',
      });
      return;
    }

    const mismatchedPlatformRow = validRows.find(
      (row) =>
        scrapeEnabled && row.sourceMode !== 'connected' && row.platform !== row.selectedPlatform
    );
    if (mismatchedPlatformRow) {
      enqueueSnackbar('Each profile link must match its selected platform.', { variant: 'error' });
      return;
    }

    const missingFollowerRow = validRows.find((row) => {
      if (row.followerCount && Number(row.followerCount) > 0) return false;
      const scrapeInFlight =
        scrapeEnabled && !row.hasMediaKit && isRowActive(row) && Boolean(row.extractionId);
      return !scrapeInFlight;
    });
    if (missingFollowerRow) {
      enqueueSnackbar('Please fill in follower count for each creator.', {
        variant: 'error',
      });
      return;
    }

    guard(
      () => submitAll(validRows, nonPlatformRows, explicitAction),
      validRows.length + guestCount
    );
  };

  const submitAll = async (validRows, nonPlatformRows, explicitAction) => {
    setSubmitting(true);
    try {
      const platformSaved = validRows.length
        ? await submitShortlist(validRows, explicitAction)
        : true;
      const nonPlatformSaved = nonPlatformRows.length
        ? await nonPlatform.save(nonPlatformRows, explicitAction)
        : true;
      if (!platformSaved || !nonPlatformSaved) return;

      const total = validRows.length + nonPlatformRows.length;
      enqueueSnackbar(
        total > 1 ? 'Creators shortlisted successfully.' : 'Creator shortlisted successfully.',
        { variant: 'success' }
      );
      handleCloseAll();
    } finally {
      setSubmitting(false);
    }
  };

  const submitShortlist = async (validRows, explicitAction) => {
    try {
      const response = await axiosInstance.post('/api/campaign/v3/shortlistCreator', {
        campaignId: campaign.id,
        ...(explicitAction ? { action: explicitAction } : {}),
        creators: validRows.map((row) => {
          const parsedFollowerCount = row.followerCount
            ? parseInt(row.followerCount, 10)
            : undefined;
          const isManualEntry = isManualPlatformMetricsRow(row);
          const engagementRate = normalizePrimaryMetric(
            row.selectedPlatform,
            String(row.engagementRate ?? '').trim()
          );
          return {
            id: row.creator.id,
            followerCount: !Number.isNaN(parsedFollowerCount) ? parsedFollowerCount : undefined,
            selectedPlatform: row.selectedPlatform,
            adminComments: row.adminComments?.trim() || undefined,
            ...(isManualEntry && engagementRate ? { engagementRate } : {}),
            ...(isManualEntry && row.profileLink?.trim()
              ? { manualProfileLink: row.profileLink.trim() }
              : {}),
            ...(!isManualEntry && row.profileLink?.trim()
              ? {
                  profileLink: row.profileLink.trim(),
                  engagementRate: engagementRate || undefined,
                  completionReceipt: row.completionReceipt || undefined,
                  extractionId: row.extractionId || undefined,
                  fallbackReason: row.fallbackReason || undefined,
                  fallbackConfirmed: row.fallbackConfirmed || undefined,
                }
              : {}),
          };
        }),
      });

      const saveResult = getPlatformSaveResult(validRows, response.data);
      if (saveResult) {
        applySaveResult(saveResult);
        enqueueSnackbar(saveResult.error, { variant: 'error' });
        if (saveResult.acceptedRowIds.length > 0) onUpdated?.();
        return false;
      }

      completeSuccessfulSave();
      onUpdated?.();
      return true;
    } catch (error) {
      console.error('Error shortlisting creators:', error);
      const body = normalizeSaveErrorBody(error);
      const saveResult = getPlatformSaveResult(validRows, body);
      if (saveResult) {
        applySaveResult(saveResult);
        enqueueSnackbar(saveResult.error, { variant: 'error' });
        if (saveResult.acceptedRowIds.length > 0) onUpdated?.();
        return false;
      }
      enqueueSnackbar(body?.message || 'Failed to shortlist creators.', {
        variant: 'error',
      });
      return false;
    }
  };

  const showProfileLinkHint =
    scrapeEnabled && creatorRows.some((row) => row.creator && !row.hasMediaKit);

  return (
    <>
      <Dialog
        open={open}
        onClose={handleCloseAll}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '20px',
            bgcolor: '#F4F4F4',
            boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.15)',
            width: { xs: '95%', sm: '90%', md: '917px' },
            maxWidth: { xs: '95%', sm: '90%', md: '917px' },
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            pb: 2,
          }}
        >
          <Box>
            <Typography
              component="span"
              sx={{
                display: 'block',
                fontFamily: 'Instrument Serif',
                fontSize: '36px !important',
                fontWeight: 400,
                lineHeight: '40px',
                color: '#231F20',
              }}
            >
              {allowGuests ? 'Add Creators' : 'Add Platform Creators'}
            </Typography>
            {allowGuests && (
              <Typography
                component="span"
                sx={{
                  display: 'block',
                  mt: '4px',
                  fontSize: '14px !important',
                  fontWeight: 400,
                  lineHeight: '18px',
                  color: '#636366',
                }}
              >
                Search for a creator on Cult Creative, or paste a profile link to add someone who
                isn&apos;t on it yet.
              </Typography>
            )}
            <AnimatePresence initial={false}>
              {showProfileLinkHint && (
                <Box
                  component={m.div}
                  key="profile-link-hint"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{
                    opacity: 1,
                    height: 'auto',
                    transition: {
                      height: { duration: 0.25, ease: 'easeOut' },
                      opacity: { duration: 0.2, delay: 0.05 },
                    },
                  }}
                  exit={{
                    opacity: 0,
                    height: 0,
                    transition: {
                      height: { duration: 0.2, ease: 'easeIn' },
                      opacity: { duration: 0.12 },
                    },
                  }}
                  sx={{ overflow: 'hidden' }}
                >
                  <Typography
                    component="span"
                    sx={{
                      display: 'block',
                      mt: '4px',
                      fontSize: '14px !important',
                      fontWeight: 400,
                      lineHeight: '18px',
                      color: '#231F20',
                    }}
                  >
                    Placing the Profile Link will auto-extract the remaining information. This can
                    be edited.
                  </Typography>
                </Box>
              )}
            </AnimatePresence>
          </Box>
          <Stack direction="row" alignItems="center" spacing={2} sx={{ flexShrink: 0 }}>
            {allowGuests && <CreditsRemainingBadge campaign={campaign} />}
            <IconButton onClick={handleCloseAll} size="small" sx={{ color: '#636366' }}>
              <Iconify icon="mdi:close" width={24} />
            </IconButton>
          </Stack>
        </DialogTitle>

        <Divider sx={{ borderColor: '#EBEBEB', mx: 3 }} />

        <DialogContent sx={{ pt: 3 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 3 }}>
              <CircularProgress thickness={6} size={28} />
            </Box>
          ) : (
            <>
              <AnimatePresence initial={false}>
                {creatorRows.map((row) => (
                  <Box
                    key={row.id}
                    component={m.div}
                    {...ROW_MOTION}
                    sx={{
                      borderBottom: '1px solid #e7e7e7',
                      pb: 2,
                      overflow: 'hidden',
                    }}
                  >
                    <ScrapeRevealGate
                      loading={Boolean(scrapeEnabled && SCRAPE_FETCHING.includes(row.status))}
                    >
                      {(reveal) => (
                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                          <CreatorSearchField
                            row={row}
                            scrapeEnabled={scrapeEnabled}
                            creators={getFilteredOptions(row.id)}
                            isInMasterList={isInMasterList}
                            allowGuests={allowGuests}
                            linkSearchOptions={(profile, input, options) =>
                              linkSearchOptions(profile, input, options, nonPlatform.isAddedBelow)
                            }
                            onSelect={(creator) => handleCreatorRowChange(row.id, creator)}
                            onAddGuest={(link) => convertToGuest(row.id, link)}
                          />

                          {scrapeEnabled && row.creator && (
                            <ProfileLinkField
                              row={row}
                              onSourceChange={handleSourceChange}
                              onManualLinkInput={handleManualLinkInput}
                            />
                          )}

                          {row.creator && (
                            <Box
                              sx={{
                                display: { xs: 'none', md: 'block' },
                                alignSelf: 'stretch',
                                borderRight: '1px solid #D3D3D3',
                              }}
                            />
                          )}

                          {row.creator && !scrapeEnabled && (
                            <Box
                              sx={{
                                flex: { xs: '1 1 100%', md: '1 1 192px' },
                                minWidth: { xs: '100%', md: 138 },
                              }}
                            >
                              <FieldLabel text="Platform" />
                              <TextField
                                select
                                fullWidth
                                value={row.selectedPlatform}
                                onChange={(e) => handlePlatformChange(row.id, e.target.value)}
                                disabled={!row.creator}
                                placeholder="Select"
                                SelectProps={{ inputProps: { 'aria-label': 'Platform' } }}
                                sx={FIELD_SX}
                              >
                                <MenuItem value="" disabled>
                                  Select
                                </MenuItem>
                                {PLATFORM_LIST.map((platform) => (
                                  <MenuItem key={platform.value} value={platform.value}>
                                    <Stack direction="row" spacing={1} alignItems="center">
                                      <Iconify
                                        icon={platform.icon}
                                        width={16}
                                        sx={{ color: platform.color }}
                                      />
                                      <span>{platform.label}</span>
                                    </Stack>
                                  </MenuItem>
                                ))}
                              </TextField>
                            </Box>
                          )}

                          {scrapeEnabled && row.creator && row.selectedPlatform && (
                            <Box
                              sx={{
                                flex: { xs: '1 1 100%', md: '1 1 192px' },
                                minWidth: { xs: '100%', md: 140 },
                              }}
                            >
                              <FieldLabel
                                text={metricLabel(row.selectedPlatform)}
                                provenance={
                                  row.hasMediaKit
                                    ? 'media kit'
                                    : fieldProvenanceOf(row, 'engagementRate')
                                }
                                hint={
                                  !row.hasMediaKit &&
                                  !isRecentViewsPlatform(row.selectedPlatform) &&
                                  row.status === ROW_STATUS.READY ? (
                                    <Tooltip
                                      title="How this rate was worked out"
                                      arrow
                                      describeChild
                                    >
                                      <IconButton
                                        aria-label="How this engagement rate was worked out"
                                        onClick={() => setBreakdownRowId(row.id)}
                                        size="small"
                                        sx={{
                                          p: 0,
                                          color: '#8E8E93',
                                          '&:hover': { color: '#1340FF', bgcolor: 'transparent' },
                                        }}
                                      >
                                        <Iconify icon="eva:info-outline" width={14} />
                                      </IconButton>
                                    </Tooltip>
                                  ) : null
                                }
                              />
                              {SCRAPE_FETCHING.includes(row.status) &&
                              !isRecentViewsPlatform(row.selectedPlatform) ? (
                                <CreatorFieldLoading
                                  label="Fetching engagement rate"
                                  showSpinner
                                  height={FIELD_HEIGHT}
                                  progress={{
                                    status: row.status,
                                    startedAt: row.extractionStartedAt,
                                    checkingMore: row.checkingMore,
                                  }}
                                />
                              ) : (
                                <ScrapeTextFieldReveal
                                  reveal={
                                    reveal &&
                                    row.fieldUpdateSource === FIELD_UPDATE_SOURCE.SCRAPE &&
                                    !isRecentViewsPlatform(row.selectedPlatform)
                                  }
                                  text={
                                    row.hasMediaKit
                                      ? (getPlatformEngagementRate(
                                          row.creator,
                                          row.selectedPlatform
                                        ) ?? '')
                                      : (row.engagementRate ?? '')
                                  }
                                  height={FIELD_HEIGHT}
                                  overlayPaddingRight={
                                    isRecentViewsPlatform(row.selectedPlatform) ? 12 : 36
                                  }
                                >
                                  <TextField
                                    value={
                                      row.hasMediaKit
                                        ? (getPlatformEngagementRate(
                                            row.creator,
                                            row.selectedPlatform
                                          ) ?? '')
                                        : formatPrimaryMetricInput(
                                            row.selectedPlatform,
                                            row.engagementRate
                                          )
                                    }
                                    onChange={(e) => {
                                      if (row.hasMediaKit) return;
                                      dispatch({
                                        type: ACTIONS.EDIT_FIELD,
                                        rowId: row.id,
                                        field: 'engagementRate',
                                        value: sanitizePrimaryMetricInput(
                                          row.selectedPlatform,
                                          e.target.value
                                        ),
                                      });
                                    }}
                                    placeholder={
                                      row.hasMediaKit ? '—' : metricLabel(row.selectedPlatform)
                                    }
                                    disabled={row.hasMediaKit}
                                    fullWidth
                                    size="small"
                                    {...metricFieldProps(row)}
                                    InputProps={{
                                      readOnly: row.hasMediaKit,
                                      endAdornment: isRecentViewsPlatform(
                                        row.selectedPlatform
                                      ) ? null : (
                                        <InputAdornment position="end">%</InputAdornment>
                                      ),
                                    }}
                                    inputProps={{
                                      inputMode: isRecentViewsPlatform(row.selectedPlatform)
                                        ? 'text'
                                        : 'decimal',
                                    }}
                                    sx={{
                                      ...FIELD_SX,
                                      '& .MuiFormHelperText-root': { ml: 0, mt: '4px' },
                                    }}
                                  />
                                </ScrapeTextFieldReveal>
                              )}
                            </Box>
                          )}

                          {row.creator && (!scrapeEnabled || row.selectedPlatform) && (
                            <Box
                              sx={{
                                flex: { xs: '1 1 100%', md: '1 1 192px' },
                                minWidth: { xs: '100%', md: 140 },
                              }}
                            >
                              <FieldLabel
                                text="Follower Count"
                                provenance={
                                  row.hasMediaKit
                                    ? 'media kit'
                                    : fieldProvenanceOf(row, 'followerCount')
                                }
                              />
                              {SCRAPE_FETCHING.includes(row.status) ? (
                                <CreatorFieldLoading
                                  label="Fetching follower count"
                                  showSpinner
                                  height={FIELD_HEIGHT}
                                  progress={{
                                    status: row.status,
                                    startedAt: row.extractionStartedAt,
                                    checkingMore: row.checkingMore,
                                  }}
                                />
                              ) : (
                                <ScrapeTextFieldReveal
                                  reveal={
                                    reveal && row.fieldUpdateSource === FIELD_UPDATE_SOURCE.SCRAPE
                                  }
                                  text={formatFollowerCountDisplay(row.followerCount)}
                                  height={FIELD_HEIGHT}
                                >
                                  <TextField
                                    value={formatFollowerCountDisplay(row.followerCount)}
                                    onChange={(e) => {
                                      if (row.hasMediaKit) return;
                                      const val = e.target.value.replace(/[^0-9]/g, '');
                                      handleFollowerCountChange(row.id, val);
                                    }}
                                    placeholder={row.hasMediaKit ? '—' : 'Enter follower count'}
                                    fullWidth
                                    disabled={row.hasMediaKit}
                                    InputProps={{ readOnly: row.hasMediaKit }}
                                    FormHelperTextProps={{ sx: { mx: 0, mt: 0.5 } }}
                                    inputProps={
                                      row.hasMediaKit
                                        ? undefined
                                        : {
                                            inputMode: 'numeric',
                                            pattern: '[0-9]*',
                                          }
                                    }
                                    sx={FIELD_SX}
                                  />
                                </ScrapeTextFieldReveal>
                              )}
                            </Box>
                          )}
                        </Stack>
                      )}
                    </ScrapeRevealGate>

                    <Box sx={{ mt: 2 }}>
                      <FieldLabel text="CS Comments (Optional)" />
                      <TextField
                        fullWidth
                        placeholder="Input comments about the creator that your clients might find helpful"
                        value={row.adminComments}
                        onChange={(e) => handleAdminCommentsChange(row.id, e.target.value)}
                        disabled={!row.creator}
                        sx={FIELD_SX}
                      />
                    </Box>
                  </Box>
                ))}
              </AnimatePresence>

              <NonPlatformRows
                nonPlatform={nonPlatform}
                conflictOf={conflictOf}
                disabled={submitting}
              />

              <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
                <Tooltip title="Remove row" arrow>
                  <span>
                    <IconButton
                      aria-label="Remove row"
                      onClick={handleRemoveCreatorRow}
                      disabled={totalRows <= 1 || submitting}
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: 1,
                        border: '1px solid #E7E7E7',
                        boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
                        bgcolor: '#fff',
                        '&:hover': { bgcolor: '#f5f5f5' },
                        '&:disabled': { opacity: 0.5 },
                      }}
                    >
                      <Iconify icon="eva:minus-fill" width={20} />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Add row" arrow>
                  <span>
                    <IconButton
                      aria-label="Add row"
                      onClick={handleAddCreatorRow}
                      disabled={totalRows >= MAX_ROWS || submitting}
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: 1,
                        border: '1px solid #E7E7E7',
                        boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
                        bgcolor: '#fff',
                        '&:hover': { bgcolor: '#f5f5f5' },
                        '&:disabled': { opacity: 0.5 },
                      }}
                    >
                      <Iconify icon="eva:plus-fill" width={20} sx={{ color: '#1340FF' }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </>
          )}
        </DialogContent>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="flex-end"
          spacing={1}
          sx={{
            px: 3,
            pt: 3,
            pb: 3,
            flexWrap: 'nowrap',
            '& > *': { flex: { xs: 1, sm: 'none' } },
          }}
        >
          <Button
            onClick={handleCloseAll}
            sx={{
              ...ACTION_BUTTON_SX,
              bgcolor: '#FFFFFF',
              borderColor: '#e7e7e7',
              borderBottomColor: '#e7e7e7',
              color: '#1340FF',
              '&:hover': {
                bgcolor: 'rgba(19, 64, 255, 0.08)',
                borderColor: '#1340FF',
                borderBottomColor: '#1340FF',
                color: '#1340FF',
              },
            }}
          >
            Cancel
          </Button>

          {showShortlistActionChoice && (
            <LoadingButton
              onClick={() => handleSubmit('approve')}
              disabled={submitDisabled}
              loading={submitting}
              loadingIndicator={<CircularProgress size={20} sx={{ color: '#1ABF66' }} />}
              sx={{
                ...ACTION_BUTTON_SX,
                bgcolor: '#FFFFFF',
                borderColor: '#e7e7e7',
                borderBottomColor: '#e7e7e7',
                color: '#1ABF66',
                '&:hover': {
                  bgcolor: 'rgba(26, 191, 102, 0.08)',
                  borderColor: '#1ABF66',
                  borderBottomColor: '#1ABF66',
                },
                '&:disabled:not(.MuiLoadingButton-loading)': {
                  bgcolor: '#e7e7e7',
                  color: '#999999',
                  borderColor: '#e7e7e7',
                  borderBottomColor: '#d1d1d1',
                },
              }}
            >
              Approve Directly
            </LoadingButton>
          )}

          <LoadingButton
            onClick={() => handleSubmit(showShortlistActionChoice ? 'send_to_client' : undefined)}
            disabled={submitDisabled}
            loading={submitting}
            loadingIndicator={<CircularProgress size={20} sx={{ color: '#fff' }} />}
            sx={{
              ...ACTION_BUTTON_SX,
              bgcolor: '#203ff5',
              borderColor: '#203ff5',
              borderBottomColor: '#1933cc',
              minWidth: 120,
              color: '#ffffff',
              '&:hover': { bgcolor: '#1933cc', opacity: 0.9 },
              '&.MuiLoadingButton-loading': {
                bgcolor: '#203ff5',
                borderColor: '#203ff5',
                borderBottomColor: '#1933cc',
              },
              '&:disabled:not(.MuiLoadingButton-loading)': {
                bgcolor: '#e7e7e7',
                color: '#999999',
                borderColor: '#e7e7e7',
                borderBottomColor: '#d1d1d1',
              },
            }}
          >
            {showShortlistActionChoice ? 'Send to Client' : 'Add Creators'}
          </LoadingButton>
        </Stack>
      </Dialog>

      <EngagementBreakdownDialog
        open={Boolean(breakdownRow)}
        onClose={() => setBreakdownRowId(null)}
        posts={breakdownRow?.selectedPosts}
        formulaVersion={breakdownRow?.formulaVersion}
        engagementRate={breakdownRow?.engagementRate}
        followerCount={Number(breakdownRow?.followerCount) || null}
        creatorName={breakdownRow?.creator?.name || breakdownRow?.name || undefined}
        profileLinks={[
          breakdownRow?.canonicalProfileUrl,
          breakdownRow?.profileLink,
          getStoredProfileLink(breakdownRow?.creator, 'instagram'),
          getStoredProfileLink(breakdownRow?.creator, 'tiktok'),
          getStoredProfileLink(breakdownRow?.creator, 'threads'),
        ]}
      />

      <NoClientConfirmDialog {...noClientDialogProps} />
    </>
  );
}

AddCreatorsDialog.propTypes = {
  scrapeEnabled: PropTypes.bool,
  allowGuests: PropTypes.bool,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  campaign: PropTypes.object,
  pitches: PropTypes.array,
  onUpdated: PropTypes.func,
};
