/* eslint-disable no-nested-ternary */
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { FixedSizeList } from 'react-window';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { m, MotionConfig, AnimatePresence } from 'framer-motion';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Menu,
  Stack,
  Table,
  Dialog,
  Button,
  Avatar,
  Divider,
  Tooltip,
  MenuItem,
  TableBody,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  Autocomplete,
  DialogActions,
  DialogContent,
  TableContainer,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { useBoolean } from 'src/hooks/use-boolean';
import { useResponsive } from 'src/hooks/use-responsive';
import useGetActiveCreditTiers from 'src/hooks/use-get-active-credit-tiers';

import axiosInstance from 'src/utils/axios';
import { campaignHasClient } from 'src/utils/campaign-flow';
import {
  metricLabel,
  metricError,
  PLATFORM_LIST,
  isKnownPlatform,
  RECENT_VIEWS_HINT,
  storedProfileLink,
  hasSafePrimaryMetric,
  isRecentViewsPlatform,
  normalizePrimaryMetric,
  formatPrimaryMetricInput,
  sanitizePrimaryMetricInput,
} from 'src/utils/platform-metric';

import { useAuthContext } from 'src/auth/hooks';
import { useGetAllCreators } from 'src/api/creator';
import { OUTREACH_STATUS_OPTIONS } from 'src/contants/outreach';
import useSocketContext from 'src/socket/hooks/useSocketContext';

import Iconify from 'src/components/iconify';
import EmptyContent from 'src/components/empty-content/empty-content';

import { menuPaperSx } from 'src/sections/campaign/create/components/chip-select';
import { selectMenuProps } from 'src/sections/campaign/manage/details/components/select-menu-props';

import PitchRow from './v3-pitch-row';
import V3PitchModal from './v3-pitch-modal';
import usePitchSocket from './use-pitch-socket';
import PlatformFilter from './components/platform-filter';
import useCreatorNotes from './creator-notes/use-creator-notes';
import useNoClientGuard from './no-client-guard/use-no-client-guard';
import CreatorNotesDrawer from './creator-notes/creator-notes-drawer';
import useGuestExtraction from './guest-extraction/use-guest-extraction';
import CreatorFieldLoading from './guest-extraction/creator-field-loading';
import NoClientConfirmDialog from './no-client-guard/NoClientConfirmDialog';
import { getFilterPillSx, FilterPillEndIcons } from './components/filter-pill';
import { extractionErrorCopy } from './guest-extraction/extraction-error-copy';
import { validateProfileLink } from './guest-extraction/profile-link-validation';
import { resolveRowTier, resolveRowMetrics } from './resolve-pitch-platform-stats';
import useGuestMetricsDecision from './guest-extraction/use-guest-metrics-decision';
import ScrapeTextFieldReveal, { ScrapeRevealGate } from './scrape-text-field-reveal';
import EngagementBreakdownDialog from './guest-extraction/engagement-breakdown-dialog';
import AutomaticCreatorScrapeDialog from './guest-extraction/automatic-creator-scrape-dialog';
import MediaKitSyncNote, { getMediaKitSyncState } from './guest-extraction/media-kit-sync-note';
import {
  ACTIONS,
  ROW_STATUS,
  isRowActive,
  fieldProvenanceOf,
  FIELD_UPDATE_SOURCE,
  hasSafeFollowerCount,
} from './guest-extraction/creator-row-machine';

/**
 * Every input in the Add Platform Creators row, at the handoff's 46px.
 *
 * These TextFields are MUI *medium* size, whose input carries 16.5px of
 * vertical padding and measures 53px on its own. `minHeight` is only a floor,
 * so it never brought them down — the height has to be fixed on the root and
 * the padding removed from the input itself.
 */
/**
 * Field label with an italic provenance suffix, e.g. "Follower Count (media kit)".
 *
 * Same shape the non-platform modal uses for "(extracted)", so a value the
 * admin did not type says where it came from, in the same visual language.
 */
function FieldLabel({ text, provenance, hint }) {
  const label = (
    <Typography
      sx={{
        mb: hint ? 0 : '4px',
        display: 'block',
        color: '#636366',
        fontSize: '12px !important',
        lineHeight: '16px',
        fontWeight: 500,
      }}
    >
      {text}
      {provenance ? (
        <Box component="span" sx={{ fontStyle: 'italic', fontWeight: 400 }}>
          {` (${provenance})`}
        </Box>
      ) : null}
    </Typography>
  );

  if (!hint) return label;

  return (
    <Stack direction="row" alignItems="center" spacing={0.25} sx={{ mb: '4px', height: '16px' }}>
      {label}
      {hint}
    </Stack>
  );
}

FieldLabel.propTypes = {
  text: PropTypes.string.isRequired,
  /** Where the value came from. Omitted when the admin typed it. */
  provenance: PropTypes.string,
  /** Optional control beside the label, e.g. the engagement-rate breakdown. */
  hint: PropTypes.node,
};

const FIELD_HEIGHT = 52;

/**
 * Shared box metrics for the three modal action buttons.
 *
 * They used to set height, radius and border width separately, and drifted:
 * 1.5px borders on two of them against 1px on the third, and no radius at all
 * on "Send to Client". Only colour belongs to the individual button now, so
 * they cannot end up different sizes again.
 */
const ACTION_BUTTON_SX = {
  height: 44,
  minHeight: 44,
  // Full width once they stack, so a narrow dialog gets three readable
  // buttons instead of one row running off the edge.
  width: { xs: '100%', sm: 'auto' },
  boxSizing: 'border-box',
  borderRadius: 1.15,
  borderStyle: 'solid',
  borderWidth: '1.5px',
  borderBottomWidth: '3px',
  whiteSpace: 'nowrap',
  flexShrink: 0,
  fontSize: '0.875rem',
  fontWeight: 600,
  px: 3,
  textTransform: 'none',
};

/**
 * The selected-creator chip, sized off the field it sits in.
 *
 * The handoff draws a 28px chip inside a 46px field. Keeping the same 18px of
 * breathing room means the chip grows whenever the field does, instead of
 * rattling around inside it.
 */
const CHIP_HEIGHT = FIELD_HEIGHT - 18;

const FIELD_SX = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#fff',
    height: FIELD_HEIGHT,
    minHeight: FIELD_HEIGHT,
    borderRadius: 1,
  },
  '& .MuiOutlinedInput-input': {
    height: '100%',
    boxSizing: 'border-box',
    paddingTop: 0,
    paddingBottom: 0,
  },
};

const SCRAPE_FETCHING = ['VALIDATING', 'QUEUED', 'RUNNING', 'POLLING'];

const SCRAPE_HINTS = {
  VALIDATING: 'Checking the link…',
  FAILED: 'Could not fetch. Enter the numbers by hand.',
};

// The fetch failure itself is shown by code, never as the raw backend
// message, which can carry provider text such as `no_items: ...`.
const getSourceFeedback = (row) => {
  if (
    row.saveError?.code === 'FALLBACK_NOT_ALLOWED' ||
    row.error?.code === 'FALLBACK_NOT_ALLOWED'
  ) {
    return SCRAPE_HINTS.FAILED;
  }
  return row.saveError?.message || extractionErrorCopy(row) || SCRAPE_HINTS[row.status] || '';
};

const normalizeSaveErrorBody = (error) =>
  error?.response?.data ?? (error && typeof error === 'object' ? error : null);

const getPlatformSaveResult = (rows, body) => {
  if (!body?.rejected?.length) return null;
  const normalizeLink = (value) => value?.trim().replace(/\/+$/, '');
  const acceptedRowIds = [];
  const rejectedByRowId = {};

  rows.forEach((row) => {
    const rejected = body.rejected.find(
      (entry) =>
        (normalizeLink(entry.profileLink) &&
          normalizeLink(entry.profileLink) === normalizeLink(row.profileLink)) ||
        (entry.creatorId ?? entry.id) === row.creator.id
    );
    if (!rejected) {
      acceptedRowIds.push(row.id);
      return;
    }
    rejectedByRowId[row.id] = {
      code: rejected.code || 'SAVE_REJECTED',
      message: rejected.message || 'This creator could not be verified.',
    };
  });

  return {
    acceptedRowIds,
    rejectedByRowId,
    error: body.rejected[0].message || body.message || 'Some creators could not be verified.',
  };
};

// Threads has no connected account and no manual columns. Its numbers live only on the pitch.
const getPlatformFollowerCount = (creator, selectedPlatform) => {
  if (!creator || isRecentViewsPlatform(selectedPlatform)) return 0;

  const igFollowers = creator?.creator?.instagramUser?.followers_count || 0;
  const tkFollowers = creator?.creator?.tiktokUser?.follower_count || 0;
  const hasInstagramConnected = hasMediaKitForPlatform(creator, 'instagram');
  const hasTiktokConnected = hasMediaKitForPlatform(creator, 'tiktok');
  const manualInstagramFollowers = creator?.creator?.manualInstagramFollowerCount || 0;
  const manualTiktokFollowers = creator?.creator?.manualTiktokFollowerCount || 0;
  const normalizedPlatform = selectedPlatform === 'tiktok' ? 'tiktok' : 'instagram';

  if (normalizedPlatform === 'instagram') {
    if (hasInstagramConnected) return igFollowers;
    if (manualInstagramFollowers > 0) return manualInstagramFollowers;
  } else {
    if (hasTiktokConnected) return tkFollowers;
    if (manualTiktokFollowers > 0) return manualTiktokFollowers;
  }

  return 0;
};

/**
 * The engagement rate for this platform, as a percentage string.
 *
 * Mirrors getPlatformFollowerCount: a connected account wins, else the rate
 * saved from a manual entry. Null means never measured, not a measured zero.
 */
const getPlatformEngagementRate = (creator, selectedPlatform) => {
  if (!creator || isRecentViewsPlatform(selectedPlatform)) return null;
  const isTiktok = selectedPlatform === 'tiktok';
  const rate = hasMediaKitForPlatform(creator, selectedPlatform)
    ? (isTiktok ? creator.creator.tiktokUser : creator.creator.instagramUser).engagement_rate
    : isTiktok
      ? creator?.creator?.manualTiktokEngagementRate
      : creator?.creator?.manualInstagramEngagementRate;
  if (rate == null) return null;
  // "5.40" reads as false precision next to the handoff's "5.4".
  return String(Number(Number(rate).toFixed(2)));
};

const hasMediaKitForPlatform = (creator, selectedPlatform) => {
  if (!creator) return false;
  if (selectedPlatform === 'tiktok') return !!creator?.creator?.tiktokUser;
  if (selectedPlatform === 'threads') return false;
  return !!creator?.creator?.instagramUser;
};

const getStoredProfileLink = (creator, platform) => storedProfileLink(creator?.creator, platform);

/** Threads only: a hint under the field, or the parse error once the typed value is wrong. */
const metricFieldProps = (row) => {
  const isViews = isRecentViewsPlatform(row.selectedPlatform);
  const value = String(row.engagementRate ?? '').trim();
  const invalid =
    !row.hasMediaKit && value.length > 0 && !hasSafePrimaryMetric(row.selectedPlatform, value);
  if (invalid) return { error: true, helperText: metricError(row.selectedPlatform) };
  return isViews ? { helperText: RECENT_VIEWS_HINT } : {};
};

const renderProfileSourceOption = (creator, option) => {
  const storedLink = getStoredProfileLink(creator, option.value);
  const connected = hasMediaKitForPlatform(creator, option.value);

  return (
    <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
      <Iconify icon={option.icon} width={18} sx={{ color: option.color, flexShrink: 0 }} />
      <Box minWidth={0}>
        <Typography
          component="span"
          title={storedLink || undefined}
          sx={{
            display: 'inline-block',
            maxWidth: 'min(360px, calc(100vw - 180px))',
            fontSize: 14,
            color: storedLink ? '#1340FF' : 'text.disabled',
            verticalAlign: 'bottom',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          }}
        >
          {storedLink || 'Enter profile link'}
        </Typography>
        {connected && (
          <Typography component="span" sx={{ ml: 0.75, fontSize: 11, color: '#636366' }}>
            (media kit)
          </Typography>
        )}
      </Box>
    </Stack>
  );
};

/**
 * A row reads its numbers from the media kit unless the admin chose the
 * profile link instead, which puts the row on the link source modes.
 */
const LINK_SOURCE_MODES = ['stored', 'manual'];
const rowUsesMediaKit = (row) =>
  hasMediaKitForPlatform(row.creator, row.selectedPlatform) &&
  !LINK_SOURCE_MODES.includes(row.sourceMode);

/**
 * The sync note for a connected row: shown when its saved numbers are stale,
 * or when the admin chose the profile link instead.
 */
const getSyncNote = (row) => {
  if (!row.creator || !hasMediaKitForPlatform(row.creator, row.selectedPlatform)) return null;
  const sync = getMediaKitSyncState(row.creator, row.selectedPlatform);
  const usingProfileLink = !row.hasMediaKit;
  if (!usingProfileLink && !sync?.isStale) return null;
  return {
    lastSyncedAt: sync?.lastSyncedAt,
    tokenExpired: sync?.tokenExpired,
    usingProfileLink,
  };
};

/** Platforms that have a connected media kit account for this creator */
const getConnectedPlatformValues = (creator) =>
  ['instagram', 'tiktok'].filter((platform) => hasMediaKitForPlatform(creator, platform));

const getDefaultPlatformFromMediaKit = (creator) => getConnectedPlatformValues(creator)[0] ?? '';

const formatFollowerCountDisplay = (value) => {
  if (value === '' || value === undefined) return '';
  const n = Number(value);
  if (Number.isNaN(n)) return '';
  return n.toLocaleString();
};

const resolveInitialPlatformForCreator = (creator, previousPlatform) => {
  if (!creator) return '';

  if (isKnownPlatform(previousPlatform)) {
    return previousPlatform;
  }

  const connected = getConnectedPlatformValues(creator);
  if (connected.length === 0) return '';

  return getDefaultPlatformFromMediaKit(creator);
};

const countPitchesByStatus = (pitches, statusList) =>
  pitches?.filter((pitch) => {
    const status = pitch.displayStatus || pitch.status;
    return statusList.includes(status);
  }).length || 0;

const CampaignV3Pitches = ({ pitches, campaign, onUpdate, isDisabled: propIsDisabled = false }) => {
  const { user } = useAuthContext();
  const { tiers: activeTiers } = useGetActiveCreditTiers();
  const { socket } = useSocketContext();
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [selectedPitch, setSelectedPitch] = useState(null);
  const [openPitchModal, setOpenPitchModal] = useState(false);
  const [sortColumn, setSortColumn] = useState('name'); // 'name', 'followers', 'tier', 'date', 'type', 'status'
  const [sortDirection, setSortDirection] = useState('asc');
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState(
    () => new URLSearchParams(location.search).get('creator') || ''
  );

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has('creator')) {
      params.delete('creator');
      navigate({ search: params.toString() }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [addCreatorOpen, setAddCreatorOpen] = useState(false);
  const [nonPlatformOpen, setNonPlatformOpen] = useState(false);
  const { enabled: guestMetricsEnabled } = useGuestMetricsDecision();
  const [platformCreatorOpen, setPlatformCreatorOpen] = useState(false);
  const queryClient = useQueryClient();
  const [outreachStatusFilter, setOutreachStatusFilter] = useState([]);
  const [platformFilter, setPlatformFilter] = useState([]);
  const [outreachFilterAnchorEl, setOutreachFilterAnchorEl] = useState(null);
  const [creatorFilterAnchorEl, setCreatorFilterAnchorEl] = useState(null);
  // Merge prop-based isDisabled with existing Finance role check

  const financeDisabled = useMemo(
    () => user?.admin?.role?.name === 'Finance' && user?.admin?.mode === 'advanced',
    [user]
  );

  const salesAndMarketingDisabled = useMemo(() => {
    const adminRole = user?.admin?.role?.slug || user?.admin?.role?.name;
    const userRole = user?.role;
    const campaignAdmins = campaign?.campaignAdmin || [];

    return (
      userRole === 'admin' &&
      adminRole === 'sales_and_marketing' &&
      !campaignAdmins.some((a) => a.adminId === user?.id)
    );
  }, [
    campaign?.campaignAdmin,
    user?.admin?.role?.name,
    user?.admin?.role?.slug,
    user?.id,
    user?.role,
  ]);

  const isDisabled = propIsDisabled || financeDisabled || salesAndMarketingDisabled;

  // Same access rule the notes API enforces.
  const canUseNotes =
    user?.role === 'superadmin' ||
    ['god', 'advanced'].includes(user?.admin?.mode) ||
    (user?.role === 'admin' && (campaign?.campaignAdmin || []).some((a) => a.adminId === user?.id));

  const creatorNotes = useCreatorNotes({ campaignId: campaign?.id, enabled: canUseNotes });
  const [unreadNotesOnly, setUnreadNotesOnly] = useState(false);

  const smUp = useResponsive('up', 'sm');
  const mdUp = useResponsive('up', 'md');

  // Listen for real-time pitch updates (outreach + status changes)
  usePitchSocket({
    socket,
    campaignId: campaign?.id,
    onOutreachUpdate: () => onUpdate?.(),
    onPitchStatusUpdate: () => onUpdate?.(),
    userId: user?.id,
  });

  const shortlistedCreators = campaign?.shortlisted;

  // Merge pitches with shortlisted creators for backwards compatibility
  // Before the new system, creators could be shortlisted without having a pitch record
  // We need to display them as "APPROVED" rows to avoid missing data
  const mergedPitchesAndShortlisted = useMemo(() => {
    const shortlistByUserId = new Map();
    (shortlistedCreators || []).forEach((sc) => {
      if (sc.userId) shortlistByUserId.set(sc.userId, sc);
    });

    const pitchUserIds = new Set((pitches || []).map((p) => p.userId));

    // Enrich regular pitches with shortlisted snapshot values so tier/platform follow
    // last-minute agreement edits (selectedPlatform/creditTier/creditPerVideo).
    const pitchesWithShortlistedSnapshot = (pitches || []).map((pitch) => {
      const shortlisted = shortlistByUserId.get(pitch.userId);
      if (!shortlisted) return pitch;

      return {
        ...pitch,
        _shortlistedCreator: shortlisted,
        _creditTier: shortlisted.creditTier || pitch._creditTier,
        _creditPerVideo: shortlisted.creditPerVideo ?? pitch._creditPerVideo,
        selectedPlatform: shortlisted.selectedPlatform ?? pitch.selectedPlatform,
      };
    });

    // Transform shortlisted creators (without pitch records) into pitch-like objects
    const shortlistedWithoutPitch = (shortlistedCreators || [])
      .filter((sc) => sc.userId && !pitchUserIds.has(sc.userId))
      .map((sc) => ({
        // Generate a synthetic pitch object for display
        id: `shortlisted-${sc.id}`,
        type: 'shortlisted',
        campaignId: campaign?.id,
        userId: sc.userId,
        status: 'APPROVED',
        displayStatus: 'APPROVED',
        content: `Creator ${sc.user?.name || 'Unknown'} was shortlisted`,
        createdAt: sc.shortlisted_date || sc.createdAt || new Date().toISOString(),
        completedAt: null,
        ugcCredits: sc.ugcVideos,
        adminComments: sc.adminComments,
        // User data from shortlisted record
        user: sc.user,
        // Mark as synthetic for identification
        _isShortlistedOnly: true,
        // Credit tier data from shortlisted record (snapshot at assignment time)
        _creditTier: sc.creditTier,
        _creditPerVideo: sc.creditPerVideo,
        selectedPlatform: sc.selectedPlatform,
      }));

    return [...pitchesWithShortlistedSnapshot, ...shortlistedWithoutPitch];
  }, [pitches, shortlistedCreators, campaign?.id]);

  const openNotesCreatorId = creatorNotes.openCreatorId;
  const notesCreator = useMemo(() => {
    if (!openNotesCreatorId) return null;
    const match = mergedPitchesAndShortlisted.find(
      (pitch) => (pitch.userId || pitch.user?.id) === openNotesCreatorId
    );
    return match?.user ? { ...match.user, id: openNotesCreatorId } : null;
  }, [openNotesCreatorId, mergedPitchesAndShortlisted]);

  // Count pitches by display status (using merged array)
  const pendingReviewCount = countPitchesByStatus(mergedPitchesAndShortlisted, ['PENDING_REVIEW']);

  const sentToClientCount = countPitchesByStatus(mergedPitchesAndShortlisted, [
    'SENT_TO_CLIENT',
    'SENT_TO_CLIENT_WITH_COMMENTS',
    'INVITED',
  ]);

  const maybeCount = countPitchesByStatus(mergedPitchesAndShortlisted, ['MAYBE']);

  const rejectedCount = countPitchesByStatus(mergedPitchesAndShortlisted, ['REJECTED', 'rejected']);

  const approvedCount = countPitchesByStatus(mergedPitchesAndShortlisted, [
    'approved',
    'APPROVED',
    'AGREEMENT_PENDING',
    'AGREEMENT_SUBMITTED',
  ]);

  const withdrawnCount = countPitchesByStatus(mergedPitchesAndShortlisted, ['WITHDRAWN']);

  const creatorStatusOptions = useMemo(() => {
    const isV4 = campaign?.submissionVersion === 'v4';

    return [
      { value: 'all', label: 'All' },
      { value: 'PENDING_REVIEW', label: `Pending (${pendingReviewCount})` },
      ...(isV4
        ? [
            { value: 'SENT_TO_CLIENT', label: `Sent To Client (${sentToClientCount})` },
            { value: 'MAYBE', label: `Maybe (${maybeCount})` },
          ]
        : []),
      { value: 'REJECTED', label: `Rejected (${rejectedCount})` },
      { value: 'APPROVED', label: `Approved (${approvedCount})` },
      { value: 'WITHDRAWN', label: `Withdrawn (${withdrawnCount})` },
    ];
  }, [
    campaign?.submissionVersion,
    pendingReviewCount,
    sentToClientCount,
    maybeCount,
    rejectedCount,
    approvedCount,
    withdrawnCount,
  ]);

  const isCreatorFilterActive = selectedFilter !== 'all';
  const creatorFilterLabel = isCreatorFilterActive
    ? creatorStatusOptions.find((option) => option.value === selectedFilter)?.label ||
      'Creator Status'
    : 'Creator Status';

  const isOutreachFilterActive = outreachStatusFilter.length > 0;
  const outreachFilterLabel = useMemo(() => {
    if (outreachStatusFilter.length === 0) return 'Outreach Status';
    if (outreachStatusFilter.length === 1) {
      const [value] = outreachStatusFilter;
      if (value === 'NOT_SET') return 'Not Set';
      return (
        OUTREACH_STATUS_OPTIONS.find((option) => option.value === value)?.label || 'Outreach Status'
      );
    }
    return `Outreach Status (${outreachStatusFilter.length})`;
  }, [outreachStatusFilter]);

  // Toggle sort direction (for alphabetical button - legacy)
  const handleToggleSort = () => {
    setSortColumn('name');
    setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
  };

  // Outreach status filter handlers
  const handleOutreachFilterClick = (event) => {
    setOutreachFilterAnchorEl(event.currentTarget);
  };

  const handleOutreachFilterClose = () => {
    setOutreachFilterAnchorEl(null);
  };

  const handleOutreachFilterToggle = (value) => {
    setOutreachStatusFilter((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const handleOutreachFilterClear = () => {
    setOutreachStatusFilter([]);
    setOutreachFilterAnchorEl(null);
  };

  const handleCreatorFilterClick = (event) => {
    setCreatorFilterAnchorEl(event.currentTarget);
  };

  const handleCreatorFilterClose = () => {
    setCreatorFilterAnchorEl(null);
  };

  const handleCreatorFilterSelect = (value) => {
    setSelectedFilter(value);
    setCreatorFilterAnchorEl(null);
  };

  const handleCreatorFilterClear = () => {
    setSelectedFilter('all');
    setCreatorFilterAnchorEl(null);
  };

  // Handler for outreach status update from row
  const handleOutreachUpdate = () => {
    onUpdate?.();
    queryClient.invalidateQueries({ queryKey: ['agreements', campaign?.id] });
  };

  // Ids seen once the list first had rows. Anything after that is a new add,
  // so its row enters at once and flashes instead of joining the load stagger.
  const seenPitchIdsRef = useRef(null);
  const newPitchIds = useMemo(() => {
    const seen = seenPitchIdsRef.current;
    if (!seen) return new Set();
    return new Set((pitches ?? []).filter((p) => !seen.has(p.id)).map((p) => p.id));
  }, [pitches]);
  useEffect(() => {
    if (!pitches?.length) return;
    seenPitchIdsRef.current = new Set([
      ...(seenPitchIdsRef.current ?? []),
      ...pitches.map((p) => p.id),
    ]);
  }, [pitches]);

  const filteredPitches = useMemo(() => {
    const isV4 = campaign?.submissionVersion === 'v4';

    // Use merged array that includes shortlisted creators without pitch records
    // Determine which pitches to show based on version
    let filtered = (mergedPitchesAndShortlisted || []).filter((pitch) => {
      const status = pitch.displayStatus || pitch.status || '';

      // Define status checks
      const isPending = ['PENDING_REVIEW'].includes(status);
      const sentToClient = ['SENT_TO_CLIENT', 'INVITED'].includes(status);
      const sentToClientWithComments = ['SENT_TO_CLIENT_WITH_COMMENTS'].includes(status);
      const isMaybe = ['MAYBE'].includes(status);
      const isApproved = [
        'approved',
        'APPROVED',
        'AGREEMENT_PENDING',
        'AGREEMENT_SUBMITTED',
      ].includes(status);
      const isRejected = ['rejected', 'REJECTED'].includes(status);
      const withdrawn = ['WITHDRAWN'].includes(status);
      const isAwaitingApproval = status === 'AWAITING_APPROVAL';

      // V4: Show all pitches in approval flow
      if (isV4) {
        return (
          isPending ||
          sentToClient ||
          sentToClientWithComments ||
          isMaybe ||
          isApproved ||
          isRejected ||
          withdrawn ||
          isAwaitingApproval
        );
      }

      return (
        isApproved ||
        isPending ||
        sentToClient ||
        isMaybe ||
        isRejected ||
        withdrawn ||
        isAwaitingApproval
      );
    });

    if (selectedFilter === 'PENDING_REVIEW') {
      filtered = filtered?.filter(
        (pitch) => (pitch.displayStatus || pitch.status) === 'PENDING_REVIEW'
      );
    } else if (selectedFilter === 'SENT_TO_CLIENT') {
      const sentToClientStatuses = ['SENT_TO_CLIENT', 'INVITED'];
      if (isV4) sentToClientStatuses.push('SENT_TO_CLIENT_WITH_COMMENTS');
      filtered = filtered?.filter((pitch) =>
        sentToClientStatuses.includes(pitch.displayStatus || pitch.status)
      );
    } else if (selectedFilter === 'MAYBE') {
      filtered = filtered?.filter((pitch) => (pitch.displayStatus || pitch.status) === 'MAYBE');
    } else if (selectedFilter === 'APPROVED') {
      filtered = filtered?.filter((pitch) =>
        ['approved', 'APPROVED', 'AGREEMENT_PENDING', 'AGREEMENT_SUBMITTED'].includes(
          pitch.displayStatus || pitch.status
        )
      );
    } else if (selectedFilter === 'REJECTED') {
      filtered = filtered?.filter((pitch) =>
        ['REJECTED', 'rejected'].includes(pitch.displayStatus || pitch.status)
      );
    } else if (selectedFilter === 'WITHDRAWN') {
      filtered = filtered?.filter((pitch) =>
        ['WITHDRAWN'].includes(pitch.displayStatus || pitch.status)
      );
    }

    // Search functionality
    if (searchQuery?.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered?.filter((pitch) => {
        const creatorName = (pitch.user?.name || '').toLowerCase();
        const instagramUsername = (
          pitch.user?.creator?.instagramUser?.username || ''
        ).toLowerCase();
        const tiktokUsername = (pitch.user?.creator?.tiktokUser?.username || '').toLowerCase();
        const profileLink = (
          pitch.user?.creator?.profileLink ||
          pitch.user?.profileLink ||
          ''
        ).toLowerCase();
        const threadsLink = (pitch.user?.creator?.threadsProfileLink || '').toLowerCase();

        return (
          creatorName.includes(query) ||
          instagramUsername.includes(query) ||
          tiktokUsername.includes(query) ||
          profileLink.includes(query) ||
          threadsLink.includes(query)
        );
      });
    }

    if (unreadNotesOnly) {
      filtered = filtered?.filter(
        (pitch) => creatorNotes.byCreator.get(pitch.userId || pitch.user?.id)?.unreadCount > 0
      );
    }

    // Outreach status filter (multi-select)
    if (outreachStatusFilter.length > 0) {
      filtered = filtered?.filter((pitch) => {
        // Handle "NOT_SET" filter for null/undefined outreachStatus
        if (outreachStatusFilter.includes('NOT_SET')) {
          if (!pitch.outreachStatus) return true;
        }
        // Check if pitch's outreach status matches any selected filter
        return outreachStatusFilter.includes(pitch.outreachStatus);
      });
    }

    // The platform the row shows, so the filter matches the screen.
    if (platformFilter.length > 0) {
      filtered = filtered?.filter((pitch) =>
        platformFilter.includes(resolveRowMetrics(pitch, campaign).platform)
      );
    }

    return [...(filtered || [])].sort((a, b) => {
      let comparison = 0;

      switch (sortColumn) {
        case 'followers': {
          // Same number the row shows, so the order matches the screen.
          const getFollowerCount = (pitch) => resolveRowMetrics(pitch, campaign).followerCount || 0;
          const followersA = getFollowerCount(a);
          const followersB = getFollowerCount(b);
          comparison = followersA - followersB;
          break;
        }
        case 'tier': {
          // Same tier the row shows, so the order matches the screen.
          const getTierCredits = (pitch) =>
            resolveRowTier(pitch, campaign, activeTiers)?.creditsPerVideo || 0;
          const tierA = getTierCredits(a);
          const tierB = getTierCredits(b);
          comparison = tierA - tierB;
          break;
        }
        case 'date': {
          const dateA = new Date(a.createdAt || 0).getTime();
          const dateB = new Date(b.createdAt || 0).getTime();
          comparison = dateA - dateB;
          break;
        }
        case 'type': {
          const typeA = (a.type || '').toLowerCase();
          const typeB = (b.type || '').toLowerCase();
          comparison = typeA.localeCompare(typeB);
          break;
        }
        case 'status': {
          const statusA = (a.displayStatus || a.status || '').toLowerCase();
          const statusB = (b.displayStatus || b.status || '').toLowerCase();
          comparison = statusA.localeCompare(statusB);
          break;
        }
        case 'name':
        default: {
          const nameA = (a.user?.name || '').toLowerCase();
          const nameB = (b.user?.name || '').toLowerCase();
          comparison = nameA.localeCompare(nameB);
          break;
        }
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [
    mergedPitchesAndShortlisted,
    selectedFilter,
    sortColumn,
    sortDirection,
    campaign,
    activeTiers,
    searchQuery,
    outreachStatusFilter,
    platformFilter,
    unreadNotesOnly,
    creatorNotes.byCreator,
  ]);

  // Reopen modal when returning from media kit if state indicates
  useEffect(() => {
    const reopen = location?.state?.reopenModal;
    if (reopen?.isV3 && reopen?.pitchId && mergedPitchesAndShortlisted?.length) {
      const pitch = mergedPitchesAndShortlisted.find((p) => p.id === reopen.pitchId);
      if (pitch) {
        setSelectedPitch(pitch);
        setOpenPitchModal(true);
        // Clear state to avoid loops
        navigate(location.pathname + location.search, { replace: true, state: {} });
      }
    }
  }, [
    location?.state,
    mergedPitchesAndShortlisted,
    navigate,
    location?.pathname,
    location?.search,
  ]);

  // The row as the list has it now. The list polls while a scrape runs, so the
  // open modal sees the scraped numbers land instead of a stale snapshot.
  const liveSelectedPitch = useMemo(
    () =>
      (selectedPitch && mergedPitchesAndShortlisted?.find((p) => p.id === selectedPitch.id)) ||
      selectedPitch,
    [selectedPitch, mergedPitchesAndShortlisted]
  );

  const handleViewPitch = (pitch) => {
    setSelectedPitch(pitch);
    setOpenPitchModal(true);
  };

  const handleModalOpen = () => {
    setAddCreatorOpen(true);
  };

  const handleClosePitchModal = () => {
    setOpenPitchModal(false);
    setSelectedPitch(null);
  };

  const handlePitchUpdate = (updatedPitch) => {
    onUpdate(updatedPitch);
    handleClosePitchModal();
  };

  const getStatusInfo = (status, pitch) => {
    const canonical =
      typeof status === 'string' ? status.toUpperCase().replace(/\s+/g, '_') : status;

    if (canonical === 'APPROVED' && pitch?.isInvited === true) {
      return {
        color: '#FFC702',
        borderColor: '#FFC702',
        tooltip: 'Invited creator approved by client',
      };
    }

    // Check for AGREEMENT_PENDING status with PENDING_REVIEW agreement form
    if (canonical === 'AGREEMENT_PENDING' && campaign?.submission) {
      const agreementFormSubmission = campaign.submission.find(
        (sub) => sub?.submissionType?.type === 'AGREEMENT_FORM'
      );

      if (agreementFormSubmission?.status === 'PENDING_REVIEW') {
        return {
          color: '#FFC702',
          borderColor: '#FFC702',
          tooltip: 'Agreement is pending approval',
        };
      }
    }

    const statusMap = {
      PENDING_REVIEW: {
        color: '#FFC702',
        borderColor: '#FFC702',
        tooltip: 'Pitch is pending admin review',
      },
      MAYBE: {
        color: '#FFC702',
        borderColor: '#FFC702',
        tooltip: 'Pitch is pending admin review',
      },
      maybe: {
        color: '#FFC702',
        borderColor: '#FFC702',
        tooltip: 'Pitch is pending admin review',
      },
      SENT_TO_CLIENT: {
        color: '#8A5AFE',
        borderColor: '#8A5AFE',
        tooltip: 'Pitch has been sent to client for review',
      },
      INVITED: {
        color: '#8A5AFE',
        borderColor: '#8A5AFE',
        tooltip: 'Pitch has been sent to client for review',
      },
      SENT_TO_CLIENT_WITH_COMMENTS: {
        color: '#8A5AFE',
        borderColor: '#8A5AFE',
        tooltip: 'Pitch has been sent to client for review',
      },
      APPROVED: {
        color: '#1ABF66',
        borderColor: '#1ABF66',
        tooltip: 'Pitch has been approved by client',
      },
      approved: {
        color: '#1ABF66',
        borderColor: '#1ABF66',
        tooltip: 'Pitch has been approved by client',
      },
      REJECTED: {
        color: '#D4321C',
        borderColor: '#D4321C',
        tooltip: 'Pitch has been rejected',
      },
      WITHDRAWN: {
        color: '#000',
        borderColor: '#000',
        tooltip: 'Pitch has been withdrawn',
      },
      rejected: {
        color: '#D4321C',
        borderColor: '#D4321C',
        tooltip: 'Pitch has been rejected',
      },
      AGREEMENT_PENDING: {
        color: '#8B5CF6',
        borderColor: '#8B5CF6',
        tooltip: 'Agreement is pending creator submission',
      },
      AGREEMENT_SUBMITTED: {
        color: '#1ABF66',
        borderColor: '#1ABF66',
        tooltip: 'Agreement has been submitted by creator',
      },
      AWAITING_APPROVAL: {
        color: '#8B5CF6',
        borderColor: '#8B5CF6',
        tooltip: 'Awaiting approval from external approver',
      },
    };

    return (
      statusMap[status] ||
      statusMap[canonical] || {
        color: '#8E8E93',
        borderColor: '#8E8E93',
        tooltip: 'Unknown status',
      }
    );
  };

  const handleCreatorTypeSelect = (type) => {
    setAddCreatorOpen(false);

    switch (type) {
      case 'platform':
        setPlatformCreatorOpen(true);
        break;
      case 'non-platform':
        setNonPlatformOpen(true);
        break;
      default:
        console.warn(`Unknown creator type: ${type}`);
    }
  };

  const handleRemoveCreator = () => {
    if (onUpdate) {
      onUpdate();
    }
  };

  const logistics = useMemo(() => campaign.logistics ?? [], [campaign]);

  return (
    <Box sx={{ width: '100%', overflowX: 'auto' }}>
      <Stack direction="column" spacing={2}>
        {/* Search and filters wrap on the left; Add New Creators keeps its place on the first line. */}
        <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ width: '100%' }}>
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ flex: 1, minWidth: 0 }}
          >
            <TextField
              placeholder="Search creators..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{
                width: { xs: '100%', sm: 300 },
                flexShrink: 0,
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#FFFFFF',
                  border: '1.5px solid #e7e7e7',
                  borderBottom: '3px solid #e7e7e7',
                  borderRadius: 1.15,
                  height: 44,
                  fontSize: '0.85rem',
                  '& fieldset': {
                    border: 'none',
                  },
                  '&.Mui-focused': {
                    border: '1.5px solid #e7e7e7',
                    borderBottom: '3px solid #e7e7e7',
                  },
                },
                '& .MuiOutlinedInput-input': {
                  py: 1.25,
                  px: 0,
                  color: '#637381',
                  fontWeight: 600,
                  '&::placeholder': {
                    color: '#637381',
                    opacity: 1,
                    fontWeight: 400,
                  },
                },
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon="eva:search-fill" width={18} sx={{ color: '#637381' }} />
                  </InputAdornment>
                ),
              }}
            />
            {/* Alphabetical Sort Button */}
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
                px: 1.5,
                py: 0.75,
                height: '42px',
                color: '#637381',
                fontWeight: 600,
                fontSize: '0.875rem',
                backgroundColor: 'transparent',
                border: 'none',
                borderRadius: 1,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                boxShadow: 'none',
                alignSelf: { xs: 'flex-start', sm: 'center' },
                '&:hover': {
                  backgroundColor: 'transparent',
                  color: '#221f20',
                },
              }}
            >
              Alphabetical
            </Button>
            {/* Outreach Status Filter */}
            <Button
              variant="text"
              disableElevation
              onClick={handleOutreachFilterClick}
              endIcon={
                <FilterPillEndIcons
                  isActive={isOutreachFilterActive}
                  isOpen={Boolean(outreachFilterAnchorEl)}
                  onClear={handleOutreachFilterClear}
                  clearLabel="Clear outreach status filters"
                />
              }
              sx={getFilterPillSx(isOutreachFilterActive)}
            >
              {outreachFilterLabel}
            </Button>
            <Menu
              anchorEl={outreachFilterAnchorEl}
              open={Boolean(outreachFilterAnchorEl)}
              onClose={handleOutreachFilterClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 0.5,
                    p: 1.25,
                    bgcolor: 'white',
                    boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
                    borderRadius: 1.5,
                    '& .MuiList-root': {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1,
                      p: 0,
                    },
                  },
                },
              }}
            >
              {/* Not Set option */}
              <Box
                onClick={() => handleOutreachFilterToggle('NOT_SET')}
                sx={{
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  py: 0.75,
                  px: 1.5,
                  fontSize: 13,
                  border: '1px dashed',
                  borderBottom: '3px dashed',
                  borderRadius: 0.8,
                  bgcolor: 'white',
                  whiteSpace: 'nowrap',
                  color: '#8E8E93',
                  borderColor: '#D0D0D0',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.08)',
                  ...(outreachStatusFilter.includes('NOT_SET') && {
                    boxShadow:
                      '0px 1px 3px rgba(0, 0, 0, 0.08), 0 0 0 2px rgba(142, 142, 147, 0.2)',
                  }),
                  '&:hover': {
                    bgcolor: '#F5F5F5',
                  },
                }}
              >
                <Box component="span" sx={{ flex: 1, textAlign: 'center' }}>
                  Not Set
                </Box>
                {outreachStatusFilter.includes('NOT_SET') && (
                  <Iconify icon="eva:checkmark-fill" width={16} sx={{ ml: 1, flexShrink: 0 }} />
                )}
              </Box>
              {/* Status options */}
              {OUTREACH_STATUS_OPTIONS.map((option) => (
                <Box
                  key={option.value}
                  onClick={() => handleOutreachFilterToggle(option.value)}
                  sx={{
                    textTransform: 'uppercase',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 0.75,
                    px: 1.5,
                    fontSize: 13,
                    border: '1px solid',
                    borderBottom: '3px solid',
                    borderRadius: 0.8,
                    bgcolor: 'white',
                    whiteSpace: 'nowrap',
                    color: option.color,
                    borderColor: option.color,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.08)',
                    ...(outreachStatusFilter.includes(option.value) && {
                      boxShadow: `0px 1px 3px rgba(0, 0, 0, 0.08), 0 0 0 2px ${option.color}20`,
                    }),
                    '&:hover': {
                      bgcolor: '#F5F5F5',
                    },
                  }}
                >
                  <Box component="span" sx={{ flex: 1, textAlign: 'center' }}>
                    {option.label}
                  </Box>
                  {outreachStatusFilter.includes(option.value) && (
                    <Iconify icon="eva:checkmark-fill" width={16} sx={{ ml: 1, flexShrink: 0 }} />
                  )}
                </Box>
              ))}
              {/* Clear button */}
              {outreachStatusFilter.length > 0 && (
                <Typography
                  onClick={handleOutreachFilterClear}
                  sx={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: '#637381',
                    cursor: 'pointer',
                    textAlign: 'center',
                    mt: 0.5,
                    '&:hover': {
                      color: '#212B36',
                      textDecoration: 'underline',
                    },
                  }}
                >
                  Clear all
                </Typography>
              )}
            </Menu>
            <PlatformFilter selected={platformFilter} onChange={setPlatformFilter} />
            {/* Creator Status Filter */}
            <Button
              variant="text"
              disableElevation
              onClick={handleCreatorFilterClick}
              endIcon={
                <FilterPillEndIcons
                  isActive={isCreatorFilterActive}
                  isOpen={Boolean(creatorFilterAnchorEl)}
                  onClear={handleCreatorFilterClear}
                  clearLabel="Clear creator status filters"
                />
              }
              sx={getFilterPillSx(isCreatorFilterActive)}
            >
              {creatorFilterLabel}
            </Button>
            <Menu
              anchorEl={creatorFilterAnchorEl}
              open={Boolean(creatorFilterAnchorEl)}
              onClose={handleCreatorFilterClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 0.5,
                    minWidth: 200,
                    p: 0.5,
                    bgcolor: 'white',
                    boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
                    borderRadius: 1.5,
                  },
                },
              }}
            >
              {creatorStatusOptions.map((option) => (
                <MenuItem
                  key={option.value}
                  selected={selectedFilter === option.value}
                  onClick={() => handleCreatorFilterSelect(option.value)}
                  sx={{
                    fontFamily: 'Inter Display, Inter, sans-serif',
                    fontSize: 14,
                    fontWeight: selectedFilter === option.value ? 600 : 500,
                    color: '#231F20',
                    borderRadius: 1,
                    py: 0.75,
                  }}
                >
                  {option.label}
                  {selectedFilter === option.value && (
                    <Iconify
                      icon="eva:checkmark-fill"
                      width={16}
                      sx={{ ml: 'auto', flexShrink: 0 }}
                    />
                  )}
                </MenuItem>
              ))}
            </Menu>

            {creatorNotes.enabled && (
              <Button
                variant="text"
                disableElevation
                aria-pressed={unreadNotesOnly}
                onClick={() => setUnreadNotesOnly((v) => !v)}
                sx={getFilterPillSx(unreadNotesOnly)}
              >
                Unread notes · {creatorNotes.unreadTotal}
              </Button>
            )}
          </Stack>

          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              flexShrink: 0,
            }}
          >
            {!smUp ? (
              <IconButton
                sx={{
                  bgcolor: (theme) => theme.palette.background.paper,
                  borderRadius: 1,
                  '&.Mui-disabled': {
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
                onClick={handleModalOpen}
                disabled={isDisabled}
              >
                <Iconify icon="fluent:people-add-28-filled" width={18} />
              </IconButton>
            ) : (
              <Button
                onClick={handleModalOpen}
                disabled={isDisabled}
                fullWidth={!mdUp}
                sx={{
                  bgcolor: '#FFFFFF',
                  border: '1.5px solid #e7e7e7',
                  borderBottom: '3px solid #e7e7e7',
                  borderRadius: 1.15,
                  color: '#1340FF',
                  height: 44,
                  px: 2.5,
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  '&:hover': {
                    bgcolor: 'rgba(19, 64, 255, 0.08)',
                    border: '1.5px solid #1340FF',
                    borderBottom: '3px solid #1340FF',
                    color: '#1340FF',
                  },
                  '&.Mui-disabled': {
                    cursor: 'not-allowed',
                    pointerEvents: 'auto',
                  },
                }}
                startIcon={<Iconify icon="fluent:people-add-28-filled" width={16} />}
              >
                Add New Creators
              </Button>
            )}
          </Box>
        </Stack>

        <TableContainer
          sx={{
            width: '100%',
            maxWidth: '100%',
            overflowX: 'auto',
            position: 'relative',
            bgcolor: 'transparent',
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&::-webkit-scrollbar': {
              height: 8,
            },
            '&::-webkit-scrollbar-track': {
              backgroundColor: '#f5f5f5',
              borderRadius: 4,
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: '#d0d0d0',
              borderRadius: 4,
              '&:hover': {
                backgroundColor: '#b0b0b0',
              },
            },
          }}
        >
          <Table
            size={smUp ? 'medium' : 'small'}
            sx={{
              minWidth: { xs: 900, sm: 'auto' },
              width: '100%',
            }}
          >
            <TableBody>
              <MotionConfig reducedMotion="user">
                <AnimatePresence>
                  {filteredPitches?.map((pitch, index) => {
                    const displayStatus = pitch.displayStatus || pitch.status;
                    const statusInfo = getStatusInfo(displayStatus, pitch);
                    const isGuestCreator = pitch.user?.creator?.isGuest;
                    const isInvitedCreator = pitch.status === 'INVITED' || pitch.isInvited;

                    return (
                      <PitchRow
                        key={pitch.id}
                        number={index + 1}
                        pitch={pitch}
                        displayStatus={displayStatus}
                        statusInfo={statusInfo}
                        isInvitedCreator={isInvitedCreator}
                        isGuestCreator={isGuestCreator}
                        campaign={campaign}
                        onViewPitch={handleViewPitch}
                        onRemoved={handleRemoveCreator}
                        onOutreachUpdate={handleOutreachUpdate}
                        onMetricsUpdate={handleOutreachUpdate}
                        isDisabled={isDisabled}
                        logistics={logistics}
                        enterIndex={index}
                        isNew={newPitchIds.has(pitch.id)}
                        noteSummary={creatorNotes.byCreator.get(pitch.userId || pitch.user?.id)}
                        onOpenNotes={
                          creatorNotes.enabled
                            ? () => creatorNotes.openNotes(pitch.userId || pitch.user?.id)
                            : undefined
                        }
                      />
                    );
                  })}
                </AnimatePresence>
              </MotionConfig>
            </TableBody>
          </Table>
        </TableContainer>
      </Stack>

      <AddCreatorModal
        open={addCreatorOpen}
        onClose={() => setAddCreatorOpen(false)}
        onSelect={handleCreatorTypeSelect}
        campaign={campaign}
      />

      <PlatformCreatorModal
        open={platformCreatorOpen}
        onClose={() => setPlatformCreatorOpen(false)}
        campaign={campaign}
        pitches={pitches}
        // Same flag as the guest flow, and not optional: the extraction
        // endpoints answer 404 when it is off.
        scrapeEnabled={guestMetricsEnabled}
        onUpdated={() => {
          onUpdate?.();
        }}
      />

      {/* One server-side decision picks the flow. When it is off, or while it
          is still loading, the existing manual form is what admins get. */}
      {guestMetricsEnabled ? (
        <AutomaticCreatorScrapeDialog
          open={nonPlatformOpen}
          onClose={() => setNonPlatformOpen(false)}
          campaign={campaign}
          campaignId={campaign?.id}
          onUpdated={() => {
            onUpdate?.();
          }}
        />
      ) : (
        <NonPlatformCreatorFormDialog
          open={nonPlatformOpen}
          onClose={() => setNonPlatformOpen(false)}
          campaign={campaign}
          campaignId={campaign?.id}
          onUpdated={() => {
            onUpdate?.();
          }}
        />
      )}

      {/* Empty state */}
      {(!filteredPitches || filteredPitches.length === 0) && (
        <EmptyContent
          title="No pitches found"
          description="There are no pitches matching your current filters."
          sx={{ py: 10 }}
        />
      )}

      {/* Pitch Modal */}
      {/* One responsive modal for every screen size, so phones get the same
          features, including the non-platform creator view and the breakdown. */}
      <V3PitchModal
        open={openPitchModal}
        onClose={handleClosePitchModal}
        pitch={liveSelectedPitch}
        campaign={campaign}
        onUpdate={handlePitchUpdate}
        isDisabled={isDisabled}
      />

      {creatorNotes.enabled && (
        <CreatorNotesDrawer
          campaignId={campaign?.id}
          creator={notesCreator}
          initialThread={creatorNotes.openThread}
          onClose={creatorNotes.closeNotes}
        />
      )}
    </Box>
  );
};

// eslint-disable-next-line react/prop-types
export function AddCreatorModal({ open, onClose, onSelect, campaign }) {
  // Calculate remaining credits
  // For credit tier campaigns: credits = ugcVideos * creditPerVideo (stored on shortlisted creator)
  // For regular campaigns: credits = ugcVideos * 1
  const creditsRemaining = (() => {
    if (campaign?.campaignCredits == null) return null;

    const isCreditTier = campaign?.isCreditTier === true;

    const sentAgreementUserIds = new Set(
      (campaign?.creatorAgreement || []).filter((a) => a.isSent).map((a) => a.userId)
    );

    const utilizedCredits = (campaign?.shortlisted || []).reduce((total, creator) => {
      if (sentAgreementUserIds.has(creator.userId) && creator.user?.creator?.isGuest !== true) {
        const videos = creator.ugcVideos || 0;
        // For credit tier campaigns, use creditPerVideo; for regular campaigns, use 1
        const creditsPerVideo = isCreditTier ? creator.creditPerVideo || 1 : 1;
        return total + videos * creditsPerVideo;
      }
      return total;
    }, 0);

    return Math.max(0, campaign.campaignCredits - utilizedCredits);
  })();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          bgcolor: '#F4F4F4',
        },
      }}
    >
      <DialogTitle
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: '40px !important',
          fontWeight: 400,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: 2,
          lineHeight: 1.2,
        }}
      >
        Add Creators
        <IconButton onClick={onClose} size="small">
          <Iconify icon="mdi:close" width={24} />
        </IconButton>
      </DialogTitle>

      <Divider sx={{ borderColor: '#EBEBEB', mx: 3 }} />

      <DialogContent sx={{ pt: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="body2" sx={{ color: '#636366', fontWeight: 600, fontSize: '14px' }}>
            Who would you like to add?
          </Typography>

          {creditsRemaining !== null && (
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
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
          )}
        </Stack>

        <Stack direction="row" spacing={2} sx={{ mb: 3, width: '100%' }}>
          <Button
            variant="outlined"
            onClick={() => onSelect('platform')}
            sx={{
              borderColor: '#8E8E93',
              color: '#8E8E93',
              fontWeight: 600,
              textTransform: 'none',
              px: 4,
              py: 1.5,
              fontSize: '0.875rem',
              minHeight: 48,
              flex: 1,
              '&:hover': {
                bgcolor: 'rgba(19,64,255,0.08)',
                borderColor: '#1340ff',
                color: '#1340ff',
              },
            }}
          >
            Platform Creator
          </Button>

          <Button
            variant="outlined"
            onClick={() => onSelect('non-platform')}
            sx={{
              borderColor: '#8E8E93',
              color: '#8E8E93',
              fontWeight: 600,
              textTransform: 'none',
              px: 4,
              py: 1.5,
              fontSize: '0.875rem',
              minHeight: 48,
              flex: 1,
              '&:hover': {
                bgcolor: 'rgba(19,64,255,0.08)',
                borderColor: '#1340ff',
                color: '#1340ff',
              },
            }}
          >
            Non-Platform Creator
          </Button>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2, pt: 2 }}>
        <Button
          onClick={onClose}
          sx={{
            bgcolor: '#FFFFFF',
            border: '1.5px solid #e7e7e7',
            borderBottom: '3px solid #e7e7e7',
            borderRadius: 1.15,
            color: '#1340FF',
            height: 44,
            px: 2.5,
            fontWeight: 600,
            fontSize: '0.85rem',
            textTransform: 'none',
            '&:hover': {
              bgcolor: 'rgba(19, 64, 255, 0.08)',
              border: '1.5px solid #1340FF',
              borderBottom: '3px solid #1340FF',
              color: '#1340FF',
            },
          }}
        >
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
}

AddCreatorModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired,
  campaign: PropTypes.object,
};

// Virtualized listbox for Autocomplete (reuses pattern from campaign-detail-creator)
const OPTION_HEIGHT = 48;
const OPTION_GAP = 4;
const ITEM_SIZE = OPTION_HEIGHT + OPTION_GAP;

const ListboxComponent = React.forwardRef((props, ref) => {
  // eslint-disable-next-line react/prop-types
  const { children, ...other } = props;
  const items = React.Children.toArray(children);
  const itemCount = items.length;

  return (
    <div ref={ref} {...other}>
      <FixedSizeList
        height={Math.min(itemCount, 6.5) * ITEM_SIZE - OPTION_GAP}
        width="100%"
        itemSize={ITEM_SIZE}
        itemCount={itemCount}
        overscanCount={5}
      >
        {({ index, style }) => <div style={style}>{items[index]}</div>}
      </FixedSizeList>
    </div>
  );
});

// The create-campaign menu look; the virtual list sets its own height and scroll
const creatorPaperSx = {
  ...menuPaperSx,
  '& .MuiAutocomplete-listbox': { p: 0, maxHeight: 'none', overflow: 'visible' },
  '& .MuiAutocomplete-listbox .MuiAutocomplete-option': {
    ...menuPaperSx['& .MuiAutocomplete-listbox .MuiAutocomplete-option'],
    height: OPTION_HEIGHT,
    gap: 1.25,
  },
};

const creatorAvatarSx = {
  width: 28,
  height: 28,
  flexShrink: 0,
  fontSize: 12,
  fontWeight: 600,
  bgcolor: '#EBEBEB',
  color: '#636366',
};

// Profile link rows can wrap onto two lines, so they get room above and below
const linkPaperSx = {
  ...menuPaperSx,
  '& .MuiAutocomplete-listbox .MuiAutocomplete-option': {
    ...menuPaperSx['& .MuiAutocomplete-listbox .MuiAutocomplete-option'],
    py: 0.75,
  },
  '& .MuiAutocomplete-listbox > li + li': { mt: 0.5 },
};

const linkMenuSx = {
  ...selectMenuProps.PaperProps.sx,
  '& .MuiMenuItem-root': { ...selectMenuProps.PaperProps.sx['& .MuiMenuItem-root'], py: 0.75 },
};

const ellipsisSx = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const emailSx = {
  ...ellipsisSx,
  fontSize: 12,
  lineHeight: '16px',
  fontWeight: 400,
  color: '#8E8E93',
};

export function PlatformCreatorModal({
  open,
  onClose,
  campaign,
  pitches,
  onUpdated,
  scrapeEnabled,
}) {
  const { data, isLoading } = useGetAllCreators();
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useAuthContext();

  // Admins on client campaigns choose between direct approval and client review;
  // clients (and no-client campaigns) get the single default action
  const showShortlistActionChoice =
    user?.role !== 'client' && campaign?.submissionVersion === 'v4' && campaignHasClient(campaign);
  const { guard, dialogProps: noClientDialogProps } = useNoClientGuard(campaign);
  /**
   * Rows live in the shared creator-row machine, the same one the guest modal
   * uses. It brings link debounce, the Apify fetch, polling, cancel, session
   * recovery and reset-on-open, so none of that is written twice.
   */
  const skipDraftRow = useCallback((row) => rowUsesMediaKit(row), []);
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

  /**
   * The row shape this modal renders.
   *
   * `platform` stays URL-derived. `selectedPlatform` records the admin's source
   * choice. `hasMediaKit` is derived from that explicit choice.
   */
  const creatorRows = useMemo(
    () =>
      rowState.rows.map((row) => ({
        ...row,
        selectedPlatform: row.selectedPlatform ?? '',
        hasMediaKit: rowUsesMediaKit(row),
      })),
    [rowState.rows]
  );

  const [submitting, setSubmitting] = useState(false);
  const [breakdownRowId, setBreakdownRowId] = useState(null);
  const breakdownRow = creatorRows.find((row) => row.id === breakdownRowId);

  const shortlistedCreators = campaign?.shortlisted || [];
  const shortlistedIds = new Set(shortlistedCreators.map((c) => c.userId));

  // Also exclude creators with existing pitches (any status means they're already in the workflow)
  // This includes SENT_TO_CLIENT (V4 admin approved), PENDING_REVIEW (applied), APPROVED, etc.
  const pitchUserIds = new Set((pitches || []).filter((p) => p.userId).map((p) => p.userId));

  const isInMasterList = (creator) =>
    shortlistedIds.has(creator?.id) || pitchUserIds.has(creator?.id);

  // Creators already in the master list stay as options so a search finds them,
  // but they're disabled and labelled. Creators picked in other rows are hidden.
  const getFilteredOptions = (currentRowId) => {
    const selectedInOtherRows = creatorRows
      .filter((row) => row.id !== currentRowId && row.creator)
      .map((row) => row.creator.id);

    return (data || [])
      .filter((item) => item.status === 'active' && item?.creator?.isFormCompleted)
      .filter((item) => !selectedInOtherRows.includes(item.id));
  };

  // Add a new creator row. The machine caps this at MAX_ROWS, which is 3.
  const handleAddCreatorRow = () => dispatch({ type: ACTIONS.ADD_ROW });

  // Remove the last creator row (min 1). `removeRow` also cancels any fetch
  // that row had running and forgets its session-storage entry.
  const handleRemoveCreatorRow = () => {
    if (creatorRows.length > 1) {
      removeRow(creatorRows[creatorRows.length - 1].id);
    }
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

    setCreator(rowId, selectedCreator, {
      selectedPlatform: selectedPlatform || null,
      // A saved link leaves sourceMode empty, so the source effect below loads
      // it into the Profile Link field.
      sourceMode:
        scrapeEnabled && !hasStoredLink ? (hasSelectedMediaKit ? 'connected' : 'manual') : null,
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
      setSource(rowId, {
        selectedPlatform: platform,
        sourceMode: connected ? 'connected' : storedLink ? 'stored' : 'manual',
        profileLink: connected ? '' : storedLink,
        platform: connected ? platform : null,
        // Both helpers are per platform, so a saved manual value is never stale.
        followerCount: getPlatformFollowerCount(row.creator, platform) || '',
        engagementRate: getPlatformEngagementRate(row.creator, platform) ?? '',
      });
    },
    [creatorRows, setSource]
  );

  /** Opt in to a scrape of the profile link, for example when the media kit is stale. */
  const handleUseProfileLink = useCallback(
    (rowId) => {
      const row = creatorRows.find((entry) => entry.id === rowId);
      if (!row?.creator || !row.selectedPlatform) return;

      const storedLink = getStoredProfileLink(row.creator, row.selectedPlatform);
      setSource(rowId, {
        selectedPlatform: row.selectedPlatform,
        sourceMode: storedLink ? 'stored' : 'manual',
        profileLink: storedLink,
        platform: null,
        followerCount: '',
        engagementRate: '',
      });
    },
    [creatorRows, setSource]
  );

  /**
   * A typed link names its own platform. When it is not the selected one,
   * switch the row to that platform so the icon and the link check follow it.
   */
  const handleManualLinkInput = useCallback(
    (rowId, value) => {
      const row = creatorRows.find((entry) => entry.id === rowId);
      const detected = validateProfileLink(value);
      if (!row?.creator || !detected.ok || detected.profile.platform === row.selectedPlatform) {
        setLink(rowId, value);
        return;
      }

      const { platform } = detected.profile;
      // A connected account on that platform is the source. It has no link.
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

  /**
   * Change the platform on a row.
   *
   * The subtle rule, unchanged: a follower count that came from the previous
   * platform's media kit is stale on the new one and is cleared. A number the
   * admin typed is not stale and is kept.
   */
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
    const nextFollowerCount = row.creator
      ? hasMediaKit
        ? resolvedFollowerCount || ''
        : resolvedFollowerCount > 0
          ? resolvedFollowerCount
          : isUsingPreviousPlatformStoredValue
            ? ''
            : row.followerCount
      : '';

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

  // Update follower count for a specific row (only for manual entry)
  const handleFollowerCountChange = (rowId, value) => {
    const row = creatorRows.find((r) => r.id === rowId);
    if (!row || row.hasMediaKit) return;
    dispatch({ type: ACTIONS.EDIT_FIELD, rowId, field: 'followerCount', value });
  };

  // Update admin comments for a specific row
  const handleAdminCommentsChange = (rowId, value) => {
    dispatch({ type: ACTIONS.SET_COMMENTS, rowId, value });
  };

  // Get valid creators from rows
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

  // Do not RESET the machine here. A reset while `open` is still true would
  // persist an empty draft and wipe the scrape the close is meant to keep.
  // The hook hydrates or resets on the next open.
  const resetLocalState = () => {
    setSubmitting(false);
    setBreakdownRowId(null);
  };

  const handleCloseAll = () => {
    resetLocalState();
    onClose?.();
  };

  // action: 'approve' = admin approval is final even with a client attached;
  // 'send_to_client' = route through client review; undefined = derived from client presence
  const handleSubmit = async (action) => {
    const explicitAction = action === 'approve' || action === 'send_to_client' ? action : undefined;

    // Get valid rows (with creator selected)
    const validRows = creatorRows.filter((row) => row.creator !== null);
    if (!validRows.length || !campaign?.id) return;
    if (
      validRows.some(
        (row) =>
          row.saveError &&
          !(row.saveError.code === 'FALLBACK_NOT_ALLOWED' && isManualPlatformMetricsRow(row))
      )
    ) {
      return;
    }

    // Validate follower counts - max 2 billion (the database stores them as INT)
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

    // No client attached means this shortlist is a final approval — confirm first when the
    // client-campaign toggle looks forgotten
    guard(() => submitShortlist(validRows, explicitAction), validRows.length);
  };

  const submitShortlist = async (validRows, explicitAction) => {
    try {
      setSubmitting(true);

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
            // A manual link is saved to the creator's account. It is sent apart
            // from `profileLink`, which the server treats as a scrape claim.
            ...(isManualEntry && row.profileLink?.trim()
              ? { manualProfileLink: row.profileLink.trim() }
              : {}),
            // Only an automatic scrape carries link evidence. A failed row
            // becomes manual when an admin types a metric, so stale or partial
            // extraction evidence cannot leak into its save request.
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
        return;
      }

      enqueueSnackbar(
        validRows.length > 1
          ? 'Creators shortlisted successfully.'
          : 'Creator shortlisted successfully.',
        { variant: 'success' }
      );

      completeSuccessfulSave();
      onUpdated?.();
      handleCloseAll();
    } catch (error) {
      console.error('Error shortlisting creators:', error);
      const body = normalizeSaveErrorBody(error);
      const saveResult = getPlatformSaveResult(validRows, body);
      if (saveResult) {
        applySaveResult(saveResult);
        enqueueSnackbar(saveResult.error, { variant: 'error' });
        if (saveResult.acceptedRowIds.length > 0) onUpdated?.();
        return;
      }
      enqueueSnackbar(body?.message || 'Failed to shortlist creators.', {
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const showProfileLinkHint =
    scrapeEnabled &&
    creatorRows.some(
      (row) => row.creator && !row.hasMediaKit && !isRecentViewsPlatform(row.selectedPlatform)
    );

  return (
    <>
      {/* MAIN SELECT DIALOG */}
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
              Add Platform Creators
            </Typography>
            {/* The Profile Link field only appears for a selected creator with
                no connected media kit, so this hint follows the same rule. */}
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
          <IconButton onClick={handleCloseAll} size="small" sx={{ color: '#636366' }}>
            <Iconify icon="mdi:close" width={24} />
          </IconButton>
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
                    initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                    animate={{
                      opacity: 1,
                      height: 'auto',
                      marginBottom: 16,
                      transition: {
                        height: { duration: 0.3, ease: 'easeOut' },
                        opacity: { duration: 0.2, delay: 0.1 },
                      },
                    }}
                    exit={{
                      opacity: 0,
                      height: 0,
                      marginBottom: 0,
                      transition: {
                        height: { duration: 0.25, ease: 'easeIn' },
                        opacity: { duration: 0.15 },
                      },
                    }}
                    sx={{
                      borderBottom: '1px solid #e7e7e7',
                      pb: 2,
                      overflow: 'hidden',
                    }}
                  >
                    {/* Single Row: Creator Autocomplete + Conditional Follower Count + CS Comments */}
                    <ScrapeRevealGate
                      loading={Boolean(scrapeEnabled && SCRAPE_FETCHING.includes(row.status))}
                    >
                      {(reveal) => (
                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                          {/* Creator Autocomplete.
                          Every other field in the row is hidden until a creator
                          is picked, so before that this is the only thing there
                          and it stretches. Once picked, it settles to the 210px
                          the handoff gives it and the rest of the row appears
                          beside it. */}
                          <Box
                            sx={{
                              flexShrink: 0,
                              flexGrow: row.creator ? 0 : 1,
                              width: row.creator ? { xs: '100%', md: 210 } : '100%',
                            }}
                          >
                            <FieldLabel text="Select Creators to add" />
                            <Autocomplete
                              ListboxComponent={ListboxComponent}
                              disableListWrap
                              value={row.creator}
                              onChange={(e, val) => handleCreatorRowChange(row.id, val)}
                              options={getFilteredOptions(row.id)}
                              getOptionLabel={(option) => option?.name || ''}
                              getOptionDisabled={isInMasterList}
                              filterOptions={(options, state) => {
                                // Without a search, only list creators that can be added
                                if (!state.inputValue) {
                                  return options.filter((option) => !isInMasterList(option));
                                }
                                const query = state.inputValue.toLowerCase();

                                return options
                                  .map((option) => {
                                    const name = (option?.name || '').toLowerCase();
                                    const email = (option?.email || '').toLowerCase();

                                    let score = -1;
                                    if (name.startsWith(query)) score = 3;
                                    else if (name.includes(query)) score = 2;
                                    else if (email.startsWith(query)) score = 1;
                                    else if (email.includes(query)) score = 0;

                                    return { option, score, name, taken: isInMasterList(option) };
                                  })
                                  .filter((item) => item.score >= 0)
                                  .sort(
                                    (a, b) =>
                                      b.score - a.score ||
                                      a.taken - b.taken ||
                                      a.name.localeCompare(b.name)
                                  )
                                  .map((item) => item.option);
                              }}
                              isOptionEqualToValue={(option, value) => option?.id === value?.id}
                              disableClearable={!!row.creator}
                              popupIcon={
                                <Iconify
                                  icon="eva:chevron-down-fill"
                                  width={20}
                                  sx={{ color: '#231F20' }}
                                />
                              }
                              renderInput={(params) => (
                                <TextField
                                  {...params}
                                  placeholder={row.creator ? '' : 'Search creator...'}
                                  sx={{
                                    /**
                                     * Match the 46px of every other field in the row.
                                     *
                                     * Autocomplete adds its own padding through
                                     * `.MuiAutocomplete-inputRoot`, which out-weighs
                                     * a plain `.MuiOutlinedInput-root` rule, so the
                                     * selected-creator chip pushed this to 54 and
                                     * left the field standing taller than the rest.
                                     * Both selectors are set, and the padding is
                                     * zeroed rather than only the height capped.
                                     */
                                    // `&&&` on purpose. Autocomplete sets its own
                                    // vertical padding at
                                    // `.MuiAutocomplete-root .MuiOutlinedInput-root.MuiInputBase-sizeSmall`,
                                    // which is three classes. A normal `& .MuiOutlinedInput-root`
                                    // rule is two and silently loses, which is why
                                    // the height was set but never took.
                                    '&&& .MuiOutlinedInput-root': {
                                      bgcolor: '#fff',
                                      height: FIELD_HEIGHT,
                                      minHeight: FIELD_HEIGHT,
                                      paddingTop: 0,
                                      paddingBottom: 0,
                                      flexWrap: 'nowrap',
                                      borderRadius: 1,
                                    },
                                    '&&& .MuiOutlinedInput-input': {
                                      display: row.creator ? 'none' : 'block',
                                      paddingTop: 0,
                                      paddingBottom: 0,
                                    },
                                  }}
                                  InputProps={{
                                    ...params.InputProps,
                                    startAdornment: row.creator ? (
                                      <Box
                                        sx={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          height: CHIP_HEIGHT,
                                          flexShrink: 0,
                                          bgcolor: '#fff',
                                          color: '#231F20',
                                          border: '1px solid #EBEBEB',
                                          // The handoff draws the bottom edge as an
                                          // inset shadow, so it adds no height.
                                          boxShadow: 'inset 0px -3px 0px #E7E7E7',
                                          borderRadius: '6px',
                                          pl: '8px',
                                          pr: '6px',
                                          fontWeight: 500,
                                          fontSize: '13px',
                                          lineHeight: '18px',
                                          gap: '6px',
                                          maxWidth: 170,
                                        }}
                                      >
                                        <Avatar
                                          src={row.creator?.photoURL}
                                          sx={{
                                            width: CHIP_HEIGHT - 12,
                                            height: CHIP_HEIGHT - 12,
                                            fontSize: '0.6875rem',
                                            bgcolor: '#e0e0e0',
                                            flexShrink: 0,
                                          }}
                                        >
                                          {row.creator?.name?.charAt(0)}
                                        </Avatar>
                                        <Box
                                          component="span"
                                          sx={{
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                          {row.creator.name}
                                        </Box>
                                        <IconButton
                                          size="small"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleCreatorRowChange(row.id, null);
                                          }}
                                          sx={{ p: 0, flexShrink: 0 }}
                                        >
                                          <Iconify
                                            icon="mdi:close"
                                            width={16}
                                            sx={{ color: '#636366' }}
                                          />
                                        </IconButton>
                                      </Box>
                                    ) : null,
                                  }}
                                />
                              )}
                              slotProps={{
                                paper: { sx: creatorPaperSx },
                                popper: { placement: 'bottom-start', sx: { minWidth: 300 } },
                              }}
                              renderOption={({ key, ...optionProps }, option) => (
                                <li key={key} {...optionProps}>
                                  <Avatar src={option?.photoURL} sx={creatorAvatarSx}>
                                    {option?.name?.charAt(0)}
                                  </Avatar>
                                  <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Box sx={{ ...ellipsisSx, lineHeight: '20px' }}>
                                      {option?.name}
                                    </Box>
                                    <Box className="option-description" sx={emailSx}>
                                      {option?.email}
                                    </Box>
                                  </Box>
                                  {isInMasterList(option) && (
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        flexShrink: 0,
                                        px: 1,
                                        py: 0.25,
                                        borderRadius: 0.75,
                                        bgcolor: '#F4F4F4',
                                        color: '#636366',
                                        fontWeight: 500,
                                      }}
                                    >
                                      Already in Creator Master List
                                    </Typography>
                                  )}
                                </li>
                              )}
                            />
                          </Box>

                          {scrapeEnabled && row.creator && (
                            <Box sx={{ flexShrink: 0, width: { xs: '100%', md: 240 } }}>
                              <FieldLabel text="Profile Link" />
                              {row.sourceMode === 'manual' ? (
                                <Autocomplete
                                  freeSolo
                                  disableClearable
                                  forcePopupIcon
                                  options={PLATFORM_LIST}
                                  value={
                                    PLATFORM_LIST.find(
                                      (option) => option.value === row.selectedPlatform
                                    ) || null
                                  }
                                  inputValue={row.profileLink}
                                  filterOptions={(options) => options}
                                  isOptionEqualToValue={(option, value) =>
                                    option.value === value.value
                                  }
                                  getOptionLabel={(option) =>
                                    typeof option === 'string' ? option : option.label
                                  }
                                  onChange={(_, option) => {
                                    if (option?.value) handleSourceChange(row.id, option.value);
                                  }}
                                  onInputChange={(_, value, reason) => {
                                    if (reason === 'input') handleManualLinkInput(row.id, value);
                                  }}
                                  popupIcon={
                                    <Iconify icon="eva:arrow-ios-downward-fill" width={18} />
                                  }
                                  renderOption={({ key, ...optionProps }, option) => {
                                    const storedLink = getStoredProfileLink(
                                      row.creator,
                                      option.value
                                    );
                                    return (
                                      <Box
                                        key={key}
                                        component="li"
                                        {...optionProps}
                                        aria-label={`${option.label} ${
                                          storedLink || 'Enter profile link'
                                        }`}
                                      >
                                        {renderProfileSourceOption(row.creator, option)}
                                      </Box>
                                    );
                                  }}
                                  renderInput={(params) => {
                                    const selected = PLATFORM_LIST.find(
                                      (option) => option.value === row.selectedPlatform
                                    );
                                    return (
                                      <TextField
                                        {...params}
                                        placeholder="Enter profile link"
                                        error={Boolean(row.linkError || row.error || row.saveError)}
                                        helperText={
                                          row.linkError?.message ||
                                          getSourceFeedback(row) ||
                                          undefined
                                        }
                                        inputProps={{
                                          ...params.inputProps,
                                          'aria-label': `${row.creator.name} ${selected?.label} Profile Link`,
                                          'aria-invalid': Boolean(
                                            row.linkError || row.error || row.saveError
                                          ),
                                        }}
                                        InputProps={{
                                          ...params.InputProps,
                                          startAdornment: selected ? (
                                            <InputAdornment position="start">
                                              <Iconify
                                                icon={selected.icon}
                                                width={16}
                                                sx={{ color: selected.color }}
                                              />
                                            </InputAdornment>
                                          ) : null,
                                        }}
                                      />
                                    );
                                  }}
                                  ListboxProps={{ sx: { maxWidth: 'calc(100vw - 32px)' } }}
                                  componentsProps={{
                                    popper: {
                                      placement: 'bottom-start',
                                      sx: {
                                        width: 'min(420px, calc(100vw - 32px)) !important',
                                      },
                                    },
                                    paper: { sx: { ...linkPaperSx, width: '100%' } },
                                  }}
                                  sx={{
                                    '&&& .MuiOutlinedInput-root': {
                                      bgcolor: '#fff',
                                      height: FIELD_HEIGHT,
                                      minHeight: FIELD_HEIGHT,
                                      py: '0 !important',
                                      pr: '36px !important',
                                      borderRadius: 1,
                                    },
                                    '&&& .MuiOutlinedInput-input': {
                                      py: '0 !important',
                                      color: row.linkError ? '#231F20' : '#1340FF',
                                    },
                                    '& .MuiFormHelperText-root': { ml: 0, mt: '4px' },
                                  }}
                                />
                              ) : (
                                <TextField
                                  select
                                  fullWidth
                                  value={row.selectedPlatform}
                                  onChange={(event) =>
                                    handleSourceChange(row.id, event.target.value)
                                  }
                                  error={Boolean(row.error || row.saveError)}
                                  helperText={getSourceFeedback(row) || undefined}
                                  SelectProps={{
                                    displayEmpty: true,
                                    'aria-invalid': Boolean(row.error || row.saveError),
                                    inputProps: {
                                      'aria-label': `${row.creator.name} Profile Link source`,
                                    },
                                    SelectDisplayProps: {
                                      'aria-invalid': Boolean(row.error),
                                    },
                                    renderValue: (value) => {
                                      const selected = PLATFORM_LIST.find(
                                        (option) => option.value === value
                                      );
                                      if (!selected) return 'Select Profile Link';
                                      const currentLink =
                                        row.profileLink ||
                                        getStoredProfileLink(row.creator, selected.value);
                                      return (
                                        <Stack
                                          direction="row"
                                          spacing={0.75}
                                          alignItems="center"
                                          minWidth={0}
                                        >
                                          <Iconify
                                            icon={selected.icon}
                                            width={16}
                                            sx={{ color: selected.color, flexShrink: 0 }}
                                          />
                                          <Tooltip title={currentLink || ''} arrow>
                                            <Typography
                                              component="span"
                                              noWrap
                                              sx={{
                                                minWidth: 0,
                                                fontSize: 14,
                                                color: currentLink ? '#1340FF' : 'text.disabled',
                                              }}
                                            >
                                              {currentLink || 'Enter profile link'}
                                            </Typography>
                                          </Tooltip>
                                        </Stack>
                                      );
                                    },
                                    MenuProps: {
                                      ...selectMenuProps,
                                      anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
                                      transformOrigin: { vertical: 'top', horizontal: 'left' },
                                      PaperProps: {
                                        sx: {
                                          ...linkMenuSx,
                                          width: 'max-content',
                                          minWidth: 240,
                                          maxWidth: 'calc(100vw - 32px)',
                                        },
                                      },
                                      MenuListProps: { sx: { maxWidth: 'calc(100vw - 32px)' } },
                                    },
                                  }}
                                  sx={{
                                    ...FIELD_SX,
                                    '& .MuiFormHelperText-root': { ml: 0, mt: '4px' },
                                  }}
                                >
                                  {PLATFORM_LIST.map((option) => {
                                    const storedLink = getStoredProfileLink(
                                      row.creator,
                                      option.value
                                    );
                                    return (
                                      <MenuItem
                                        key={option.value}
                                        value={option.value}
                                        aria-label={`${option.label} ${
                                          storedLink || 'Enter profile link'
                                        }`}
                                      >
                                        {renderProfileSourceOption(row.creator, option)}
                                      </MenuItem>
                                    );
                                  })}
                                </TextField>
                              )}
                            </Box>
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
                                // `FieldLabel` above is decorative, so the control
                                // itself carries no name. Without this the creator
                                // Autocomplete and this select are both an unnamed
                                // `combobox`, to a screen reader and to a test.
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
                                      // A connected account owns its own rate.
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

                          {/* Follower count: manual entry without media kit; read-only from media kit when connected */}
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
                                    /* Grouped on both paths. 80,141,485 is readable at
                                 a glance; 80141485 has to be counted. The state
                                 keeps plain digits — onChange strips the
                                 separators straight back out — so nothing
                                 downstream ever sees a comma. */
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

                    {scrapeEnabled && getSyncNote(row) && (
                      <MediaKitSyncNote
                        {...getSyncNote(row)}
                        onToggle={() =>
                          row.hasMediaKit
                            ? handleUseProfileLink(row.id)
                            : handleSourceChange(row.id, row.selectedPlatform)
                        }
                      />
                    )}

                    {/* CS Comments sits on its own full-width row, per the
                        handoff. Inline it was the sixth field and got squeezed
                        off the edge. */}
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

              {/* Plus/Minus Buttons */}
              <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
                <Tooltip title="Remove row" arrow>
                  <span>
                    <IconButton
                      aria-label="Remove row"
                      onClick={handleRemoveCreatorRow}
                      disabled={creatorRows.length <= 1}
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
                      disabled={creatorRows.length >= 3}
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

        {/* A plain Stack, not DialogActions.
            DialogActions carries its own margin-left spacing whose selector
            out-weighs an sx override, which indented every stacked button but
            the first. Rather than keep fighting it, this owns the layout
            outright: `gap` spaces on both axes, and `flex: 1` when stacked
            makes the three buttons exactly equal. */}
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
              disabled={
                getValidCreatorsFromRows().length === 0 ||
                hasMissingPlatformSelection ||
                hasPlatformMismatch ||
                hasMissingFollowerCount ||
                hasBlockingSaveError
              }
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
            disabled={
              getValidCreatorsFromRows().length === 0 ||
              hasMissingPlatformSelection ||
              hasPlatformMismatch ||
              hasMissingFollowerCount ||
              hasBlockingSaveError
            }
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

PlatformCreatorModal.propTypes = {
  scrapeEnabled: PropTypes.bool,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  campaign: PropTypes.object,
  pitches: PropTypes.array,
  onUpdated: PropTypes.func,
};

export function NonPlatformCreatorFormDialog({ open, onClose, onUpdated, campaign, campaignId }) {
  const { guard, dialogProps: noClientDialogProps } = useNoClientGuard(campaign);
  const [formValues, setFormValues] = useState({
    creators: [
      {
        id: 1,
        name: '',
        followerCount: '',
        profileLink: '',
        adminComments: '',
        selectedPlatform: 'instagram',
      },
    ],
  });

  const loading = useBoolean();
  const { enqueueSnackbar } = useSnackbar();

  const handleCreatorChange = (index, field) => (event) => {
    const updatedCreators = [...formValues.creators];
    updatedCreators[index][field] = event.target.value;
    setFormValues({ ...formValues, creators: updatedCreators });
  };

  const handleAddCreator = () => {
    if (formValues.creators.length < 3) {
      setFormValues((prev) => ({
        ...prev,
        creators: [
          ...prev.creators,
          {
            id: Date.now(),
            name: '',
            followerCount: '',
            profileLink: '',
            adminComments: '',
            selectedPlatform: 'instagram',
          },
        ],
      }));
    }
  };

  const handleRemoveCreator = () => {
    if (formValues.creators.length > 1) {
      const updated = formValues.creators.slice(0, formValues.creators.length - 1);
      setFormValues({ ...formValues, creators: updated });
    }
  };

  const handleSubmit = async () => {
    // Validate required guest fields before proceeding
    const invalid = formValues.creators.find((c) => !c.name?.trim() || !c.profileLink?.trim());
    if (invalid) {
      enqueueSnackbar('Please fill in Creator Name and Profile Link for all entries.', {
        variant: 'error',
      });
      return;
    }

    if (!campaignId) {
      enqueueSnackbar('Missing campaign information. Please reload and try again.', {
        variant: 'error',
      });
      return;
    }

    // Validate follower counts - max 2 billion (the database stores them as INT)
    const MAX_FOLLOWER_COUNT = 2_000_000_000;
    const invalidFollower = formValues.creators.find((c) => {
      const count = c.followerCount ? parseInt(c.followerCount, 10) : 0;
      return count > MAX_FOLLOWER_COUNT;
    });
    if (invalidFollower) {
      enqueueSnackbar('Follower count is too large. Please enter a valid number.', {
        variant: 'error',
      });
      return;
    }

    const guestCreators = formValues.creators.map((creator) => ({
      name: creator.name.trim(),
      profileLink: creator.profileLink.trim(),
      followerCount: creator.followerCount || undefined,
      selectedPlatform: creator.selectedPlatform || 'instagram',
      adminComments: creator.adminComments?.trim() || undefined,
    }));

    // No client attached means this shortlist is a final approval — confirm first when the
    // client-campaign toggle looks forgotten
    guard(() => submitGuestCreators(guestCreators), guestCreators.length);
  };

  const submitGuestCreators = async (guestCreators) => {
    try {
      loading.onTrue();

      await axiosInstance.post('/api/campaign/v3/shortlistCreator/guest', {
        campaignId,
        guestCreators,
      });

      enqueueSnackbar(
        guestCreators.length > 1
          ? 'Guest creators shortlisted successfully.'
          : 'Guest creator shortlisted successfully.',
        { variant: 'success' }
      );

      onUpdated?.();
      onClose();
      setFormValues({
        creators: [
          {
            id: 1,
            name: '',
            followerCount: '',
            profileLink: '',
            adminComments: '',
            selectedPlatform: 'instagram',
          },
        ],
      });
    } catch (error) {
      console.error('Error adding guest creators:', error);
      enqueueSnackbar(error?.response?.data?.message || 'Failed to add non-platform creator.', {
        variant: 'error',
      });
    } finally {
      loading.onFalse();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="lg"
      PaperProps={{
        sx: {
          borderRadius: 2,
          bgcolor: '#F4F4F4',
          width: { xs: '95%', sm: '90%', md: '900px', lg: '1000px' },
          maxWidth: { xs: '95%', sm: '90%', md: '900px', lg: '1000px' },
        },
      }}
    >
      <DialogTitle
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: { xs: '28px !important', sm: '40px !important' },
          fontWeight: 400,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: 2,
          lineHeight: 1.2,
        }}
      >
        Add Non-Platform Creator
        <IconButton onClick={onClose} size="small">
          <Iconify icon="mdi:close" width={24} />
        </IconButton>
      </DialogTitle>

      <Divider sx={{ borderColor: '#EBEBEB', mx: 3 }} />

      <DialogContent sx={{ pt: 3 }}>
        <AnimatePresence initial={false}>
          {formValues.creators.map((creator, index) => (
            <Box
              key={creator.id}
              component={m.div}
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{
                opacity: 1,
                height: 'auto',
                marginBottom: 16,
                transition: {
                  height: { duration: 0.3, ease: 'easeOut' },
                  opacity: { duration: 0.2, delay: 0.1 },
                },
              }}
              exit={{
                opacity: 0,
                height: 0,
                marginBottom: 0,
                transition: {
                  height: { duration: 0.25, ease: 'easeIn' },
                  opacity: { duration: 0.15 },
                },
              }}
              sx={{
                borderBottom: '1px solid #e7e7e7',
                pb: 2,
                overflow: 'hidden',
              }}
            >
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} mb={2}>
                {/* Creator Name */}
                <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
                  <Typography
                    sx={{
                      mb: 0.5,
                      display: 'block',
                      color: '#636366',
                      fontSize: '14px !important',
                      fontWeight: 600,
                    }}
                  >
                    Creator Name
                  </Typography>
                  <TextField
                    fullWidth
                    placeholder="Creator Name"
                    value={creator.name}
                    onChange={handleCreatorChange(index, 'name')}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: '#fff',
                        minHeight: 48,
                        borderRadius: 1,
                      },
                    }}
                  />
                </Box>

                {/* Platform — same select pattern as Add Platform Creators */}
                <Box
                  sx={{
                    minWidth: { xs: '100%', md: 138 },
                    maxWidth: { xs: '100%', md: 180 },
                  }}
                >
                  <Typography
                    sx={{
                      mb: 0.5,
                      display: 'block',
                      color: '#636366',
                      fontSize: '14px !important',
                      fontWeight: 600,
                    }}
                  >
                    Platform
                  </Typography>
                  <TextField
                    select
                    fullWidth
                    value={creator.selectedPlatform}
                    onChange={handleCreatorChange(index, 'selectedPlatform')}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: '#fff',
                        minHeight: 48,
                        borderRadius: 1,
                      },
                    }}
                  >
                    {PLATFORM_LIST.map((platform) => (
                      <MenuItem key={platform.value} value={platform.value}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Iconify icon={platform.icon} width={16} sx={{ color: platform.color }} />
                          <span>{platform.label}</span>
                        </Stack>
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>

                {/* Follower Count */}
                <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
                  <Typography
                    sx={{
                      mb: 0.5,
                      display: 'block',
                      color: '#636366',
                      fontSize: '14px !important',
                      fontWeight: 600,
                    }}
                  >
                    Follower Count
                  </Typography>
                  <TextField
                    fullWidth
                    placeholder="Follower Count"
                    value={creator.followerCount}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      const updatedCreators = [...formValues.creators];
                      updatedCreators[index].followerCount = val;
                      setFormValues({ ...formValues, creators: updatedCreators });
                    }}
                    inputProps={{
                      inputMode: 'numeric',
                      pattern: '[0-9]*',
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: '#fff',
                        minHeight: 48,
                        borderRadius: 1,
                      },
                    }}
                  />
                </Box>

                {/* Profile Link */}
                <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
                  <Typography
                    sx={{
                      mb: 0.5,
                      display: 'block',
                      color: '#636366',
                      fontSize: '14px !important',
                      fontWeight: 600,
                    }}
                  >
                    Profile Link
                  </Typography>
                  <TextField
                    fullWidth
                    placeholder="Profile Link"
                    value={creator.profileLink}
                    onChange={handleCreatorChange(index, 'profileLink')}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        bgcolor: '#fff',
                        minHeight: 48,
                        borderRadius: 1,
                      },
                    }}
                  />
                </Box>
              </Stack>

              {/* CS Comments - separate row below */}
              <Box sx={{ mt: 2, maxWidth: { md: '75%' } }}>
                <Typography
                  sx={{
                    mb: 0.5,
                    display: 'block',
                    color: '#636366',
                    fontSize: '14px !important',
                    fontWeight: 600,
                  }}
                >
                  CS Comments (Optional)
                </Typography>
                <TextField
                  fullWidth
                  placeholder="Input comments about the creator that your clients might find helpful"
                  value={creator.adminComments}
                  onChange={handleCreatorChange(index, 'adminComments')}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      bgcolor: '#fff',
                      minHeight: 48,
                      borderRadius: 1,
                    },
                  }}
                />
              </Box>
            </Box>
          ))}
        </AnimatePresence>

        {/* Plus/Minus Buttons */}
        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
          <Tooltip title="Remove row" arrow>
            <span>
              <IconButton
                onClick={handleRemoveCreator}
                disabled={formValues.creators.length <= 1}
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
                onClick={handleAddCreator}
                disabled={formValues.creators.length >= 3}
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
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button
          onClick={onClose}
          sx={{
            bgcolor: '#FFFFFF',
            border: '1.5px solid #e7e7e7',
            borderBottom: '3px solid #e7e7e7',
            borderRadius: 1.15,
            color: '#1340FF',
            height: 44,
            px: 2.5,
            fontWeight: 600,
            fontSize: '0.85rem',
            textTransform: 'none',
            '&:hover': {
              bgcolor: 'rgba(19, 64, 255, 0.08)',
              border: '1.5px solid #1340FF',
              borderBottom: '3px solid #1340FF',
              color: '#1340FF',
            },
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={loading.value}
          sx={{
            bgcolor: '#203ff5',
            border: '1px solid #203ff5',
            borderBottom: '3px solid #1933cc',
            height: 44,
            color: '#ffffff',
            textTransform: 'none',
            fontWeight: 600,
            px: 3,
            '&:hover': { bgcolor: '#1933cc', opacity: 0.9 },
            '&:disabled': {
              bgcolor: '#e7e7e7',
              color: '#999999',
              border: '1px solid #e7e7e7',
              borderBottom: '3px solid #d1d1d1',
            },
          }}
        >
          {loading.value ? 'Adding...' : 'Add Creator'}
        </Button>
      </DialogActions>

      <NoClientConfirmDialog {...noClientDialogProps} />
    </Dialog>
  );
}

NonPlatformCreatorFormDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onUpdated: PropTypes.func,
  campaign: PropTypes.object,
  campaignId: PropTypes.string,
};

// View-only modal for Non-Platform Creator form values
export function ViewNonPlatformCreatorsModal({
  open,
  onClose,
  creators = [],
  title = 'View Non-Platform Creator',
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      PaperProps={{ sx: { borderRadius: 2 } }}
    >
      <DialogTitle
        sx={{
          fontFamily: (theme) => theme.typography.fontSecondaryFamily,
          '&.MuiTypography-root': { fontSize: 24 },
        }}
      >
        {title}
      </DialogTitle>

      <DialogContent sx={{ bgcolor: '#fff' }}>
        {(creators?.length ? creators : [{}]).map((creator, idx) => (
          <Box
            key={idx}
            sx={{
              borderBottom: '1px solid #e7e7e7',
              pb: 2,
              mb: 2,
            }}
          >
            <Box display="flex" gap={2} mb={2}>
              {/* Creator Name */}
              <Box flex={1}>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                  Creator Name
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.primary' }}>
                  {creator?.name || '—'}
                </Typography>
              </Box>

              {/* Follower Count */}
              <Box flex={1}>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                  Follower Count
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.primary' }}>
                  {creator?.followerCount || '—'}
                </Typography>
              </Box>

              {/* Platform */}
              <Box flex={1}>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                  Platform
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: 'text.primary', textTransform: 'capitalize' }}
                >
                  {creator?.selectedPlatform || '—'}
                </Typography>
              </Box>

              {/* Profile Link */}
              <Box flex={1}>
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                  Profile Link
                </Typography>
                {creator?.profileLink ? (
                  <Typography
                    variant="body2"
                    sx={{ color: '#1340FF', textDecoration: 'underline', wordBreak: 'break-all' }}
                    component="a"
                    href={creator.profileLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {creator.profileLink}
                  </Typography>
                ) : (
                  <Typography variant="body2">—</Typography>
                )}
              </Box>
            </Box>

            {/* CS Comments */}
            <Box>
              <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, mb: 0.5 }}>
                CS Comments (Optional)
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
                {creator?.adminComments || '—'}
              </Typography>
            </Box>
          </Box>
        ))}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3 }}>
        <Button
          onClick={onClose}
          sx={{
            color: '#203ff5',
            fontWeight: 600,
            textTransform: 'none',
            '&:hover': { bgcolor: 'rgba(32,63,245,0.08)' },
          }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ViewNonPlatformCreatorsModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  creators: PropTypes.array,
  title: PropTypes.string,
};

export default CampaignV3Pitches;

CampaignV3Pitches.propTypes = {
  pitches: PropTypes.array,
  campaign: PropTypes.object,
  onUpdate: PropTypes.func,
  isDisabled: PropTypes.bool,
};
