/* eslint-disable no-nested-ternary */
import PropTypes from 'prop-types';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig, AnimatePresence } from 'framer-motion';
import React, { useRef, useMemo, useState, useEffect } from 'react';

import {
  Box,
  Menu,
  Stack,
  Table,
  Dialog,
  Button,
  MenuItem,
  TableBody,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  TableContainer,
  InputAdornment,
} from '@mui/material';

import { useResponsive } from 'src/hooks/use-responsive';
import useGetActiveCreditTiers from 'src/hooks/use-get-active-credit-tiers';

import { useAuthContext } from 'src/auth/hooks';
import { OUTREACH_STATUS_OPTIONS } from 'src/contants/outreach';
import useSocketContext from 'src/socket/hooks/useSocketContext';

import Iconify from 'src/components/iconify';
import EmptyContent from 'src/components/empty-content/empty-content';

import PitchRow from './v3-pitch-row';
import V3PitchModal from './v3-pitch-modal';
import usePitchSocket from './use-pitch-socket';
import PlatformFilter from './components/platform-filter';
import useCreatorNotes from './creator-notes/use-creator-notes';
import AddCreatorsDialog from './add-creators/AddCreatorsDialog';
import CreatorNotesDrawer from './creator-notes/creator-notes-drawer';
import { getFilterPillSx, FilterPillEndIcons } from './components/filter-pill';
import { resolveRowTier, resolveRowMetrics } from './resolve-pitch-platform-stats';
import useGuestMetricsDecision from './guest-extraction/use-guest-metrics-decision';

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
    setPlatformCreatorOpen(true);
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

      <AddCreatorsDialog
        open={platformCreatorOpen}
        onClose={() => setPlatformCreatorOpen(false)}
        campaign={campaign}
        pitches={pitches}
        scrapeEnabled={guestMetricsEnabled}
        allowGuests
        onUpdated={() => {
          onUpdate?.();
        }}
      />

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
