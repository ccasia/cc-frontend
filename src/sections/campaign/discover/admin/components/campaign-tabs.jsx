import PropTypes from 'prop-types';
import { m, useScroll, useMotionValueEvent } from 'framer-motion';
import React, { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import { Box, Stack, Button, Divider, useTheme } from '@mui/material';

import { useResponsive } from 'src/hooks/use-responsive';
import useGetInvoicesByCampId from 'src/hooks/use-get-invoices-by-campId';
import { useGetAgreements } from 'src/hooks/agreement/use-get-agreements';

import { bgBlur } from 'src/theme/css';
import { useAuthContext } from 'src/auth/hooks';
import { useMainContext } from 'src/layouts/dashboard/hooks/dsahboard-context';

import { markPageEnter } from 'src/components/page-enter';

import { useTabs, setCurrentTab } from '../store/use-tabs';
import CampaignTabIndicator from './campaign-tab-indicator';
import { readCampaignCache, writeCampaignCache } from './campaign-cache';

const clientAllowedTabs = [
  'overview',
  'campaign-content',
  'creator-master-list',
  'deliverables',
  'submissions-v4',
  'analytics',
  'logistics', // allow client to access Logistics tab
  'faq',
];

const demoAllowedTabs = [
  'overview',
  'campaign-content',
  'creator-master-list',
  'submissions-v4',
  'analytics',
  'logistics',
  'faq',
];

const getAllowedTabs = (submissionVersion) => {
  if (submissionVersion === 'v4') {
    return clientAllowedTabs.filter((tab) => tab !== 'deliverables');
  }
  return clientAllowedTabs.filter((tab) => tab !== 'submissions-v4');
};

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const withCount = (label, count) => (count == null ? label : `${label} (${count})`);

const getAgreementsCount = (submissions, agreements, pitches, shortlisted) => {
  // Get approved pitch user IDs
  const approvedPitchUserIds = new Set(
    (pitches || [])
      .filter(
        (pitch) =>
          (pitch?.status === 'APPROVED' ||
            pitch?.status === 'AGREEMENT_SUBMITTED' ||
            pitch?.status === 'AGREEMENT_PENDING') &&
          pitch?.userId
      )
      .map((pitch) => pitch.userId)
  );

  // Get shortlisted user IDs (for backwards compatibility) — only those without a pitch.
  // V4 caveat: a ShortListedCreator row can exist BEFORE client approval (e.g. after admin
  // uses Link Creator on a SENT_TO_CLIENT pitch); the pitch's approval gate is the source
  // of truth when both exist.
  const allPitchUserIds = new Set((pitches || []).map((pitch) => pitch?.userId).filter(Boolean));
  const shortlistedUserIds = new Set(
    (shortlisted || [])
      .filter((s) => s?.userId && !allPitchUserIds.has(s.userId))
      .map((s) => s.userId)
  );

  // Combine both sets for total agreements
  const totalAgreementsUserIds = new Set([...approvedPitchUserIds, ...shortlistedUserIds]);

  const totalAgreements = (agreements || []).filter((a) => {
    if (!totalAgreementsUserIds.has(a.userId)) return false;
    const isUnlinkedGuest = a?.user?.creator?.isGuest === true;
    if (!isUnlinkedGuest) return true;
    const hasSubmission = (submissions || []).some((s) => s.userId === a.userId);
    return hasSubmission;
  }).length;

  return totalAgreements;
};

const CampaignTabs = ({
  campaign,
  campaignId,
  isDemo,
  publicReadonly,
  forcedTab,
  variant = 'default',
  onTabIntent,
}) => {
  const compact = variant === 'compact';
  const { user } = useAuthContext();
  // Public pages (e.g. client approval) render this outside the dashboard layout, so the context can be missing
  const mainRef = useMainContext()?.mainRef;
  const theme = useTheme();
  const underlineColor = compact ? theme.palette.text.primary : '#1340ff';

  const lgUp = useResponsive('up', 'lg');

  const [isOffset, setIsOffset] = useState();
  const currentTab = useTabs((state) => state.currentTab);

  const tabsContainerRef = useRef(null);

  const { campaigns: campaignInvoices, isLoading: invoicesLoading } = useGetInvoicesByCampId(
    isDemo ? null : campaign?.id
  );
  const { data: campaignAgreements } = useGetAgreements(isDemo ? null : campaign?.id);

  const isClient =
    publicReadonly || isDemo || user?.role === 'client' || user?.admin?.role?.name === 'Client';

  const getClientAllowedTabs = useCallback(
    () => (isDemo ? demoAllowedTabs : getAllowedTabs(campaign?.submissionVersion)),
    [isDemo, campaign?.submissionVersion]
  );

  const handleChangeTab = useCallback(
    (event, newValue, direction) => {
      const allowed = getClientAllowedTabs();
      if (isClient && !allowed.includes(newValue)) {
        return;
      }
      if (direction) markPageEnter(direction, 'tab');
      localStorage.setItem('campaigndetail', newValue);
      setCurrentTab(newValue);
    },
    [isClient, getClientAllowedTabs]
  );

  const agreementSubmissions = useMemo(
    () => campaign?.submission?.filter((s) => s.submissionType?.type === 'AGREEMENT_FORM'),
    [campaign?.submission]
  );

  // Counts show the last known numbers on refresh and update in place when fresh data arrives.
  const cachedCounts = useMemo(() => readCampaignCache(campaignId), [campaignId]);
  const agreementCount = useMemo(
    () =>
      campaign && campaignAgreements
        ? getAgreementsCount(
            agreementSubmissions,
            campaignAgreements,
            campaign.pitch,
            campaign.shortlisted
          )
        : null,
    [campaign, campaignAgreements, agreementSubmissions]
  );
  const counts = {
    pitch: campaign ? campaign.pitch?.length || 0 : cachedCounts.pitchCount,
    agreement: agreementCount ?? cachedCounts.agreementCount,
    invoice:
      campaign && !invoicesLoading ? campaignInvoices?.length || 0 : cachedCounts.invoiceCount,
  };

  useEffect(() => {
    if (isDemo || !campaign?.id) return;
    writeCampaignCache(campaign.id, {
      pitchCount: counts.pitch,
      agreementCount: counts.agreement,
      invoiceCount: counts.invoice,
    });
  }, [isDemo, campaign?.id, counts.pitch, counts.agreement, counts.invoice]);

  const stickyRef = useRef(null);
  const [isStuck, setIsStuck] = useState(false);
  const { scrollY } = useScroll({ container: mainRef });

  useMotionValueEvent(scrollY, 'change', (cur) => {
    setIsStuck(cur > 100);
  });

  useEffect(() => {
    const container = tabsContainerRef.current;
    if (!container) return () => {};

    const handleWheel = (e) => {
      if (container.scrollWidth > container.clientWidth) {
        // Check if it's a horizontal scroll attempt (touchpad horizontal swipe)
        // or if deltaX is significant, let it scroll naturally
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          // Horizontal scroll - let it work naturally
          return;
        }

        // For vertical scroll (mouse wheel), convert to horizontal
        e.preventDefault();
        container.scrollLeft += e.deltaY;
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    if (!tabsContainerRef.current) return;
    const container = tabsContainerRef.current;

    const handleScroll = (e) => {
      setIsOffset(() => ({
        left: e.target.scrollLeft > 5,
        right: e.target.scrollLeft + e.target.clientWidth + 0.5 < e.target.scrollWidth,
      }));
    };

    container.addEventListener('scroll', handleScroll);

    // eslint-disable-next-line consistent-return
    return () => {
      container.removeEventListener('scroll', handleScroll);
    };
  }, [tabsContainerRef]);

  // The sheet used to be its own tab; send anyone with it persisted to the merged master list.
  useEffect(() => {
    if (currentTab !== 'masterlist-sheet') return;
    const next = isClient ? 'creator-master-list' : 'pitch';
    setCurrentTab(next);
    localStorage.setItem('campaigndetail', next);
  }, [currentTab, isClient]);

  // Check if current tab is valid for client users
  useEffect(() => {
    const allowed = getClientAllowedTabs();
    // 'masterlist-sheet' is redirected above; don't also bounce it to Overview
    if (isClient && currentTab !== 'masterlist-sheet' && !allowed.includes(currentTab)) {
      setCurrentTab('overview');
      localStorage.setItem('campaigndetail', 'overview');
    }
  }, [currentTab, isClient, getClientAllowedTabs]);

  // Approval public page can force a specific readonly background tab.
  useEffect(() => {
    if (!forcedTab) return;
    const allowed = getClientAllowedTabs();
    if (isClient && !allowed.includes(forcedTab)) return;
    setCurrentTab(forcedTab);
  }, [forcedTab, isClient, getClientAllowedTabs]);

  // Allow children to request tab switching via a window event
  useEffect(() => {
    const handleSwitchTab = (e) => {
      const targetTab = e?.detail;
      if (typeof targetTab !== 'string') return;
      const allowed = getClientAllowedTabs();
      if (isClient && !allowed.includes(targetTab)) return;
      localStorage.setItem('campaigndetail', targetTab);
      setCurrentTab(targetTab);
    };
    window.addEventListener('switchCampaignTab', handleSwitchTab);
    return () => window.removeEventListener('switchCampaignTab', handleSwitchTab);
  }, [isClient, getClientAllowedTabs]);

  // Arrow keys move between tabs without the slide animation.
  const handleTabKeyDown = (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const buttons = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
    const from = buttons.indexOf(document.activeElement);
    if (from === -1) return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = buttons[(from + step + buttons.length) % buttons.length];
    handleChangeTab(null, next.dataset.bootTab);
    next.focus();
  };

  return (
    <Box
      ref={stickyRef}
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: theme.zIndex.appBar - 1,
        border: compact && !isStuck ? 0 : 1,
        borderColor: 'transparent',
        borderRadius: 2,
        transition: theme.transitions.create(['background-color', 'border-color', 'box-shadow']),
        ...(isStuck && {
          ...bgBlur({ color: theme.palette.background.paper }),
          borderColor: 'divider',
          boxShadow: theme.customShadows?.z8,
        }),
      }}
    >
      <Box
        sx={{
          mt: isStuck || compact ? 0 : 2,
          mb: isStuck || compact ? 0 : 2.5,
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            display: !isOffset?.left && 'none',
            left: 0,
            top: 0,
            bottom: 0,
            width: 32,
            background: 'linear-gradient(to right, white, transparent)',
            zIndex: 1,
            pointerEvents: 'none',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            display: !isOffset?.right && 'none',
            right: 0,
            top: 0,
            bottom: 0,
            width: 32,
            background: 'linear-gradient(to left, white, transparent)',
            zIndex: 1,
            pointerEvents: 'none',
          },
        }}
        overflow="hidden"
      >
        {!compact && (
          <Divider
            sx={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: 1,
              opacity: isStuck ? 0 : 1,
              transition: theme.transitions.create(['opacity']),
            }}
          />
        )}
        <Stack
          ref={tabsContainerRef}
          direction="row"
          spacing={2}
          sx={{
            width: 1,
            overflowX: 'scroll',
            overflowY: 'hidden',
            scrollbarWidth: 'none',
            // Drawn on the row itself so the active underline lands exactly on the line.
            ...(compact && !isStuck && { boxShadow: `inset 0 -1px 0 ${theme.palette.divider}` }),
            '&::-webkit-scrollbar': {
              display: 'none',
            },
          }}
        >
          {/* Auto margins centre the tabs; layout animates the slide since margins can't transition. */}
          <Stack
            component={m.div}
            layout="position"
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            direction="row"
            justifyContent="space-between"
            data-boot-tabs="overview"
            role="tablist"
            onKeyDown={handleTabKeyDown}
            sx={{
              position: 'relative',
              width: 'max-content',
              mx: isStuck ? 'auto' : 0,
            }}
          >
            {(user?.role === 'client' || isDemo
              ? // Client user tabs (no Pitches tab)
                [
                  { label: 'Overview', value: 'overview' },
                  { label: 'Campaign Details', value: 'campaign-content' },
                  { label: 'Creator Master List', value: 'creator-master-list' },
                  ...(!campaign || campaign.submissionVersion === 'v4'
                    ? [{ label: 'Creator Submissions', value: 'submissions-v4' }]
                    : [{ label: 'Creator Deliverables', value: 'deliverables' }]),
                  { label: 'Campaign Analytics', value: 'analytics' },
                  campaign?.logisticsType && campaign.logisticsType !== ''
                    ? {
                        label: 'Logistics',
                        value: 'logistics',
                      }
                    : null,

                  { label: 'FAQ', value: 'faq' },
                ]
              : // Admin/other user tabs
                [
                  { label: 'Overview', value: 'overview' },
                  { label: 'Campaign Details', value: 'campaign-content' },
                  {
                    label: withCount('Creator Master List', counts.pitch),
                    value: 'pitch',
                  },
                  {
                    label: withCount('Agreements', counts.agreement),
                    value: 'agreement',
                  },
                  ...(!campaign || campaign.submissionVersion === 'v4'
                    ? [
                        {
                          label: 'Creator Submissions',
                          value: 'submissions-v4',
                        },
                      ]
                    : [
                        {
                          label: 'Creator Deliverables',
                          value: 'deliverables',
                        },
                      ]),
                  {
                    label: 'Campaign Analytics',
                    value: 'analytics',
                  },
                  {
                    label: withCount('Invoices', counts.invoice),
                    value: 'invoices',
                  },
                  campaign?.logisticsType && campaign.logisticsType !== ''
                    ? {
                        label: 'Logistics',
                        value: 'logistics',
                      }
                    : null,

                  { label: 'FAQ', value: 'faq' },
                ]
            )
              .filter(Boolean)
              .filter((tab) => !isDemo || demoAllowedTabs.includes(tab.value))
              .map((tab, index, list) => (
                <Button
                  key={tab.value}
                  disableRipple
                  size="large"
                  data-boot-tab={tab.value}
                  data-boot-active={currentTab === tab.value}
                  data-tab-active={currentTab === tab.value}
                  role="tab"
                  aria-selected={currentTab === tab.value}
                  onPointerEnter={() => onTabIntent?.(tab.value)}
                  onFocus={() => onTabIntent?.(tab.value)}
                  onClick={(event) => {
                    // Only a pointer click slides the content in; keyboard switches stay instant.
                    const from = list.findIndex((item) => item.value === currentTab);
                    const slide = event.detail > 0 && tab.value !== currentTab;
                    handleChangeTab(null, tab.value, slide && (index > from ? 'forward' : 'back'));
                  }}
                  sx={{
                    px: compact ? 0 : { xs: 1, sm: 1.2 },
                    py: 0.5,
                    pb: compact ? 1.25 : 1,
                    minWidth: compact || !lgUp ? 'fit-content' : undefined,
                    color: currentTab === tab.value ? '#221f20' : '#8e8e93',
                    position: 'relative',
                    fontSize: { xs: '0.9rem', sm: '1.05rem' },
                    fontWeight: 650,
                    whiteSpace: 'nowrap',
                    mr: compact ? 3.5 : { xs: 1, sm: 2 },
                    transition: `transform 160ms ${EASE_OUT}, color 150ms ease`,
                    '&:focus': { bgcolor: 'transparent' },
                    '&:focus-visible': { outline: '2px solid #1340FF', outlineOffset: 2 },
                    '&:active': {
                      transform: 'scale(0.97)',
                      bgcolor: 'transparent',
                    },
                    // The active underline is the shared CampaignTabIndicator; this is only a hover preview.
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: '2px',
                      bgcolor: underlineColor,
                      transform: 'scaleX(0)',
                      transformOrigin: 'left',
                      opacity: 0,
                      transition: `transform 200ms ${EASE_OUT}, opacity 150ms ease`,
                    },
                    '&:hover': { bgcolor: 'transparent' },
                    // Touch screens fire a hover on tap, so only real pointers preview the underline.
                    '@media (hover: hover) and (pointer: fine)': {
                      '&:hover::after': currentTab !== tab.value && {
                        transform: 'scaleX(1)',
                        opacity: 0.5,
                      },
                    },
                    '@media (prefers-reduced-motion: reduce)': {
                      '&, &::after': { transition: 'opacity 150ms ease' },
                    },
                    // mr: 2,
                  }}
                >
                  {tab.label}
                </Button>
              ))}
            <CampaignTabIndicator activeKey={currentTab} color={underlineColor} />
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
};

export default CampaignTabs;

CampaignTabs.propTypes = {
  campaign: PropTypes.object,
  campaignId: PropTypes.string,
  isDemo: PropTypes.bool,
  publicReadonly: PropTypes.bool,
  forcedTab: PropTypes.string,
  variant: PropTypes.oneOf(['default', 'compact']),
  onTabIntent: PropTypes.func,
};
