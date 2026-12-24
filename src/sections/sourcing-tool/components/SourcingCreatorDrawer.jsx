import useSWR from 'swr';
import { useState } from 'react';
import PropTypes from 'prop-types';

import {
  Box,
  Chip,
  Link,
  Stack,
  Avatar,
  Button,
  Drawer,
  Divider,
  Skeleton,
  Typography,
} from '@mui/material';

import { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import {
  ONYX,
  BLUE,
  CARD_BG,
  MUTED_GREY,
  BORDER_GREY,
  ACTION_BUTTON_SX,
  PRIMARY_BUTTON_SX,
  formatFollowerCount,
} from '../constants';

// Blue uppercase micro-label over a serif value: house stat pattern.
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

const SECTION_LABEL_SX = {
  color: ONYX,
  fontSize: 13,
  fontWeight: 600,
  lineHeight: '17px',
  mb: 1,
};

const MediaTile = ({ media }) => (
  <Link
    href={media.permalink || '#'}
    target="_blank"
    rel="noopener"
    underline="none"
    aria-label={media.caption ? `Open post: ${media.caption.slice(0, 60)}` : 'Open post on Instagram'}
  >
    <Box
      sx={{
        position: 'relative',
        borderRadius: 1,
        overflow: 'hidden',
        aspectRatio: '1',
        bgcolor: BORDER_GREY,
        // Same scrim as discovery video thumbnails so the view count reads on any image.
        '&::after': media.thumbnail_url
          ? {
              content: '""',
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.6) 100%)',
              pointerEvents: 'none',
            }
          : undefined,
      }}
    >
      {media.thumbnail_url ? (
        <Box
          component="img"
          src={media.thumbnail_url}
          alt={media.caption || 'Instagram post'}
          sx={{ width: 1, height: 1, objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Stack alignItems="center" justifyContent="center" sx={{ width: 1, height: 1 }}>
          <Iconify icon="mdi:image-outline" width={24} color={MUTED_GREY} />
        </Stack>
      )}
      {media.views != null && (
        <Typography
          sx={{
            position: 'absolute',
            bottom: 6,
            left: 8,
            zIndex: 1,
            color: '#FFFFFF',
            fontSize: 11,
            fontWeight: 600,
            lineHeight: '15px',
          }}
        >
          {formatFollowerCount(media.views)} views
        </Typography>
      )}
    </Box>
  </Link>
);

MediaTile.propTypes = { media: PropTypes.object.isRequired };

const formatEngagementRate = (rate) =>
  rate == null || !Number.isFinite(Number(rate)) ? '—' : `${Number(rate).toFixed(2)}%`;

/**
 * Full-profile drawer. Fetches the single-creator Discovery lookup (username
 * mode), which unlocks media edges and partnership-history fields.
 */
export default function SourcingCreatorDrawer({ username, open, onClose, onMessage }) {
  const [retrying, setRetrying] = useState(false);
  const { data, isLoading, error, mutate } = useSWR(
    open && username ? endpoints.sourcing.creatorDetail(username) : null,
    fetcher,
    {
      revalidateOnFocus: false,
      onSuccess: () => setRetrying(false),
      onError: () => setRetrying(false),
    }
  );

  const creator = data || null;
  const recentMedia = creator?.recent_media?.data || [];
  const brandedMedia = creator?.branded_content_media?.data || [];
  const pastPartners = creator?.past_brand_partnership_partners || [];

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: 1, sm: 480 },
          m: { xs: 0, sm: 1.5 },
          height: { xs: '100%', sm: 'calc(100% - 24px)' },
          borderRadius: { xs: 0, sm: '16px' },
          boxShadow: { xs: 'none', sm: '0 8px 32px rgba(0,0,0,0.12)' },
        },
      }}
    >
      <Box sx={{ p: 3 }}>
        {(isLoading || retrying) && (
          <Stack spacing={3}>
            {/* Avatar + name */}
            <Stack direction="row" spacing={2} alignItems="center">
              <Skeleton variant="circular" width={72} height={72} />
              <Box sx={{ flexGrow: 1 }}>
                <Skeleton variant="text" width="60%" height={26} />
                <Skeleton variant="text" width="40%" height={17} />
              </Box>
            </Stack>

            {/* Stats bar */}
            <Skeleton variant="rounded" height={72} sx={{ borderRadius: '12px' }} />

            {/* Bio */}
            <Stack spacing={0.5}>
              <Skeleton variant="text" width="100%" />
              <Skeleton variant="text" width="85%" />
              <Skeleton variant="text" width="45%" />
            </Stack>

            {/* Badges */}
            <Stack direction="row" spacing={0.75}>
              <Skeleton variant="rounded" width={64} height={24} sx={{ borderRadius: 12 }} />
              <Skeleton variant="rounded" width={80} height={24} sx={{ borderRadius: 12 }} />
              <Skeleton variant="rounded" width={56} height={24} sx={{ borderRadius: 12 }} />
            </Stack>

            {/* Action buttons */}
            <Stack direction="row" spacing={1}>
              <Skeleton variant="rounded" height={40} sx={{ flexGrow: 1, borderRadius: '8px' }} />
              <Skeleton variant="rounded" width={90} height={40} sx={{ borderRadius: '8px' }} />
            </Stack>

            {/* Media grid */}
            <Box>
              <Skeleton variant="text" width={100} height={17} sx={{ mb: 1 }} />
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                {[...Array(6)].map((_, i) => (
                  <Skeleton
                    key={i}
                    variant="rounded"
                    sx={{ aspectRatio: '1', borderRadius: 1 }}
                  />
                ))}
              </Box>
            </Box>
          </Stack>
        )}

        {error && !retrying && (
          <Stack alignItems="center" spacing={2} sx={{ py: 8, px: 2 }}>
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                bgcolor: '#FEF3F2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Iconify icon="eva:alert-circle-outline" width={28} sx={{ color: '#D92D20' }} />
            </Box>
            <Typography sx={{ color: ONYX, fontSize: 16, fontWeight: 600, textAlign: 'center' }}>
              Could not load profile
            </Typography>
            <Typography
              sx={{ color: MUTED_GREY, fontSize: 13, lineHeight: '18px', textAlign: 'center' }}
            >
              {error?.response?.data?.message ||
                'Something went wrong while loading this creator. Check your connection and try again.'}
            </Typography>
            <Button
              onClick={() => {
                setRetrying(true);
                mutate();
              }}
              startIcon={<Iconify icon="eva:refresh-outline" width={18} />}
              sx={{
                ...ACTION_BUTTON_SX,
                mt: 1,
              }}
            >
              Retry
            </Button>
          </Stack>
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
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Typography
                    noWrap
                    sx={{ color: ONYX, fontSize: 20, fontWeight: 600, lineHeight: '26px' }}
                  >
                    @{creator.username}
                  </Typography>
                  {creator.is_account_verified && (
                    <Iconify icon="material-symbols:verified" width={18} sx={{ color: BLUE }} />
                  )}
                </Stack>
                <Typography sx={{ color: MUTED_GREY, fontSize: 13, lineHeight: '17px' }}>
                  {[creator.category, creator.country].filter(Boolean).join(' · ') ||
                    'Instagram creator'}
                </Typography>
              </Box>
            </Stack>

            {/* Performance snapshot: computed from the creator's recent media. */}
            <Stack
              direction="row"
              sx={{
                columnGap: 3,
                rowGap: 1.5,
                flexWrap: 'wrap',
                p: 2,
                borderRadius: '12px',
                bgcolor: CARD_BG,
              }}
            >
              <DrawerStat label="FOLLOWERS" value={formatFollowerCount(creator.followers)} />
              <DrawerStat label="AVG LIKES" value={formatFollowerCount(creator.avgLikes)} />
              <DrawerStat label="AVG VIEWS" value={formatFollowerCount(creator.avgViews)} />
              <DrawerStat
                label="ENGAGEMENT RATE"
                value={formatEngagementRate(creator.engagementRate)}
              />
            </Stack>
            {(creator.avgLikes != null || creator.engagementRate != null) && (
              <Typography sx={{ color: MUTED_GREY, fontSize: 11, lineHeight: '15px', mt: -2 }}>
                Averages over the creator&apos;s recent posts. Engagement rate = (likes + comments
                + shares) per post ÷ followers.
              </Typography>
            )}

            {creator.biography && (
              <Typography sx={{ color: ONYX, fontSize: 13, lineHeight: '18px' }}>
                {creator.biography}
              </Typography>
            )}

            {(Array.isArray(creator.badges) ? creator.badges : []).length > 0 && (
              <Stack direction="row" sx={{ columnGap: 0.625, rowGap: 0.75, flexWrap: 'wrap' }}>
                {creator.badges.map((badge) => (
                  <Chip
                    key={String(badge)}
                    size="small"
                    label={String(badge)}
                    sx={{
                      height: 24,
                      bgcolor: CARD_BG,
                      color: ONYX,
                      borderRadius: 12,
                      pointerEvents: 'none',
                      '& .MuiChip-label': { px: 1, fontSize: 11, fontWeight: 500 },
                    }}
                  />
                ))}
              </Stack>
            )}

            <Stack direction="row" spacing={1}>
              <Button
                fullWidth
                type="button"
                disabled={!creator.canMessage}
                startIcon={<Iconify icon="material-symbols:send-outline" width={16} />}
                onClick={() => onMessage(creator)}
                sx={PRIMARY_BUTTON_SX}
              >
                {creator.canMessage ? 'Send Partnership Message' : 'Messaging Unavailable'}
              </Button>
              {creator.portfolio_url && (
                <Button
                  type="button"
                  component={Link}
                  href={creator.portfolio_url}
                  target="_blank"
                  rel="noopener"
                  sx={{ ...ACTION_BUTTON_SX, flex: '0 0 auto' }}
                >
                  Portfolio
                </Button>
              )}
            </Stack>

            {!creator.canMessage && (
              <Typography sx={{ color: MUTED_GREY, fontSize: 12, lineHeight: '16px', mt: -2 }}>
                Meta returned no messaging ID: the creator is not onboarded to the marketplace,
                has over 250K followers, or opted out of partnership messages.
              </Typography>
            )}

            {creator.has_brand_partnership_experience != null && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: '8px',
                  bgcolor: CARD_BG,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Iconify
                  icon={
                    creator.has_brand_partnership_experience
                      ? 'material-symbols:handshake-outline'
                      : 'material-symbols:info-outline'
                  }
                  width={18}
                  sx={{ color: ONYX, flex: '0 0 auto' }}
                />
                <Typography sx={{ color: ONYX, fontSize: 12, lineHeight: '16px' }}>
                  {creator.has_brand_partnership_experience
                    ? 'Has brand partnership experience in the past year'
                    : 'No brand partnership experience in the past year'}
                </Typography>
              </Box>
            )}

            {pastPartners.length > 0 && (
              <Box>
                <Typography sx={SECTION_LABEL_SX}>Past brand partners</Typography>
                <Stack direction="row" sx={{ columnGap: 0.625, rowGap: 0.75, flexWrap: 'wrap' }}>
                  {pastPartners.map((partner) => (
                    <Chip
                      key={String(partner)}
                      size="small"
                      label={String(partner)}
                      sx={{
                        height: 24,
                        bgcolor: '#FFFFFF',
                        border: `1px solid ${BORDER_GREY}`,
                        color: ONYX,
                        borderRadius: 12,
                        pointerEvents: 'none',
                        '& .MuiChip-label': { px: 1, fontSize: 11, fontWeight: 500 },
                      }}
                    />
                  ))}
                </Stack>
              </Box>
            )}

            {recentMedia.length > 0 && (
              <Box>
                <Typography sx={SECTION_LABEL_SX}>Recent media</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {recentMedia.slice(0, 9).map((media) => (
                    <MediaTile key={media.id} media={media} />
                  ))}
                </Box>
              </Box>
            )}

            {brandedMedia.length > 0 && (
              <Box>
                <Typography sx={SECTION_LABEL_SX}>Branded content</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                  {brandedMedia.slice(0, 6).map((media) => (
                    <MediaTile key={media.id} media={media} />
                  ))}
                </Box>
              </Box>
            )}

            {(creator.recentMessages || []).length > 0 && (
              <Box>
                <Divider sx={{ mb: 2, borderColor: BORDER_GREY }} />
                <Typography sx={SECTION_LABEL_SX}>Outreach history</Typography>
                <Stack spacing={1}>
                  {creator.recentMessages.map((message) => (
                    <Box key={message.id} sx={{ p: 1.5, borderRadius: '8px', bgcolor: CARD_BG }}>
                      <Typography noWrap sx={{ color: ONYX, fontSize: 12, lineHeight: '16px' }}>
                        {message.text || `[${message.attachmentType || 'attachment'}]`}
                      </Typography>
                      <Typography sx={{ color: MUTED_GREY, fontSize: 11, lineHeight: '15px' }}>
                        {message.sentBy?.name} · {new Date(message.createdAt).toLocaleString()}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}

SourcingCreatorDrawer.propTypes = {
  username: PropTypes.string,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onMessage: PropTypes.func.isRequired,
};
