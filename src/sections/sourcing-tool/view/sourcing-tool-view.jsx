import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import useSWR, { mutate as globalMutate } from 'swr';
import { useMemo, useState, useCallback } from 'react';

import {
  Box,
  Tab,
  Tabs,
  Stack,
  Alert,
  Button,
  Container,
  Typography,
  ToggleButton,
  CircularProgress,
  ToggleButtonGroup,
} from '@mui/material';

import useGetSourcingLists from 'src/hooks/use-get-sourcing-lists';
import useGetSourcingCreators from 'src/hooks/use-get-sourcing-creators';
import useAutoLoadTikTokStats from 'src/hooks/use-auto-load-tiktok-stats';
import useGetSourcingListCreators from 'src/hooks/use-get-sourcing-list-creators';
import useGetTikTokSourcingCreators from 'src/hooks/use-get-tiktok-sourcing-creators';

import { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import { ONYX, BLUE, MUTED_GREY, ACTION_BUTTON_SX } from '../constants';
import {
  SourcingInbox,
  TikTokFilterBar,
  ShortlistDialog,
  SendMessageDialog,
  SourcingFilterBar,
  SourcingCreatorCard,
  TikTokCreatorDrawer,
  SourcingCreatorDrawer,
} from '../components';

const DEFAULT_FILTERS = {
  query: '',
  username: '',
  countries: [],
  minFollowers: '',
  maxFollowers: '',
  ageBucket: '',
  gender: '',
  interests: [],
  latestPostActivity: '',
};

const DEFAULT_TT_FILTERS = {
  keyword: '',
  handle: '',
  countries: ['MY'],
  minFollowers: '',
  maxFollowers: '',
  minEngagementRate: '',
  minMedianViews: '',
  maxCreatorPrice: '',
  contentLabelIds: [],
  followerAge: '',
  followerGenderRatio: '',
  flags: [],
  sortField: 'RELEVANCE',
};

const QUOTA_LABELS = {
  discover: 'searches',
  publicProfile: 'profiles',
  publicVideos: 'video lists',
};

const CARD_GRID_SX = {
  display: 'grid',
  gap: '12px',
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'repeat(2, 1fr)',
    md: 'repeat(3, 1fr)',
    xl: 'repeat(4, 1fr)',
  },
};

// Centered empty/error block: icon, one-line reason, nothing else.
const EmptyBlock = ({ icon, children }) => (
  <Stack alignItems="center" sx={{ py: 10 }}>
    <Iconify icon={icon} width={44} sx={{ color: MUTED_GREY, mb: 1.5 }} />
    <Typography sx={{ color: MUTED_GREY, fontSize: 14, textAlign: 'center' }}>
      {children}
    </Typography>
  </Stack>
);

EmptyBlock.propTypes = {
  icon: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

/**
 * Sourcing Tool: search external creators, shortlist them, and (Instagram
 * only) open partnership-message outreach.
 *
 * Instagram goes through Meta's Creator Discovery API, which returns Meta's
 * test dataset until App Review grants advanced access. TikTok goes through
 * the TikTok One Creator Marketplace API, capped at 50 calls/day per endpoint
 * on the Basic tier, so its usage is shown on the page.
 */
export default function SourcingToolView() {
  const { enqueueSnackbar } = useSnackbar();

  const [tab, setTab] = useState('search');
  const [platform, setPlatform] = useState('instagram');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [ttFilters, setTtFilters] = useState(DEFAULT_TT_FILTERS);

  const { data: status, mutate: mutateStatus } = useSWR(endpoints.sourcing.status, fetcher, {
    revalidateOnFocus: false,
  });
  const configured = Boolean(
    status?.enabled && status?.hasPageAccessToken && status?.hasIgUserId && status?.hasPageId
  );
  const tiktokConfigured = Boolean(status?.enabled && status?.tiktok?.configured);

  // Strip empty values so the hook's SWR key stays stable.
  const searchQuery = useMemo(() => {
    const query = { enabled: configured && tab === 'search' && platform === 'instagram' };
    if (filters.username.trim()) {
      query.username = filters.username.trim();
      return query;
    }
    if (filters.query.trim()) query.query = filters.query.trim();
    if (filters.countries.length) query.countries = filters.countries;
    if (filters.minFollowers !== '') query.minFollowers = filters.minFollowers;
    if (filters.maxFollowers !== '') query.maxFollowers = filters.maxFollowers;
    if (filters.ageBucket) query.ageBucket = filters.ageBucket;
    if (filters.gender) query.gender = filters.gender;
    if (filters.interests.length) query.interests = filters.interests;
    if (filters.latestPostActivity) query.latestPostActivity = filters.latestPostActivity;
    return query;
  }, [filters, configured, tab, platform]);

  const ttQuery = useMemo(() => {
    const enabled = tiktokConfigured && tab === 'search' && platform === 'tiktok';
    const handle = ttFilters.handle.trim().replace(/^@/, '');
    return handle ? { enabled, handle } : { ...ttFilters, handle: '', enabled };
  }, [ttFilters, tiktokConfigured, tab, platform]);

  const tiktokSearch = useGetTikTokSourcingCreators(ttQuery);

  const {
    creators,
    isLoading,
    isLoadingMore,
    isReachingEnd,
    size,
    setSize,
    mutate: mutateSearch,
    isError,
    errorMessage,
  } = useGetSourcingCreators(searchQuery);

  const activeSearch =
    platform === 'tiktok'
      ? tiktokSearch
      : {
          creators,
          isLoading,
          isLoadingMore,
          isReachingEnd,
          size,
          setSize,
          isError,
          errorMessage,
        };

  const { lists, mutate: mutateLists } = useGetSourcingLists();
  const {
    creators: shortlistedCreators,
    isLoading: isLoadingShortlist,
    mutate: mutateShortlist,
  } = useGetSourcingListCreators([], { enabled: tab === 'shortlists' });

  // Dialog state
  // { platform, username } of the creator whose profile drawer is open.
  const [detail, setDetail] = useState(null);
  const [messageCreator, setMessageCreator] = useState(null);
  const [shortlistCreator, setShortlistCreator] = useState(null);

  // TikTok search is never revalidated here: re-fetching loaded pages can
  // spend Discover quota (50/day), so shortlist changes are patched in place.
  const refreshAll = useCallback(() => {
    mutateSearch();
    mutateLists();
    mutateShortlist();
    mutateStatus();
  }, [mutateSearch, mutateLists, mutateShortlist, mutateStatus]);

  const mutateTikTokSearch = tiktokSearch.mutate;
  const patchTikTokShortlist = useCallback(
    (creator, listId, added) => {
      if (!listId) return;
      const patch = (row) => {
        if (!row || row.sourcedCreatorId !== creator.sourcedCreatorId) return row;
        const ids = new Set(row.shortlistedInListIds || []);
        if (added) ids.add(listId);
        else ids.delete(listId);
        return { ...row, shortlistedInListIds: [...ids] };
      };
      mutateTikTokSearch(
        (pages) => pages?.map((page) => page && { ...page, data: (page.data || []).map(patch) }),
        { revalidate: false }
      );
      globalMutate(endpoints.sourcing.tiktokCreatorDetail(creator.username), patch, {
        revalidate: false,
      });
    },
    [mutateTikTokSearch]
  );

  const patchTikTokCard = useCallback(
    (card) => {
      const patch = (row) =>
        row?.sourcedCreatorId === card.sourcedCreatorId
          ? { ...row, ...card, shortlistedInListIds: row.shortlistedInListIds }
          : row;
      mutateTikTokSearch(
        (pages) => pages?.map((page) => page && { ...page, data: (page.data || []).map(patch) }),
        { revalidate: false }
      );
    },
    [mutateTikTokSearch]
  );

  const autoStats = useAutoLoadTikTokStats({
    enabled: ttQuery.enabled,
    onLoaded: patchTikTokCard,
    onCallDone: mutateStatus,
  });

  const openDetail = useCallback(
    (creator) =>
      setDetail({ platform: creator.platform || 'instagram', username: creator.username }),
    []
  );

  const handleShortlistChanged = useCallback(
    (listId, added) => {
      if (shortlistCreator?.platform === 'tiktok') {
        patchTikTokShortlist(shortlistCreator, listId, added);
      } else {
        mutateSearch();
      }
      mutateLists();
      mutateShortlist();
    },
    [shortlistCreator, patchTikTokShortlist, mutateSearch, mutateLists, mutateShortlist]
  );

  const handleMessageSent = useCallback(() => {
    enqueueSnackbar('Partnership message sent', { variant: 'success' });
    refreshAll();
  }, [enqueueSnackbar, refreshAll]);

  const openMessage = useCallback(
    (creator) => {
      if (!creator?.sourcedCreatorId) {
        enqueueSnackbar('Creator record is still syncing. Try again in a moment.', {
          variant: 'warning',
        });
        return;
      }
      setMessageCreator(creator);
    },
    [enqueueSnackbar]
  );

  return (
    <Container maxWidth="xl">
      {/* Instrument Serif page title: same identity as the Creator Discovery Tool. */}
      <Typography
        sx={{
          fontFamily: 'Instrument Serif',
          fontSize: { xs: 24, md: 48 },
          fontWeight: 400,
          color: ONYX,
        }}
      >
        Sourcing Tool
      </Typography>
      <Typography sx={{ color: MUTED_GREY, fontSize: 14, mt: 0.5 }}>
        Search Instagram and TikTok creators outside the platform, shortlist them and open outreach
      </Typography>

      {status && !configured && platform === 'instagram' && (
        <Alert severity="warning" sx={{ mt: 3 }}>
          The sourcing tool is not fully configured. Set SOURCING_TOOL_ENABLED,
          META_CM_PAGE_ACCESS_TOKEN, META_CM_IG_USER_ID and META_CM_PAGE_ID on the backend.
        </Alert>
      )}

      {configured && status?.mockMode && platform === 'instagram' && (
        <Alert severity="info" icon={<Iconify icon="mdi:database-outline" />} sx={{ mt: 3 }}>
          Mock data mode is on: profiles shown are fictional fixtures served by our backend for
          demonstration. Turn off SOURCING_TOOL_MOCK to call Meta&apos;s live API.
        </Alert>
      )}

      {configured && !status?.mockMode && platform === 'instagram' && (
        <Alert severity="info" icon={<Iconify icon="mdi:flask-outline" />} sx={{ mt: 3 }}>
          Searches return Meta&apos;s test data until App Review grants advanced access. Real
          creator data arrives automatically after approval.
        </Alert>
      )}

      <Tabs
        value={tab}
        onChange={(_, value) => setTab(value)}
        sx={{
          mt: 3,
          mb: 3,
          minHeight: 40,
          '& .MuiTab-root': {
            minHeight: 40,
            fontSize: 14,
            fontWeight: 600,
            textTransform: 'none',
            color: MUTED_GREY,
            '&.Mui-selected': { color: ONYX },
          },
          '& .MuiTabs-indicator': { bgcolor: BLUE, height: 2 },
        }}
      >
        <Tab value="search" label="Search" />
        <Tab value="shortlists" label={`Shortlists${lists.length ? ` (${lists.length})` : ''}`} />
        <Tab value="inbox" label="Inbox" />
      </Tabs>

      {tab === 'search' && (
        <Stack spacing={3}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            spacing={1.5}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={platform}
              onChange={(_, value) => value && setPlatform(value)}
            >
              <ToggleButton value="instagram" sx={{ px: 2, textTransform: 'none', gap: 0.75 }}>
                <Iconify icon="mdi:instagram" width={16} /> Instagram
              </ToggleButton>
              <ToggleButton value="tiktok" sx={{ px: 2, textTransform: 'none', gap: 0.75 }}>
                <Iconify icon="ic:baseline-tiktok" width={16} /> TikTok
              </ToggleButton>
            </ToggleButtonGroup>

            {platform === 'tiktok' && status?.tiktok?.usageToday && (
              <Typography sx={{ color: MUTED_GREY, fontSize: 12 }}>
                TikTok calls today:{' '}
                {status.tiktok.usageToday
                  .map((q) => `${q.used}/${q.limit} ${QUOTA_LABELS[q.endpoint] || q.endpoint}`)
                  .join(' · ')}
              </Typography>
            )}
          </Stack>

          {platform === 'tiktok' && status && !tiktokConfigured && (
            <Alert severity="warning">
              TikTok sourcing is not configured. Set SOURCING_TOOL_ENABLED, TTO_ACCESS_TOKEN and
              TTO_TCM_ACCOUNT_ID on the backend.
            </Alert>
          )}

          {platform === 'tiktok' && tiktokConfigured && (
            <Alert severity="info" icon={<Iconify icon="ic:baseline-tiktok" />}>
              Live TikTok One data. Each new search or profile uses API quota (50/day each on the
              Basic tier). Card stats load as cards scroll into view (1 profile call each) and pause
              when 10 profile calls are left. Repeat searches and loaded profiles are free.
            </Alert>
          )}

          {platform === 'instagram' ? (
            <SourcingFilterBar filters={filters} onChange={setFilters} />
          ) : (
            <TikTokFilterBar filters={ttFilters} onChange={setTtFilters} />
          )}

          {activeSearch.isError && (
            <Alert severity="error">
              {activeSearch.errorMessage ||
                `Search failed. Check the ${platform === 'tiktok' ? 'TikTok One' : 'Meta'} API configuration.`}
            </Alert>
          )}

          {platform === 'tiktok' && tiktokSearch.totalNumber != null && !tiktokSearch.isLoading && (
            <Typography sx={{ color: MUTED_GREY, fontSize: 12, mt: -1.5 }}>
              {tiktokSearch.totalNumber.toLocaleString()} creators match
              {tiktokSearch.servedFromCache ? ' · from cache, no quota used' : ''}
            </Typography>
          )}

          {platform === 'tiktok' && autoStats.pausedMessage && (
            <Alert
              severity="info"
              action={
                <Button color="inherit" size="small" onClick={autoStats.resume}>
                  Resume
                </Button>
              }
            >
              {autoStats.pausedMessage}
            </Alert>
          )}

          {activeSearch.isLoading && (
            <Stack alignItems="center" sx={{ py: 10 }}>
              <CircularProgress size={28} sx={{ color: BLUE }} />
            </Stack>
          )}

          {(platform === 'tiktok' ? ttQuery.enabled : searchQuery.enabled) &&
            !activeSearch.isLoading &&
            !activeSearch.isError &&
            activeSearch.creators.length === 0 && (
              <EmptyBlock icon="material-symbols:person-search-outline">
                No creators matched. Loosen a filter or try different keywords.
              </EmptyBlock>
            )}

          <Box sx={CARD_GRID_SX}>
            {activeSearch.creators.map((creator) => (
              <SourcingCreatorCard
                key={creator.sourcedCreatorId || creator.id}
                creator={creator}
                onOpenDetail={openDetail}
                onToggleShortlist={(selected) => setShortlistCreator(selected)}
                onMessage={openMessage}
                onVisible={
                  platform === 'tiktok' && !creator.insightsFetchedAt
                    ? autoStats.request
                    : undefined
                }
                statsLoading={platform === 'tiktok' && autoStats.loadingHandle === creator.id}
              />
            ))}
          </Box>

          {!activeSearch.isLoading &&
            !activeSearch.isReachingEnd &&
            activeSearch.creators.length > 0 && (
              <Stack alignItems="center">
                <Button
                  type="button"
                  onClick={() => activeSearch.setSize(activeSearch.size + 1)}
                  disabled={activeSearch.isLoadingMore}
                  startIcon={
                    activeSearch.isLoadingMore ? (
                      <CircularProgress size={14} sx={{ color: 'inherit' }} />
                    ) : null
                  }
                  sx={{ ...ACTION_BUTTON_SX, width: 'auto', px: 3 }}
                >
                  Load more creators
                </Button>
              </Stack>
            )}
        </Stack>
      )}

      {tab === 'shortlists' && (
        <Stack spacing={3}>
          {isLoadingShortlist && (
            <Stack alignItems="center" sx={{ py: 10 }}>
              <CircularProgress size={28} sx={{ color: BLUE }} />
            </Stack>
          )}

          {!isLoadingShortlist && shortlistedCreators.length === 0 && (
            <EmptyBlock icon="material-symbols:bookmark-outline">
              No shortlisted creators yet. Bookmark creators from the Search tab.
            </EmptyBlock>
          )}

          <Box sx={CARD_GRID_SX}>
            {shortlistedCreators.map((creator) => (
              <SourcingCreatorCard
                key={creator.sourcedCreatorId}
                creator={creator}
                onOpenDetail={openDetail}
                onToggleShortlist={(selected) => setShortlistCreator(selected)}
                onMessage={openMessage}
              />
            ))}
          </Box>
        </Stack>
      )}

      {tab === 'inbox' && <SourcingInbox enabled={configured && tab === 'inbox'} />}

      <SourcingCreatorDrawer
        username={detail?.platform === 'instagram' ? detail.username : null}
        open={detail?.platform === 'instagram'}
        onClose={() => setDetail(null)}
        onMessage={(creator) => {
          setDetail(null);
          openMessage(creator);
        }}
      />

      <TikTokCreatorDrawer
        handle={detail?.platform === 'tiktok' ? detail.username : null}
        open={detail?.platform === 'tiktok'}
        onClose={() => {
          setDetail(null);
          mutateStatus();
        }}
        onShortlist={(creator) => setShortlistCreator(creator)}
      />

      <SendMessageDialog
        creator={messageCreator}
        open={Boolean(messageCreator)}
        onClose={() => setMessageCreator(null)}
        onSent={handleMessageSent}
      />

      <ShortlistDialog
        creator={shortlistCreator}
        lists={lists}
        open={Boolean(shortlistCreator)}
        onClose={() => setShortlistCreator(null)}
        onChanged={handleShortlistChanged}
      />
    </Container>
  );
}
