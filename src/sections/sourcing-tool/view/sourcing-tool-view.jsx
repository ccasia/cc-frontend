import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useMemo, useState, useCallback } from 'react';

import { Box, Tab, Tabs, Stack, Alert, Button, Container, Typography, CircularProgress } from '@mui/material';

import useGetSourcingLists from 'src/hooks/use-get-sourcing-lists';
import useGetSourcingCreators from 'src/hooks/use-get-sourcing-creators';
import useGetSourcingListCreators from 'src/hooks/use-get-sourcing-list-creators';

import { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import { ONYX, BLUE, MUTED_GREY, ACTION_BUTTON_SX } from '../constants';
import {
  SourcingInbox,
  ShortlistDialog,
  SendMessageDialog,
  SourcingFilterBar,
  SourcingCreatorCard,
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
    <Typography sx={{ color: MUTED_GREY, fontSize: 14, textAlign: 'center' }}>{children}</Typography>
  </Stack>
);

EmptyBlock.propTypes = {
  icon: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

/**
 * Sourcing Tool: search external Instagram creators through Meta's Creator
 * Discovery API, shortlist them, and open partnership-message outreach.
 *
 * While the Meta app only has standard access, the Discovery API returns
 * Meta's test dataset — the banner below tells admins so.
 */
export default function SourcingToolView() {
  const { enqueueSnackbar } = useSnackbar();

  const [tab, setTab] = useState('search');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const { data: status } = useSWR(endpoints.sourcing.status, fetcher, {
    revalidateOnFocus: false,
  });
  const configured = Boolean(
    status?.enabled && status?.hasPageAccessToken && status?.hasIgUserId && status?.hasPageId
  );

  // Strip empty values so the hook's SWR key stays stable.
  const searchQuery = useMemo(() => {
    const query = { enabled: configured && tab === 'search' };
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
  }, [filters, configured, tab]);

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

  const { lists, mutate: mutateLists } = useGetSourcingLists();
  const {
    creators: shortlistedCreators,
    isLoading: isLoadingShortlist,
    mutate: mutateShortlist,
  } = useGetSourcingListCreators([], { enabled: tab === 'shortlists' });

  // Dialog state
  const [detailUsername, setDetailUsername] = useState(null);
  const [messageCreator, setMessageCreator] = useState(null);
  const [shortlistCreator, setShortlistCreator] = useState(null);

  const refreshAll = useCallback(() => {
    mutateSearch();
    mutateLists();
    mutateShortlist();
  }, [mutateSearch, mutateLists, mutateShortlist]);

  const handleShortlistChanged = useCallback(() => {
    refreshAll();
  }, [refreshAll]);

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
        Search Instagram creators outside the platform and open partnership outreach
      </Typography>

      {status && !configured && (
        <Alert severity="warning" sx={{ mt: 3 }}>
          The sourcing tool is not fully configured. Set SOURCING_TOOL_ENABLED,
          META_CM_PAGE_ACCESS_TOKEN, META_CM_IG_USER_ID and META_CM_PAGE_ID on the backend.
        </Alert>
      )}

      {configured && status?.mockMode && (
        <Alert severity="info" icon={<Iconify icon="mdi:database-outline" />} sx={{ mt: 3 }}>
          Mock data mode is on: profiles shown are fictional fixtures served by our backend for
          demonstration. Turn off SOURCING_TOOL_MOCK to call Meta&apos;s live API.
        </Alert>
      )}

      {configured && !status?.mockMode && (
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
        <Tab
          value="shortlists"
          label={`Shortlists${lists.length ? ` (${lists.length})` : ''}`}
        />
        <Tab value="inbox" label="Inbox" />
      </Tabs>

      {tab === 'search' && (
        <Stack spacing={3}>
          <SourcingFilterBar filters={filters} onChange={setFilters} />

          {isError && (
            <Alert severity="error">
              {errorMessage || 'Search failed. Check the Meta API configuration.'}
            </Alert>
          )}

          {isLoading && (
            <Stack alignItems="center" sx={{ py: 10 }}>
              <CircularProgress size={28} sx={{ color: BLUE }} />
            </Stack>
          )}

          {!isLoading && !isError && creators.length === 0 && (
            <EmptyBlock icon="material-symbols:person-search-outline">
              No creators matched. Loosen a filter or try different keywords.
            </EmptyBlock>
          )}

          <Box sx={CARD_GRID_SX}>
            {creators.map((creator) => (
              <SourcingCreatorCard
                key={creator.id || creator.sourcedCreatorId}
                creator={creator}
                onOpenDetail={(selected) => setDetailUsername(selected.username)}
                onToggleShortlist={(selected) => setShortlistCreator(selected)}
                onMessage={openMessage}
              />
            ))}
          </Box>

          {!isLoading && !isReachingEnd && creators.length > 0 && (
            <Stack alignItems="center">
              <Button
                type="button"
                onClick={() => setSize(size + 1)}
                disabled={isLoadingMore}
                startIcon={
                  isLoadingMore ? <CircularProgress size={14} sx={{ color: 'inherit' }} /> : null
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
                onOpenDetail={(selected) => setDetailUsername(selected.username)}
                onToggleShortlist={(selected) => setShortlistCreator(selected)}
                onMessage={openMessage}
              />
            ))}
          </Box>
        </Stack>
      )}

      {tab === 'inbox' && <SourcingInbox enabled={configured && tab === 'inbox'} />}

      <SourcingCreatorDrawer
        username={detailUsername}
        open={Boolean(detailUsername)}
        onClose={() => setDetailUsername(null)}
        onMessage={(creator) => {
          setDetailUsername(null);
          openMessage(creator);
        }}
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
        onClose={() => {
          setShortlistCreator(null);
          refreshAll();
        }}
        onChanged={handleShortlistChanged}
      />
    </Container>
  );
}
