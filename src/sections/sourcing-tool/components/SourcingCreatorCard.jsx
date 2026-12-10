import PropTypes from 'prop-types';
import { useRef, useEffect } from 'react';

import { Box, Chip, Stack, Button, Avatar, Tooltip, Typography, IconButton } from '@mui/material';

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
} from '../constants';

// Blue uppercase micro-label over a serif numeral: the house stat pattern
// (mirrors StatItem in discovery-tool/CreatorCard).
const StatItem = ({ label, value }) => (
  <Box sx={{ flex: '0 0 auto', minWidth: 0 }}>
    <Typography
      component="span"
      sx={{
        display: 'block',
        color: BLUE,
        fontSize: 10,
        fontWeight: 600,
        lineHeight: '14px',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Typography>
    <Typography
      sx={{
        color: BLUE,
        fontFamily: 'Instrument Serif',
        fontSize: 20,
        fontWeight: 400,
        lineHeight: '24px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {value}
    </Typography>
  </Box>
);

StatItem.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

const formatEngagementRate = (rate) =>
  rate == null || !Number.isFinite(Number(rate)) ? '—' : `${Number(rate).toFixed(2)}%`;

/**
 * One sourced creator, Instagram (Meta Discovery API) or TikTok (TikTok One).
 * Instagram rows mix Meta fields (username, biography, badges) with our local
 * annotations (sourcedCreatorId, shortlistedInListIds, canMessage, followers,
 * avgLikes/avgViews/engagementRate computed from recent media). TikTok rows
 * carry medianViews, creatorPrice and contentLabels, and have no messaging.
 */
export default function SourcingCreatorCard({
  creator,
  onOpenDetail,
  onToggleShortlist,
  onMessage,
  onVisible,
  statsLoading = false,
}) {
  const cardRef = useRef(null);

  // Ask for stats once the card is mostly on screen.
  useEffect(() => {
    const node = cardRef.current;
    if (!onVisible || !node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        onVisible(creator);
      },
      { threshold: 0.5 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [onVisible, creator]);

  const {
    platform,
    username,
    displayName,
    biography,
    country,
    is_account_verified: isVerified,
    profile_picture_url: profilePictureUrlRaw,
    profilePictureUrl: profilePictureUrlCamel,
    badges,
    category,
    followers,
    engagementRate,
    medianViews,
    creatorPrice,
    creatorPriceCurrency,
    likesCount,
    videosCount,
    contentLabels = [],
    onboarded_status: onboardedStatus,
    canMessage,
    shortlistedInListIds = [],
  } = creator;

  const isTikTok = platform === 'tiktok';
  // Shortlist rows come back camelCased; search rows use Meta's snake_case.
  const profilePictureUrl = profilePictureUrlRaw || profilePictureUrlCamel;
  const isShortlisted = shortlistedInListIds.length > 0;
  const badgeList = Array.isArray(badges) ? badges : [];
  const chips = isTikTok ? contentLabels : badgeList;
  const subtitle = isTikTok
    ? [displayName, country].filter(Boolean).join(' · ') || 'TikTok creator'
    : [category, country].filter(Boolean).join(' · ') || 'Instagram creator';
  const pending = (value) => (statsLoading ? '…' : value);
  const isOnboarded = String(onboardedStatus || '').toLowerCase() === 'onboarded';

  return (
    <Box
      ref={cardRef}
      onClick={() => onOpenDetail(creator)}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        height: '100%',
        p: 2.25,
        bgcolor: CARD_BG,
        borderRadius: '20px',
        cursor: 'pointer',
        transition: 'background-color 150ms ease',
        '&:hover': { bgcolor: '#EFEFEF' },
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Avatar
          src={profilePictureUrl || undefined}
          alt={username ? `@${username}` : 'Creator'}
          sx={{ width: 42, height: 42, border: `1px solid ${BORDER_GREY}`, flex: '0 0 auto' }}
        >
          {(username || '?').charAt(0).toUpperCase()}
        </Avatar>

        <Box sx={{ minWidth: 0, flexGrow: 1 }}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Typography
              sx={{
                color: ONYX,
                fontSize: 15,
                fontWeight: 600,
                lineHeight: '20px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {username ? `@${username}` : 'Unknown'}
            </Typography>
            {isVerified && (
              <Iconify
                icon="material-symbols:verified"
                width={16}
                sx={{ color: BLUE, flex: '0 0 auto' }}
              />
            )}
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
            <Iconify
              icon={isTikTok ? 'ic:baseline-tiktok' : 'mdi:instagram'}
              width={12}
              color={ONYX}
            />
            <Typography
              sx={{
                color: ONYX,
                fontSize: 13,
                lineHeight: '17px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {subtitle}
            </Typography>
          </Stack>
        </Box>

        <Tooltip title={isShortlisted ? 'In shortlist' : 'Add to shortlist'}>
          <IconButton
            size="small"
            aria-label={isShortlisted ? 'Edit shortlists' : 'Add to shortlist'}
            onClick={(event) => {
              event.stopPropagation();
              onToggleShortlist(creator);
            }}
          >
            <Iconify
              icon={
                isShortlisted ? 'material-symbols:bookmark' : 'material-symbols:bookmark-outline'
              }
              width={20}
              sx={{ color: isShortlisted ? BLUE : MUTED_GREY }}
            />
          </IconButton>
        </Tooltip>
      </Stack>

      {isTikTok ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.25 }}>
          <StatItem label="FOLLOWERS" value={formatFollowerCount(followers)} />
          <StatItem label="MEDIAN VIEWS" value={pending(formatFollowerCount(medianViews))} />
          <StatItem label="ENGAGEMENT RATE" value={pending(formatEngagementRate(engagementRate))} />
          <StatItem
            label="STARTING PRICE"
            value={pending(formatPrice(creatorPrice, creatorPriceCurrency))}
          />
          <StatItem label="TOTAL LIKES" value={formatFollowerCount(likesCount)} />
          <StatItem label="VIDEOS" value={formatFollowerCount(videosCount)} />
        </Box>
      ) : (
        <Stack direction="row" alignItems="flex-end" sx={{ columnGap: 2 }}>
          <StatItem label="FOLLOWERS" value={formatFollowerCount(followers)} />
          <StatItem label="ENGAGEMENT RATE" value={formatEngagementRate(engagementRate)} />
          <Box sx={{ flex: '1 1 auto' }} />
          {isOnboarded && (
            <Typography
              sx={{ color: MUTED_GREY, fontSize: 10, fontWeight: 600, lineHeight: '24px' }}
            >
              MARKETPLACE
            </Typography>
          )}
        </Stack>
      )}

      <Typography
        sx={{
          color: ONYX,
          fontSize: 12,
          lineHeight: '16px',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          minHeight: 32,
        }}
      >
        {statsLoading && 'Loading stats from TikTok…'}
        {!statsLoading &&
          (biography ||
            (isTikTok && engagementRate == null
              ? 'Open the profile to load engagement, median views and audience.'
              : 'No bio available.'))}
      </Typography>

      {chips.length > 0 && (
        <Stack direction="row" sx={{ columnGap: 0.625, rowGap: 0.75, flexWrap: 'wrap' }}>
          {chips.slice(0, 3).map((badge) => (
            <Chip
              key={String(badge)}
              label={String(badge)}
              size="small"
              sx={{
                height: 24,
                bgcolor: '#FFFFFF',
                color: ONYX,
                borderRadius: 12,
                pointerEvents: 'none',
                '& .MuiChip-label': { px: 1, fontSize: 11, fontWeight: 500 },
              }}
            />
          ))}
        </Stack>
      )}

      <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 'auto' }}>
        <Button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenDetail(creator);
          }}
          sx={ACTION_BUTTON_SX}
        >
          View Profile
        </Button>
        {!isTikTok && (
          <Tooltip
            title={
              canMessage
                ? ''
                : 'Not messageable: creator is not onboarded, has over 250K followers, or opted out'
            }
          >
            <span>
              <Button
                type="button"
                disabled={!canMessage}
                onClick={(event) => {
                  event.stopPropagation();
                  onMessage(creator);
                }}
                sx={PRIMARY_BUTTON_SX}
              >
                Message
              </Button>
            </span>
          </Tooltip>
        )}
      </Stack>
    </Box>
  );
}

SourcingCreatorCard.propTypes = {
  creator: PropTypes.object.isRequired,
  onOpenDetail: PropTypes.func.isRequired,
  onToggleShortlist: PropTypes.func.isRequired,
  onMessage: PropTypes.func.isRequired,
  onVisible: PropTypes.func,
  statsLoading: PropTypes.bool,
};
