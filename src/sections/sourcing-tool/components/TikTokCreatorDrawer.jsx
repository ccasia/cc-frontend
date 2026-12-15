import useSWR from 'swr';
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';

import {
  Box,
  Chip,
  Link,
  Stack,
  Alert,
  Avatar,
  Button,
  Drawer,
  Typography,
  ToggleButton,
  CircularProgress,
  ToggleButtonGroup,
} from '@mui/material';

import axiosInstance, { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import {
  ONYX,
  BLUE,
  CARD_BG,
  MUTED_GREY,
  BORDER_GREY,
  formatPrice,
  ACTION_BUTTON_SX,
  PRIMARY_BUTTON_SX,
  formatFollowerCount,
  formatEngagementRate,
  TT_CREATOR_LABEL_NAMES,
} from '../constants';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countryName = (code) => {
  try {
    return regionNames.of(code) || code;
  } catch {
    return code;
  }
};

const SECTION_LABEL_SX = { color: ONYX, fontSize: 13, fontWeight: 600, lineHeight: '17px', mb: 1 };

const CHIP_SX = {
  height: 24,
  bgcolor: CARD_BG,
  color: ONYX,
  borderRadius: 12,
  pointerEvents: 'none',
  '& .MuiChip-label': { px: 1, fontSize: 11, fontWeight: 500 },
};

const DrawerStat = ({ label, value }) => (
  <Box>
    <Typography sx={{ color: BLUE, fontSize: 10, fontWeight: 600, lineHeight: '14px' }}>
      {label}
    </Typography>
    <Typography
      sx={{ color: BLUE, fontFamily: 'Instrument Serif', fontSize: 24, lineHeight: '30px' }}
    >
      {value}
    </Typography>
  </Box>
);

DrawerStat.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

const ChipRow = ({ title, items }) =>
  items.length > 0 && (
    <Box>
      <Typography sx={SECTION_LABEL_SX}>{title}</Typography>
      <Stack direction="row" sx={{ columnGap: 0.625, rowGap: 0.75, flexWrap: 'wrap' }}>
        {items.map((item) => (
          <Chip key={item} size="small" label={item} sx={CHIP_SX} />
        ))}
      </Stack>
    </Box>
  );

ChipRow.propTypes = { title: PropTypes.string.isRequired, items: PropTypes.array.isRequired };

// One horizontal bar per share, sorted biggest first.
const ShareBars = ({ title, rows, formatLabel = (label) => label }) => {
  if (!rows?.length) return null;
  const sorted = [...rows].sort((a, b) => b.percentage - a.percentage);
  return (
    <Box>
      <Typography sx={{ color: MUTED_GREY, fontSize: 11, fontWeight: 600, mb: 0.75 }}>
        {title}
      </Typography>
      <Stack spacing={0.75}>
        {sorted.map((row) => (
          <Stack key={row.label} direction="row" alignItems="center" spacing={1}>
            <Typography noWrap sx={{ width: 140, flex: '0 0 auto', fontSize: 12, color: ONYX }}>
              {formatLabel(row.label)}
            </Typography>
            <Box sx={{ flexGrow: 1, height: 6, borderRadius: 3, bgcolor: BORDER_GREY }}>
              <Box
                sx={{
                  width: `${Math.min(row.percentage * 100, 100)}%`,
                  height: 1,
                  borderRadius: 3,
                  bgcolor: BLUE,
                }}
              />
            </Box>
            <Typography sx={{ width: 40, textAlign: 'right', fontSize: 12, color: ONYX }}>
              {(row.percentage * 100).toFixed(0)}%
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
};

ShareBars.propTypes = {
  title: PropTypes.string.isRequired,
  rows: PropTypes.array,
  formatLabel: PropTypes.func,
};

const AUDIENCE_VIEWS = [
  { value: 'followers', label: 'Followers', hint: "The creator's followers." },
  { value: 'reached', label: 'Reached', hint: 'People who saw their content in the last 30 days.' },
  {
    value: 'engaged',
    label: 'Engaged',
    hint: 'People who liked, commented or shared in the last 30 days.',
  },
];

const VideoTile = ({ video }) => (
  <Link href={video.url} target="_blank" rel="noopener" underline="none">
    <Box
      sx={{
        position: 'relative',
        borderRadius: 1,
        overflow: 'hidden',
        aspectRatio: '9 / 16',
        bgcolor: BORDER_GREY,
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)',
          pointerEvents: 'none',
        },
      }}
    >
      {video.thumbnailUrl ? (
        <Box
          component="img"
          src={video.thumbnailUrl}
          alt={video.caption || 'TikTok video'}
          sx={{ width: 1, height: 1, objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Stack alignItems="center" justifyContent="center" sx={{ width: 1, height: 1 }}>
          <Iconify icon="mdi:video-outline" width={24} color={MUTED_GREY} />
        </Stack>
      )}
      {video.isBrandedContent && (
        <Chip
          size="small"
          label="Paid"
          sx={{ position: 'absolute', top: 6, left: 6, zIndex: 1, height: 20, fontSize: 10 }}
        />
      )}
      <Typography
        sx={{
          position: 'absolute',
          bottom: 6,
          left: 8,
          zIndex: 1,
          color: '#FFFFFF',
          fontSize: 11,
          fontWeight: 600,
        }}
      >
        {formatFollowerCount(video.views)} views
      </Typography>
    </Box>
  </Link>
);

VideoTile.propTypes = { video: PropTypes.object.isRequired };

/**
 * TikTok One profile drawer. The backend serves a cached profile when it is
 * fresh; "Refresh" forces new data and spends 2 API calls.
 */
export default function TikTokCreatorDrawer({ handle, open, onClose, onShortlist }) {
  const { enqueueSnackbar } = useSnackbar();
  const [audienceView, setAudienceView] = useState('followers');
  const [refreshing, setRefreshing] = useState(false);

  const url = open && handle ? endpoints.sourcing.tiktokCreatorDetail(handle) : null;
  const {
    data: creator,
    isLoading,
    error,
    mutate,
  } = useSWR(url, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await axiosInstance.get(`${url}?refresh=true`);
      await mutate(response.data, { revalidate: false });
      if (response.data?.insightsError) {
        enqueueSnackbar(response.data.insightsError, { variant: 'warning' });
      }
    } catch (err) {
      enqueueSnackbar(err?.message || 'Refresh failed', { variant: 'error' });
    } finally {
      setRefreshing(false);
    }
  };

  const audience = creator?.audience?.[audienceView];
  const creatorLabels = (creator?.creatorLabels || []).map(
    (label) => TT_CREATOR_LABEL_NAMES[label] || label
  );

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: 1, sm: 520 } } }}
    >
      <Box sx={{ p: 3 }}>
        {isLoading && (
          <Stack alignItems="center" sx={{ py: 10 }}>
            <CircularProgress size={28} sx={{ color: BLUE }} />
          </Stack>
        )}

        {error && (
          <Alert severity="error">{error?.message || 'Failed to load creator profile'}</Alert>
        )}

        {creator && (
          <Stack spacing={3}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar
                src={creator.profile_picture_url || undefined}
                alt={`@${creator.username}`}
                sx={{ width: 72, height: 72, border: `1px solid ${BORDER_GREY}` }}
              >
                {(creator.username || '?').charAt(0).toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography
                  noWrap
                  sx={{ color: ONYX, fontSize: 20, fontWeight: 600, lineHeight: '26px' }}
                >
                  @{creator.username}
                </Typography>
                <Typography noWrap sx={{ color: MUTED_GREY, fontSize: 13, lineHeight: '17px' }}>
                  {[creator.displayName, creator.country && countryName(creator.country)]
                    .filter(Boolean)
                    .join(' · ') || 'TikTok creator'}
                </Typography>
              </Box>
            </Stack>

            {creator.insightsError && <Alert severity="warning">{creator.insightsError}</Alert>}

            <Box sx={{ p: 2, borderRadius: '12px', bgcolor: CARD_BG }}>
              <Stack direction="row" sx={{ columnGap: 3, rowGap: 1.5, flexWrap: 'wrap' }}>
                <DrawerStat label="FOLLOWERS" value={formatFollowerCount(creator.followers)} />
                <DrawerStat label="MEDIAN VIEWS" value={formatFollowerCount(creator.medianViews)} />
                <DrawerStat
                  label="ENGAGEMENT RATE"
                  value={formatEngagementRate(creator.engagementRate)}
                />
                <DrawerStat
                  label="STARTING PRICE"
                  value={formatPrice(creator.creatorPrice, creator.creatorPriceCurrency)}
                />
                <DrawerStat label="TOTAL LIKES" value={formatFollowerCount(creator.likesCount)} />
                <DrawerStat label="VIDEOS" value={formatFollowerCount(creator.videosCount)} />
              </Stack>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ mt: 1.5 }}
              >
                <Typography sx={{ color: MUTED_GREY, fontSize: 11, lineHeight: '15px' }}>
                  From TikTok, last 30 videos. ER = (likes + comments + shares) ÷ views.
                  {creator.insightsFetchedAt &&
                    ` Updated ${new Date(creator.insightsFetchedAt).toLocaleDateString()}.`}
                </Typography>
                <Button
                  size="small"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  startIcon={
                    refreshing ? (
                      <CircularProgress size={12} sx={{ color: 'inherit' }} />
                    ) : (
                      <Iconify icon="material-symbols:refresh" width={16} />
                    )
                  }
                  sx={{ flex: '0 0 auto', color: ONYX, textTransform: 'none', fontSize: 12 }}
                >
                  Refresh
                </Button>
              </Stack>
            </Box>

            {creator.biography && (
              <Typography
                sx={{ color: ONYX, fontSize: 13, lineHeight: '18px', whiteSpace: 'pre-line' }}
              >
                {creator.biography}
              </Typography>
            )}

            <Stack direction="row" spacing={1}>
              <Button
                fullWidth
                type="button"
                startIcon={
                  <Iconify
                    icon={
                      creator.shortlistedInListIds?.length
                        ? 'material-symbols:bookmark'
                        : 'material-symbols:bookmark-outline'
                    }
                    width={16}
                  />
                }
                onClick={() => onShortlist(creator)}
                sx={PRIMARY_BUTTON_SX}
              >
                {creator.shortlistedInListIds?.length ? 'Edit shortlists' : 'Add to shortlist'}
              </Button>
              <Button
                type="button"
                component={Link}
                href={`https://www.tiktok.com/@${creator.username}`}
                target="_blank"
                rel="noopener"
                sx={{ ...ACTION_BUTTON_SX, flex: '0 0 auto' }}
              >
                Open TikTok
              </Button>
            </Stack>

            <ChipRow title="Creator signals" items={creatorLabels} />
            <ChipRow title="Content categories" items={creator.contentLabels || []} />
            <ChipRow title="Brand industries worked with" items={creator.industryLabels || []} />

            {creator.audience && (
              <Box>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ mb: 1 }}
                >
                  <Typography sx={{ ...SECTION_LABEL_SX, mb: 0 }}>Audience</Typography>
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={audienceView}
                    onChange={(_, value) => value && setAudienceView(value)}
                  >
                    {AUDIENCE_VIEWS.map((view) => (
                      <ToggleButton
                        key={view.value}
                        value={view.value}
                        sx={{ px: 1.25, py: 0.25, fontSize: 12, textTransform: 'none' }}
                      >
                        {view.label}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                </Stack>
                <Typography sx={{ color: MUTED_GREY, fontSize: 11, mb: 1.5 }}>
                  {AUDIENCE_VIEWS.find((view) => view.value === audienceView)?.hint}
                </Typography>
                <Stack spacing={2}>
                  <ShareBars
                    title="Top countries"
                    rows={audience?.countries}
                    formatLabel={countryName}
                  />
                  <ShareBars title="Age" rows={audience?.ages} />
                  <ShareBars title="Gender" rows={audience?.genders} />
                  <ShareBars title="Personas" rows={audience?.personas} />
                  <ShareBars title="Follower split" rows={audience?.followers} />
                  <ShareBars title="Follower activity" rows={audience?.activity} />
                </Stack>
              </Box>
            )}

            {creator.videosError && <Alert severity="warning">Videos: {creator.videosError}</Alert>}

            {creator.videos?.length > 0 && (
              <Box>
                <Typography sx={SECTION_LABEL_SX}>Recent videos</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {creator.videos.slice(0, 12).map((video) => (
                    <VideoTile key={video.id} video={video} />
                  ))}
                </Box>
              </Box>
            )}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}

TikTokCreatorDrawer.propTypes = {
  handle: PropTypes.string,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onShortlist: PropTypes.func.isRequired,
};
