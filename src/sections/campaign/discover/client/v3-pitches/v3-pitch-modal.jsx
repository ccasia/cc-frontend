/* eslint-disable no-unsafe-optional-chaining */
import dayjs from 'dayjs';
/* eslint-disable no-nested-ternary */
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';
import React, { useMemo, useState, useEffect } from 'react';

import CircularProgress from '@mui/material/CircularProgress';
import {
  Box,
  Stack,
  Dialog,
  Avatar,
  Button,
  Tooltip,
  TextField,
  IconButton,
  ButtonBase,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { useBoolean } from 'src/hooks/use-boolean';
import { useResponsive } from 'src/hooks/use-responsive';
import { useGetAgreement } from 'src/hooks/agreement/use-get-agreement';
import useGetActiveCreditTiers from 'src/hooks/use-get-active-credit-tiers';

import { formatNumber } from 'src/utils/media-kit-utils';
import axiosInstance, { endpoints } from 'src/utils/axios';
import { campaignHasClient } from 'src/utils/campaign-flow';
import {
  PLATFORMS,
  metricLabel,
  platformMeta,
  manualEditLabel,
  isKnownPlatform,
  RECENT_VIEWS_HINT,
  formatPrimaryMetric,
  isRecentViewsPlatform,
} from 'src/utils/platform-metric';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import Markdown from 'src/components/markdown';

import { adminCanDecide } from './pitch-decision';
import RejectPitchDialog from './reject-pitch-dialog';
import WarningMessage from './guest-extraction/warning-message';
import useNoClientGuard from './no-client-guard/use-no-client-guard';
import GuestCreatorModal from './guest-creator-modal/GuestCreatorModal';
import CampaignAgreementEdit from '../../admin/campaign-agreement-edit';
import { canEditFailedMetrics } from './guest-extraction/manual-metrics';
import ManualMetricsDialog from './guest-extraction/manual-metrics-dialog';
import NoClientConfirmDialog from './no-client-guard/NoClientConfirmDialog';
import { failureReasonShort } from './guest-extraction/extraction-error-copy';
import {
  LINE,
  ONYX,
  MUTED,
  RAISED,
  TagChip,
  MetaItem,
  StatTile,
  VDivider,
  FieldGroup,
} from './v3-pitch-modal-parts';
import {
  resolveRowTier,
  seedPitchPlatform,
  availablePitchPlatforms,
  resolvePitchPlatformStats,
} from './resolve-pitch-platform-stats';

const DASH = '\u2014';
const MAX_LANGUAGES = 3;
const MAX_INTERESTS = 5;

/** Small tinted action: "+ Add numbers" in the warning, "Edit" beside a saved value. */
function MetricActionButton({ label, onClick, editLabel }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={label === 'Add' ? 'Add numbers by hand' : editLabel}
      sx={{
        gap: 0.25,
        height: 24,
        px: 1,
        borderRadius: '6px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '16px',
        color: '#1340FF',
        bgcolor: 'rgba(19, 64, 255, 0.08)',
        transition: 'background-color 120ms ease',
        '&:hover': { bgcolor: 'rgba(19, 64, 255, 0.16)' },
        '&.Mui-focusVisible': { outline: '2px solid #1340FF', outlineOffset: 1 },
      }}
    >
      <Iconify icon={label === 'Add' ? 'eva:plus-fill' : 'solar:pen-bold'} width={12} />
      {label === 'Add' ? 'Add numbers' : 'Edit'}
    </ButtonBase>
  );
}

MetricActionButton.propTypes = {
  label: PropTypes.oneOf(['Add', 'Edit']).isRequired,
  onClick: PropTypes.func.isRequired,
  editLabel: PropTypes.string,
};

const knownPlatformOr = (platform) => (isKnownPlatform(platform) ? platform : 'instagram');

const V3PitchModal = ({ open, onClose, pitch, campaign, onUpdate, isDisabled = false }) => {
  const { enqueueSnackbar } = useSnackbar();
  const { tiers: activeTiers } = useGetActiveCreditTiers();
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const { guard, dialogProps: noClientDialogProps } = useNoClientGuard(campaign);

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(false);
  const currentPitch = pitch;
  const [manualMetricsOpen, setManualMetricsOpen] = useState(false);
  const [comments, setComments] = useState('');
  const [creatorProfileFull, setCreatorProfileFull] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState('instagram'); // 'instagram' or 'tiktok'
  const [agreementDialogOpen, setAgreementDialogOpen] = useState(false);
  const [agreementAmount, setAgreementAmount] = useState('');

  const agreementDialog = useBoolean();

  const {
    data: agreements,
    isLoading: loadingAgreements,
    mutate: agreementsMutate,
  } = useGetAgreement(campaign?.id, pitch?.userId);

  const agreement = useMemo(
    () => !loadingAgreements && agreements?.find((item) => item?.round === 1),
    [loadingAgreements, agreements]
  );

  const resolvedAgreementTemplateId = useMemo(() => {
    if (campaign?.agreementTemplate?.id) return campaign.agreementTemplate.id;
    return (
      campaign?.campaignAdmin?.reduce(
        (found, item) => found || item?.admin?.user?.agreementTemplate?.[0]?.id || null,
        null
      ) || null
    );
  }, [campaign]);

  const displayStatus = pitch?.displayStatus || pitch?.status;
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isClient = user?.role === 'client';
  const mdDown = useResponsive('down', 'md');
  // Normalize admin comments text so UI displays whenever present
  const adminCommentsText = ((currentPitch?.adminComments ?? pitch?.adminComments ?? '') || '')
    .toString()
    .trim();

  useEffect(() => {
    setCreatorProfileFull(null);
    setComments(((pitch?.adminComments ?? '') || '').toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pitch?.id]);

  // Seed the platform toggle when the modal opens or shows a different pitch.
  // Prefer the scrape platform for this pitch, so its numbers are on screen.
  useEffect(() => {
    if (!open) return;
    setSelectedPlatform(seedPitchPlatform(currentPitch));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentPitch?.id]);

  // Fetch full creator profile to hydrate Languages/Age/Pronouns when modal opens
  useEffect(() => {
    let cancelled = false;
    const userId = currentPitch?.user?.id;
    if (open && userId) {
      setCreatorProfileFull(null);
      axiosInstance
        .get(endpoints.creators.getCreatorFullInfo(userId))
        .then((res) => {
          if (cancelled) return;
          // API may return { user } or the user directly
          const payload = res?.data?.user || res?.data || null;
          if (payload) setCreatorProfileFull(payload);
        })
        .catch(() => {
          // non-blocking; keep UI as-is on error
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open, currentPitch?.user?.id]);

  // Derive creator profile data from multiple possible sources
  const creatorProfile = creatorProfileFull?.creator || currentPitch?.user?.creator || {};
  const accountUser = creatorProfileFull || currentPitch?.user || {};
  const derivedLanguages = (
    Array.isArray(creatorProfile.languages) && creatorProfile.languages.length
      ? creatorProfile.languages
      : Array.isArray(accountUser.languages)
        ? accountUser.languages
        : []
  ).filter(Boolean);
  const derivedBirthDate = creatorProfile.birthDate || accountUser.birthDate || null;
  const derivedPronouns =
    creatorProfile.pronounce || accountUser.pronounce || accountUser.pronouns || null;

  // Interests arrive on the pitch payload; the secondary creator fetch overrides
  // them once it lands. Names repeat across sources, so de-duplicate.
  const derivedInterests = useMemo(() => {
    const raw = creatorProfileFull?.creator?.interests?.length
      ? creatorProfileFull.creator.interests
      : (currentPitch?.user?.creator?.interests ?? []);
    const seen = new Set();
    return raw
      .map((item) => (typeof item === 'string' ? item : item?.name))
      .filter((name) => {
        if (!name || !name.trim()) return false;
        const key = name.trim().toUpperCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((name) => name.trim());
  }, [creatorProfileFull, currentPitch]);

  const visibleLanguages = derivedLanguages.slice(0, MAX_LANGUAGES);
  const hiddenLanguages = Math.max(0, derivedLanguages.length - MAX_LANGUAGES);
  const visibleInterests = derivedInterests.slice(0, MAX_INTERESTS);
  const hiddenInterests = Math.max(0, derivedInterests.length - MAX_INTERESTS);

  const visibleEmail = (() => {
    const email = currentPitch?.user?.email;
    const isGuestEmail = email?.includes('@tempmail.com') || email?.startsWith('guest_');
    return email && !isGuestEmail ? email : null;
  })();

  // The three numbers follow the platform toggle in the header.
  const availablePlatforms = useMemo(() => availablePitchPlatforms(currentPitch), [currentPitch]);

  const {
    followers: followerCount,
    engagementRate,
    averageLikes,
  } = resolvePitchPlatformStats({
    pitch: currentPitch,
    creatorProfileFull,
    platform: knownPlatformOr(selectedPlatform),
  });

  // A platform creator whose fetch failed after being added. The admin types the numbers.
  const canEnterMetrics = isAdmin && !isDisabled && canEditFailedMetrics(currentPitch);

  // The failed fetch belongs to the pitch platform, not to the header toggle.
  // Read that platform's numbers, so the warning does not come and go when the
  // admin switches to the other platform.
  const pitchPlatform = knownPlatformOr(currentPitch?.selectedPlatform);
  const pitchPlatformStats = resolvePitchPlatformStats({
    pitch: currentPitch,
    creatorProfileFull,
    platform: pitchPlatform,
  });
  const showingPitchPlatform = knownPlatformOr(selectedPlatform) === pitchPlatform;
  const shownPlatform = knownPlatformOr(selectedPlatform);
  const pitchMetricName = metricLabel(pitchPlatform, { short: true });

  const followersText = followerCount == null ? DASH : formatNumber(followerCount);
  let engagementText = DASH;
  if (engagementRate != null) {
    engagementText = isRecentViewsPlatform(shownPlatform)
      ? (formatPrimaryMetric(shownPlatform, engagementRate, { compact: true }) ?? DASH)
      : `${Number(engagementRate).toFixed(2)}%`;
  }
  const averageLikesText = averageLikes == null ? DASH : formatNumber(averageLikes);

  const ageText = derivedBirthDate ? String(dayjs().diff(dayjs(derivedBirthDate), 'year')) : DASH;
  const pronounsText = derivedPronouns || DASH;
  // Same tier as the row: saved on approval, else live on the shortlisted platform (not the header
  // toggle). Its platform icon says which follower count set it.
  const rowTier = resolveRowTier(currentPitch, campaign, activeTiers);
  const tierPlatform = rowTier ? platformMeta(rowTier.platform) : null;
  const tierValue = rowTier ? (
    <Tooltip title={`Tier from ${tierPlatform.label} followers`} arrow placement="top">
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
        <Iconify
          icon={tierPlatform.icon}
          width={14}
          sx={{ color: tierPlatform.color, flexShrink: 0 }}
        />
        {rowTier.name}
      </Box>
    </Tooltip>
  ) : (
    DASH
  );

  const matchPercentage = Math.min(currentPitch?.matchingPercentage || 100, 100);

  const isMaybe =
    (currentPitch?.status || '').toUpperCase() === 'MAYBE' ||
    (currentPitch?.displayStatus || '').toUpperCase() === 'MAYBE';
  const clientReason =
    currentPitch?.customRejectionText || currentPitch?.rejectionReason || (isMaybe ? DASH : null);

  // Check if creator is a guest
  const isGuestCreator = React.useMemo(() => {
    const email = currentPitch?.user?.email;
    const isGuestByEmail = email?.includes('@tempmail.com') || email?.startsWith('guest_');
    const isGuestByFlag = currentPitch?.user?.creator?.isGuest === true;
    return isGuestByEmail || isGuestByFlag;
  }, [currentPitch]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING_REVIEW':
        return '#FFC702';
      case 'SENT_TO_CLIENT':
        return '#8A5AFE';
      case 'SENT_TO_CLIENT_WITH_COMMENTS':
        return '#8A5AFE';
      case 'APPROVED':
        return '#1ABF66';
      case 'REJECTED':
        return '#D4321C';
      case 'AGREEMENT_PENDING':
        return '#203FF5';
      case 'AGREEMENT_SUBMITTED':
        return '#1ABF66';
      default:
        return '#8E8E93';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'PENDING_REVIEW':
        return 'Pending Review';
      case 'SENT_TO_CLIENT':
        return 'Sent to Client';
      case 'SENT_TO_CLIENT_WITH_COMMENTS':
        return 'Sent to Client';
      case 'APPROVED':
        return 'Approved';
      case 'REJECTED':
        return 'Rejected';
      case 'AGREEMENT_PENDING':
        return 'Agreement Pending';
      case 'AGREEMENT_SUBMITTED':
        return 'Agreement Submitted';
      default:
        return status;
    }
  };

  const handleAction = async (action, endpoint, data = {}) => {
    setLoading(true);
    try {
      const response = await axiosInstance.patch(`/api/pitch/v3/${pitch.id}/${endpoint}`, data);
      enqueueSnackbar(response.data.message || 'Action completed successfully', {
        variant: 'success',
      });

      // Check if the response contains updated pitch data
      if (response.data.pitch) {
        onUpdate({ ...pitch, ...response.data.pitch });
      } else {
        // If no pitch data returned, create a mock update with the expected status change
        const mockStatusByAction = {
          reject: 'REJECTED',
          approve: 'APPROVED',
          send_to_client: 'SENT_TO_CLIENT',
        };
        const mockUpdatedPitch = {
          ...pitch,
          status: mockStatusByAction[action] || pitch.status,
          selectedPlatform: data.selectedPlatform ?? pitch.selectedPlatform,
        };
        onUpdate(mockUpdatedPitch);
      }

      onClose();
    } catch (error) {
      console.error('Error performing action:', error);
      enqueueSnackbar(error.response?.data?.message || 'Error performing action', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
      setRejectDialogOpen(false);
      setRejectionReason('');
    }
  };

  const handleApprove = () => {
    if (isAdmin && adminCanDecide(displayStatus, user)) {
      // Explicit action: admin approval is final (forwarding is the Send to Client button).
      // With no client attached, confirm first when the client-campaign toggle looks forgotten
      guard(() =>
        handleAction('approve', 'approve', {
          adminComments: comments,
          action: 'approve',
          selectedPlatform: shownPlatform,
        })
      );
    } else if (isClient && displayStatus === 'PENDING_REVIEW') {
      handleAction('approve', 'approve/client', { adminComments: comments });
    }
  };

  const handleSendToClient = () => {
    if (isAdmin && displayStatus === 'PENDING_REVIEW') {
      handleAction('send_to_client', 'approve', {
        adminComments: comments,
        action: 'send_to_client',
        selectedPlatform: shownPlatform,
      });
    }
  };

  const handleReject = () => {
    if (isAdmin && adminCanDecide(displayStatus, user)) {
      const actionData = {
        rejectionReason,
        previousStatus: displayStatus === 'MAYBE' ? 'MAYBE' : 'PENDING_REVIEW',
      };
      handleAction('reject', 'reject', actionData);
    } else if (isClient && displayStatus === 'PENDING_REVIEW') {
      handleAction('reject', 'reject/client', { rejectionReason });
    }
  };

  const handleSetAgreement = () => {
    if (!pitch?.id || String(pitch.id).startsWith('shortlisted-')) {
      enqueueSnackbar('Cannot set agreement for this row — open a pitch record from the list.', {
        variant: 'warning',
      });
      return;
    }
    setAgreementAmount('');
    setAgreementDialogOpen(true);
  };

  const handleConfirmSetAgreement = async () => {
    if (!pitch?.id || String(pitch.id).startsWith('shortlisted-')) return;

    let amountNum = null;
    if (agreementAmount.trim()) {
      amountNum = parseInt(agreementAmount, 10);
      if (Number.isNaN(amountNum) || amountNum < 0) {
        enqueueSnackbar('Enter a valid payment amount or leave the field empty.', {
          variant: 'error',
        });
        return;
      }
    }

    setLoading(true);
    try {
      const res = await axiosInstance.patch(
        endpoints.campaign.pitch.v3.setAgreement(pitch.id),
        amountNum != null ? { amount: amountNum } : {}
      );
      enqueueSnackbar(res?.data?.message || 'Agreement sent to creator', { variant: 'success' });
      setAgreementDialogOpen(false);
      onUpdate({
        ...pitch,
        status: 'AGREEMENT_PENDING',
        displayStatus: 'AGREEMENT_PENDING',
        ...(amountNum != null ? { amount: amountNum } : {}),
      });
      onClose();
    } catch (error) {
      enqueueSnackbar(
        error?.response?.data?.message || error?.message || 'Failed to set agreement',
        { variant: 'error' }
      );
    } finally {
      setLoading(false);
    }
  };

  const getAvailableActions = () => {
    const actions = [];

    if (isAdmin) {
      if (adminCanDecide(displayStatus, user)) {
        actions.push(
          {
            label: 'Approve',
            action: 'approve',
            icon: 'eva:checkmark-circle-2-fill',
            color: 'success',
          },
          { label: 'Reject', action: 'reject', icon: 'eva:close-circle-fill', color: 'error' }
        );
        // MAYBE approvals are always final on the backend, so only offer forwarding
        // for PENDING_REVIEW pitches on campaigns that actually have a client
        if (displayStatus === 'PENDING_REVIEW' && campaignHasClient(campaign)) {
          actions.push({
            label: 'Send to Client',
            action: 'send_to_client',
            icon: 'eva:paper-plane-fill',
            color: 'primary',
          });
        }
      } else if (displayStatus === 'APPROVED' || displayStatus === 'approved') {
        actions.push({
          label: 'Set Agreement',
          action: 'agreement',
          icon: 'eva:file-text-fill',
          color: 'primary',
        });
      }
    } else if (isClient) {
      if (displayStatus === 'PENDING_REVIEW') {
        actions.push(
          {
            label: 'Approve',
            action: 'approve',
            icon: 'eva:checkmark-circle-2-fill',
            color: 'success',
          },
          { label: 'Reject', action: 'reject', icon: 'eva:close-circle-fill', color: 'error' }
        );
      } else if (displayStatus === 'APPROVED' || displayStatus === 'approved') {
        actions.push({
          label: 'Set Agreement',
          action: 'agreement',
          icon: 'eva:file-text-fill',
          color: 'primary',
        });
      }
    }

    return actions;
  };

  const availableActions = getAvailableActions();

  if (!pitch) return null;

  // Guest creator modal
  if (isGuestCreator) {
    return (
      <GuestCreatorModal
        open={open}
        onClose={onClose}
        pitch={currentPitch}
        isAdmin={isAdmin}
        campaign={campaign}
        onSwapped={onUpdate}
        isDisabled={isDisabled}
      />
    );
  }

  // Regular creator modal
  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth={false}
        PaperProps={{
          sx: {
            // Full screen on phones; a centred card from `sm` up.
            width: { xs: '100%', sm: '100%' },
            maxWidth: { xs: '100%', sm: 842 },
            height: { xs: '100%', sm: 'auto' },
            m: { xs: 0, sm: 2 },
            maxHeight: { xs: '100%', sm: '90vh' },
            borderRadius: { xs: 0, sm: '16px' },
            border: { xs: 'none', sm: `1px solid ${LINE}` },
            bgcolor: '#FFFFFF',
            boxShadow: (theme) => theme.customShadows.dialog,
            overflow: 'hidden',
          },
        }}
      >
        <DialogContent
          sx={{
            p: { xs: 2, md: 3 },
            '&:first-of-type': { pt: { xs: 2, md: 3 } },
            '&::-webkit-scrollbar': { width: 8 },
            '&::-webkit-scrollbar-thumb': {
              borderRadius: 4,
              bgcolor: 'rgba(0,0,0,0.2)',
            },
          }}
        >
          <Stack spacing={3}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'flex-end' }}
              spacing={2}
            >
              {/* Creator */}
              <Stack direction="row" alignItems="center" spacing="17px" sx={{ minWidth: 0 }}>
                <Avatar
                  src={currentPitch?.user?.photoURL}
                  alt={currentPitch?.user?.name}
                  sx={{
                    width: { xs: 56, md: 63 },
                    height: { xs: 56, md: 63 },
                    flexShrink: 0,
                    border: `1px solid ${LINE}`,
                  }}
                />
                <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 18,
                      fontWeight: 700,
                      lineHeight: '22px',
                      color: ONYX,
                      cursor: 'pointer',
                      '&:hover': { color: '#1340FF' },
                    }}
                    onClick={() => {
                      const creatorId = currentPitch?.userId || currentPitch?.user?.id;
                      if (!creatorId) return;
                      navigate(paths.dashboard.creator.profile(creatorId));
                    }}
                  >
                    {currentPitch?.user?.name}
                  </Typography>
                  {visibleEmail && (
                    <Typography
                      sx={{ fontSize: 14, fontWeight: 400, lineHeight: '18px', color: MUTED }}
                      noWrap
                    >
                      {visibleEmail}
                    </Typography>
                  )}
                </Stack>
              </Stack>

              {/* Close, then the platform toggle. On phones they share one row,
                  close on the right, so the toggle never drops under it. */}
              <Stack
                direction={{ xs: 'row-reverse', md: 'column' }}
                alignItems={{ xs: 'center', md: 'flex-end' }}
                spacing={{ xs: 1, md: '15px' }}
                sx={{ flexShrink: 0 }}
              >
                <IconButton
                  aria-label="Close"
                  onClick={onClose}
                  sx={{
                    p: { xs: 1, md: 0 },
                    mr: { xs: -1, md: 0 },
                    color: '#636366',
                    '&:hover': { bgcolor: 'transparent' },
                  }}
                >
                  <Iconify icon="eva:close-fill" width={24} height={24} />
                </IconButton>

                {availablePlatforms.length > 0 && (
                  <Stack direction="row" spacing={1}>
                    {availablePlatforms.map((platform) => (
                      <IconButton
                        key={platform}
                        onClick={() => setSelectedPlatform(platform)}
                        sx={{
                          width: { xs: 40, md: 44 },
                          height: { xs: 40, md: 44 },
                          borderRadius: '8px',
                          bgcolor: '#FFFFFF',
                          border: '1px solid #E8E8E8',
                          boxShadow: 'inset 0px -3px 0px #E7E7E7',
                          '&:hover': { bgcolor: '#FAFAFA' },
                        }}
                      >
                        <Iconify
                          icon={
                            platform === 'instagram' ? 'mdi:instagram' : PLATFORMS[platform].icon
                          }
                          width={24}
                          sx={{ color: selectedPlatform === platform ? ONYX : '#C9C9C9' }}
                        />
                      </IconButton>
                    ))}
                  </Stack>
                )}
              </Stack>
            </Stack>

            <Stack spacing="15px">
              {/* Languages and interests on the left, numbers on the right */}
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', md: 'flex-start' }}
                spacing={3}
              >
                <Stack spacing={1.5} sx={{ minWidth: 0 }}>
                  {visibleLanguages.length > 0 && (
                    <FieldGroup label="Languages">
                      {visibleLanguages.map((language) => (
                        <TagChip key={language} label={language} />
                      ))}
                      {hiddenLanguages > 0 && <TagChip label={`+${hiddenLanguages}`} />}
                    </FieldGroup>
                  )}

                  {visibleInterests.length > 0 && (
                    <FieldGroup label="Interests">
                      {visibleInterests.map((interest) => (
                        <TagChip key={interest} label={interest} />
                      ))}
                      {hiddenInterests > 0 && <TagChip label={`+${hiddenInterests}`} />}
                    </FieldGroup>
                  )}
                </Stack>

                <Stack
                  alignItems={{ xs: 'stretch', md: 'flex-end' }}
                  spacing={2}
                  sx={{ flexShrink: 0, width: { xs: 1, md: 377 } }}
                >
                  <Stack direction="row" alignItems="center" sx={{ height: 40 }}>
                    <MetaItem compact={mdDown} label="Age" value={ageText} />
                    <VDivider height={40} compact={mdDown} />
                    <MetaItem compact={mdDown} label="Pronouns" value={pronounsText} />
                    <VDivider height={40} compact={mdDown} />
                    <MetaItem compact={mdDown} label="Tier" value={tierValue} />
                  </Stack>

                  <Stack direction="row" alignItems="center" sx={{ width: 1, height: 64 }}>
                    <StatTile
                      compact={mdDown}
                      stat="followers"
                      value={followersText}
                      caption="Followers"
                    />
                    <VDivider height={64} compact={mdDown} />
                    <StatTile
                      compact={mdDown}
                      stat="engagement"
                      value={
                        canEnterMetrics && showingPitchPlatform && engagementRate != null ? (
                          <Box
                            component="span"
                            sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}
                          >
                            {engagementText}
                            <MetricActionButton
                              label="Edit"
                              editLabel={manualEditLabel(pitchPlatform, {
                                fetchFailed: Boolean(currentPitch.metricsFailureCode),
                              })}
                              onClick={() => setManualMetricsOpen(true)}
                            />
                          </Box>
                        ) : (
                          engagementText
                        )
                      }
                      caption={metricLabel(shownPlatform)}
                    />
                    {/* Threads has no likes data, so the tile would always read as a dash. */}
                    {!isRecentViewsPlatform(shownPlatform) && (
                      <>
                        <VDivider height={64} compact={mdDown} />
                        <StatTile
                          compact={mdDown}
                          stat="likes"
                          value={averageLikesText}
                          caption="Average Likes"
                        />
                      </>
                    )}
                  </Stack>

                  {canEnterMetrics && pitchPlatformStats.engagementRate == null && (
                    <WarningMessage
                      title={`${pitchMetricName} unavailable`}
                      description={
                        isRecentViewsPlatform(pitchPlatform) && !currentPitch.metricsFailureCode
                          ? `${RECENT_VIEWS_HINT}.`
                          : failureReasonShort(
                              currentPitch.metricsFailureCode,
                              currentPitch.selectedPlatform
                            )
                      }
                      action={{
                        label: 'Enter numbers manually',
                        onClick: () => setManualMetricsOpen(true),
                      }}
                    />
                  )}
                </Stack>
              </Stack>

              {/* Pitch type, match, submitted on, status */}
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={2}
                sx={{
                  py: 2,
                  borderTop: '1px solid #E7E7E7',
                  borderBottom: '1px solid #E7E7E7',
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
                  <Box
                    component="img"
                    src={
                      currentPitch?.type === 'video'
                        ? '/assets/icons/components/ic_videopitch.svg'
                        : '/assets/icons/components/ic_letterpitch.svg'
                    }
                    alt=""
                    sx={{ width: 48, height: 48, flexShrink: 0 }}
                  />

                  <Stack spacing={0.75} alignItems="flex-start" sx={{ minWidth: 0 }}>
                    <Typography
                      sx={{ fontSize: 16, fontWeight: 600, lineHeight: '20px', color: '#000000' }}
                    >
                      {currentPitch?.type === 'video' ? 'Video Pitch' : 'Letter Pitch'}
                    </Typography>

                    <Box
                      sx={{
                        ...RAISED,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        px: 1,
                        pt: 0.5,
                        pb: 0.75,
                      }}
                    >
                      <Box
                        sx={{ position: 'relative', display: 'inline-flex', width: 14, height: 14 }}
                      >
                        <CircularProgress
                          variant="determinate"
                          value={100}
                          size={14}
                          thickness={7}
                          sx={{ color: LINE }}
                        />
                        <CircularProgress
                          variant="determinate"
                          value={matchPercentage}
                          size={14}
                          thickness={7}
                          sx={{
                            color: '#1ABF66',
                            position: 'absolute',
                            left: 0,
                            strokeLinecap: 'round',
                          }}
                        />
                      </Box>
                      <Typography
                        sx={{
                          fontSize: 13,
                          fontWeight: 700,
                          lineHeight: '16px',
                          color: '#48484A',
                          whiteSpace: { xs: 'normal', sm: 'nowrap' },
                        }}
                      >
                        {`${matchPercentage}% MATCH WITH CAMPAIGN`}
                      </Typography>
                    </Box>
                  </Stack>
                </Stack>

                <Stack
                  direction="row"
                  spacing={2.5}
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  sx={{ flexShrink: 0, pl: { xs: '60px', sm: 0 } }}
                >
                  <Stack spacing={0.5} alignItems={{ xs: 'flex-start', sm: 'flex-end' }}>
                    <Typography sx={{ fontSize: 12, lineHeight: '16px', color: MUTED }}>
                      Submitted On
                    </Typography>
                    <Typography
                      sx={{ fontSize: 14, fontWeight: 700, lineHeight: '18px', color: ONYX }}
                    >
                      {new Date(currentPitch?.createdAt).toLocaleDateString('en-US', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Typography>
                  </Stack>

                  <Stack
                    spacing={0.5}
                    alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
                    sx={{ maxWidth: 220 }}
                  >
                    <Typography sx={{ fontSize: 12, lineHeight: '16px', color: MUTED }}>
                      Status
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 14,
                        fontWeight: 600,
                        lineHeight: '18px',
                        color: getStatusColor(displayStatus),
                      }}
                    >
                      {getStatusLabel(displayStatus)}
                    </Typography>

                    {clientReason && (
                      <Stack spacing={0.25} alignItems="flex-end" sx={{ pt: 1 }}>
                        <Typography
                          sx={{
                            fontSize: 12,
                            fontWeight: 700,
                            lineHeight: '16px',
                            letterSpacing: 0.5,
                            color: '#FFC702',
                          }}
                        >
                          CLIENT REASON
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 12,
                            fontWeight: 400,
                            lineHeight: '16px',
                            color: '#000000',
                            textAlign: 'right',
                            wordBreak: 'break-word',
                          }}
                        >
                          {clientReason}
                        </Typography>
                      </Stack>
                    )}
                  </Stack>
                </Stack>
              </Stack>
            </Stack>

            {/* Pitch Content Section */}
            <Stack spacing="15px">
              <Box
                sx={{
                  p: '20px',
                  borderRadius: '16px',
                  bgcolor: '#FFFFFF',
                  border: '1px solid #1340FF',
                  fontSize: 14,
                  lineHeight: '18px',
                  color: ONYX,
                  '& p': {
                    margin: 0,
                    '& + p': { mt: 1 },
                  },
                }}
              >
                <Markdown children={currentPitch?.content || 'No content available'} />
              </Box>

              <Stack spacing={0.75}>
                <Typography
                  sx={{ fontSize: 12, fontWeight: 500, lineHeight: '16px', color: '#636366' }}
                >
                  CS Comments
                </Typography>
                {user?.role !== 'client' && displayStatus === 'PENDING_REVIEW' ? (
                  <TextField
                    multiline
                    minRows={1}
                    fullWidth
                    value={comments}
                    placeholder="Input comments about the creator that your clients might find helpful"
                    onChange={(e) => setComments(e.target.value)}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        p: '10px 12px',
                        borderRadius: '8px',
                        fontSize: 14,
                        lineHeight: '18px',
                        color: ONYX,
                        '& fieldset': { borderColor: LINE },
                        '&:hover fieldset': { borderColor: '#D0D0D0' },
                      },
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      p: '10px 12px',
                      minHeight: 44,
                      borderRadius: '8px',
                      bgcolor: '#FFFFFF',
                      border: `1px solid ${LINE}`,
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 14,
                        lineHeight: '18px',
                        color: adminCommentsText ? ONYX : MUTED,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {adminCommentsText || '—'}
                    </Typography>
                  </Box>
                )}
              </Stack>
            </Stack>
          </Stack>
        </DialogContent>

        {availableActions.length > 0 && (
          <DialogActions
            sx={{ px: { xs: 2, md: 3 }, pb: { xs: 2, md: 3 }, pt: 0, flexWrap: 'wrap', gap: 1 }}
          >
            {availableActions.find((action) => action.action === 'reject') && (
              <Button
                variant="contained"
                onClick={() => setRejectDialogOpen(true)}
                disabled={loading || isDisabled}
                sx={{
                  textTransform: 'none',
                  minHeight: 42,
                  minWidth: 100,
                  bgcolor: '#ffffff',
                  color: '#D4321C',
                  border: '1.5px solid',
                  borderColor: '#e7e7e7',
                  borderBottom: '3px solid',
                  borderBottomColor: '#e7e7e7',
                  borderRadius: 1.15,
                  fontWeight: 600,
                  fontSize: '16px',
                  '&:hover': {
                    bgcolor: '#f5f5f5',
                    border: '1.5px solid',
                    borderColor: '#D4321C',
                    borderBottom: '3px solid',
                    borderBottomColor: '#D4321C',
                  },
                  '&.Mui-disabled': {
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
              >
                Reject
              </Button>
            )}
            {availableActions.find((action) => action.action === 'approve') && (
              <Button
                variant="contained"
                onClick={handleApprove}
                disabled={loading || isDisabled}
                sx={{
                  textTransform: 'none',
                  minHeight: 42,
                  minWidth: 100,
                  bgcolor: '#FFFFFF',
                  color: '#1ABF66',
                  border: '1.5px solid',
                  borderColor: '#E7E7E7',
                  borderBottom: '3px solid',
                  borderBottomColor: '#E7E7E7',
                  borderRadius: 1.15,
                  fontWeight: 600,
                  fontSize: '16px',
                  '&:hover': {
                    bgcolor: '#f5f5f5',
                    border: '1.5px solid',
                    borderColor: '#1ABF66',
                    borderBottom: '3px solid',
                    borderBottomColor: '#1ABF66',
                  },
                  '&.Mui-disabled': {
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
              >
                {loading ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  availableActions.find((action) => action.action === 'approve')?.label || 'Approve'
                )}
              </Button>
            )}
            {availableActions.find((action) => action.action === 'send_to_client') && (
              <Button
                variant="contained"
                onClick={handleSendToClient}
                disabled={loading || isDisabled}
                sx={{
                  textTransform: 'none',
                  minHeight: 42,
                  minWidth: 100,
                  bgcolor: '#FFFFFF',
                  color: '#1340FF',
                  border: '1.5px solid',
                  borderColor: '#E7E7E7',
                  borderBottom: '3px solid',
                  borderBottomColor: '#E7E7E7',
                  borderRadius: 1.15,
                  fontWeight: 600,
                  fontSize: '16px',
                  '&:hover': {
                    bgcolor: '#f5f5f5',
                    border: '1.5px solid',
                    borderColor: '#1340FF',
                    borderBottom: '3px solid',
                    borderBottomColor: '#1340FF',
                  },
                  '&.Mui-disabled': {
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
              >
                {loading ? <CircularProgress size={20} color="inherit" /> : 'Send to Client'}
              </Button>
            )}
            {availableActions.find((action) => action.action === 'agreement') && (
              <Button
                onClick={agreementDialog.onTrue}
                disabled={loading || isDisabled}
                size="small"
                variant="contained"
                startIcon={
                  <Iconify
                    icon="bx:send"
                    sx={{
                      color: '#fff',
                    }}
                  />
                }
                sx={{
                  px: 2,
                  py: 2,
                  bgcolor: '#1340FF',
                  color: '#ffffff',
                  border: '1.5px solid #1340FF',
                  borderBottom: '3px solid',
                  borderBottomColor: '#00000073',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  '&:hover': {
                    bgcolor: '#0a2dd9',
                  },
                  '&.Mui-disabled': {
                    bgcolor: 'rgba(19, 64, 255, 0.5)',
                    border: '1px solid rgba(19, 64, 255, 0.5)',
                    color: '#ffffff',
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
              >
                {agreement?.isSent ? 'Edit' : 'Send'} Agreement
              </Button>
            )}
          </DialogActions>
        )}
      </Dialog>

      <RejectPitchDialog
        open={rejectDialogOpen}
        onClose={() => setRejectDialogOpen(false)}
        reason={rejectionReason}
        onReasonChange={setRejectionReason}
        onConfirm={handleReject}
        loading={loading}
      />

      <Dialog
        open={agreementDialogOpen}
        onClose={() => !loading && setAgreementDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Send agreement to creator</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              This prepares the agreement for the creator to review and submit. Payment amount is
              optional.
            </Typography>
            <TextField
              label="Payment amount (optional)"
              type="number"
              fullWidth
              value={agreementAmount}
              onChange={(e) => setAgreementAmount(e.target.value)}
              inputProps={{ min: 0 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAgreementDialogOpen(false)} disabled={loading}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleConfirmSetAgreement} disabled={loading}>
            {loading ? <CircularProgress size={22} /> : 'Send to creator'}
          </Button>
        </DialogActions>
      </Dialog>

      <CampaignAgreementEdit
        campaign={campaign}
        agreement={agreement}
        campaignMutate={() => {}}
        dialog={agreementDialog}
        agreementsMutate={agreementsMutate}
      />

      <ManualMetricsDialog
        open={manualMetricsOpen}
        initialValues={{
          followerCount: pitchPlatformStats.followers,
          engagementRate: pitchPlatformStats.engagementRate,
        }}
        onClose={() => setManualMetricsOpen(false)}
        pitch={currentPitch}
        // Same as the other actions here: the list refreshes and the modal closes.
        onSaved={(saved) => onUpdate?.({ ...currentPitch, ...saved })}
      />

      <NoClientConfirmDialog {...noClientDialogProps} />
    </>
  );
};

export default V3PitchModal;

V3PitchModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  pitch: PropTypes.object,
  campaign: PropTypes.object,
  onUpdate: PropTypes.func,
  isDisabled: PropTypes.bool,
};
