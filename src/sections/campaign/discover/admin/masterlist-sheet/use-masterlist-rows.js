import { useMemo } from 'react';

import useGetV3Pitches from 'src/hooks/use-get-v3-pitches';
import useGetActiveCreditTiers from 'src/hooks/use-get-active-credit-tiers';

import { titleCaseName } from 'src/utils/format-name';
import { storedProfileLink } from 'src/utils/platform-metric';
import { createSocialProfileUrl, extractUsernameFromProfileLink } from 'src/utils/media-kit-utils';

import { creatorHandles } from './profile-search';
import {
  resolveRowTier,
  resolveRowMetrics,
} from '../../client/v3-pitches/resolve-pitch-platform-stats';
import {
  STATUS_META,
  STATUS_GROUPS,
  UNKNOWN_STATUS,
  VISIBLE_STATUSES,
  PITCH_TYPE_LABELS,
} from './config';

const canonical = (status) =>
  String(status || '')
    .toUpperCase()
    .replace(/\s+/g, '_');

/**
 * Pitches plus shortlisted creators that never had a pitch record, the same
 * merge the old master list does, so both views list the same creators.
 */
function pitchType(pitch) {
  const typeLabel = PITCH_TYPE_LABELS[pitch.type] ?? pitch.type ?? null;
  const invited = pitch.isInvited || pitch.status === 'INVITED' || pitch.acceptedInviteByCreatorId;
  const typeDetail = pitch.type === 'shortlisted' && invited ? '(Discovery Tool)' : null;
  return { typeLabel, typeDetail };
}

function mergeWithShortlisted(pitches, campaign) {
  const shortlisted = campaign?.shortlisted || [];
  const byUserId = new Map(shortlisted.filter((s) => s.userId).map((s) => [s.userId, s]));
  const pitchUserIds = new Set(pitches.map((p) => p.userId));

  const enriched = pitches.map((pitch) => {
    const sc = byUserId.get(pitch.userId);
    if (!sc) return pitch;
    return {
      ...pitch,
      _shortlistedCreator: sc,
      _creditTier: sc.creditTier || pitch._creditTier,
      _creditPerVideo: sc.creditPerVideo ?? pitch._creditPerVideo,
      selectedPlatform: sc.selectedPlatform ?? pitch.selectedPlatform,
    };
  });

  const shortlistOnly = shortlisted
    .filter((sc) => sc.userId && !pitchUserIds.has(sc.userId))
    .map((sc) => ({
      id: `shortlisted-${sc.id}`,
      type: 'shortlisted',
      campaignId: campaign?.id,
      userId: sc.userId,
      status: 'APPROVED',
      displayStatus: 'APPROVED',
      createdAt: sc.shortlisted_date || sc.createdAt,
      ugcCredits: sc.ugcVideos,
      adminComments: sc.adminComments,
      user: sc.user,
      _isShortlistedOnly: true,
      _shortlistedCreator: sc,
      _creditTier: sc.creditTier,
      _creditPerVideo: sc.creditPerVideo,
      selectedPlatform: sc.selectedPlatform,
    }));

  return [...enriched, ...shortlistOnly];
}

function productsFor(userId, logistics) {
  const items = (logistics || []).find((l) => l.creatorId === userId)?.deliveryDetails?.items ?? [];
  return items
    .map(({ product, quantity }) =>
      quantity > 1 ? `${product?.productName} (${quantity})` : product?.productName
    )
    .filter(Boolean)
    .join(', ');
}

function toRow(pitch, campaign, tiers) {
  const creator = pitch.user?.creator;
  const metrics = resolveRowMetrics(pitch, campaign);
  const tier = resolveRowTier(pitch, campaign, tiers);
  const { platform } = metrics;

  // Only Instagram and TikTok have connected accounts; Threads relies on the saved link.
  const stats = { tiktok: creator?.tiktokUser, instagram: creator?.instagramUser }[platform];
  const profileLink =
    storedProfileLink(creator, platform) || creator?.profileLink || pitch.user?.profileLink;
  const username =
    stats?.username || (profileLink ? extractUsernameFromProfileLink(profileLink) : null);

  // Same rule as AddCreatorModal: videos x credits per video (1 outside credit tiers).
  const videos = pitch._shortlistedCreator?.ugcVideos ?? pitch.ugcCredits ?? null;
  const perVideo = campaign?.isCreditTier ? tier?.creditsPerVideo || 1 : 1;
  let credits = null;
  if (videos != null) credits = videos * perVideo;
  else if (campaign?.isCreditTier) credits = tier?.creditsPerVideo ?? null;

  let status = canonical(pitch.displayStatus || pitch.status);
  if (status === 'APPROVED' && pitch.isInvited) status = 'INVITED';
  const meta = STATUS_META[status] || UNKNOWN_STATUS;

  return {
    id: pitch.id,
    pitch,
    name: titleCaseName(pitch.user?.name) || 'Unnamed creator',
    // Placeholder creator added by profile link, not a registered account yet.
    isGuest: Boolean(creator?.isGuest || pitch.user?.status === 'guest'),
    // Profile photo, else the connected Instagram/TikTok picture.
    photoURL:
      pitch.user?.photoURL ||
      creator?.instagramUser?.profile_picture_url ||
      creator?.tiktokUser?.avatar_url ||
      null,
    platform,
    username,
    // Every handle the creator goes by, so a pasted profile link finds them on any platform.
    handles: creatorHandles(pitch, username),
    profileUrl: createSocialProfileUrl(username, platform) || profileLink || null,
    followers: metrics.followerCount,
    engagementRate: metrics.engagementRate,
    tierName: tier?.name ?? null,
    credits,
    status,
    statusLabel: meta.label,
    statusColor: meta.color,
    group: STATUS_GROUPS.find((g) => g.statuses.includes(status))?.key ?? 'pending',
    outreachStatus: pitch.outreachStatus ?? null,
    products: productsFor(pitch.userId, campaign?.logistics),
    creatorId: pitch.userId || pitch.user?.id,
    // Guest creators get placeholder emails, which would only mislead.
    email: creator?.isGuest ? '' : pitch.user?.email || '',
    phone: pitch.user?.phoneNumber || '',
    createdAt: pitch.createdAt,
    ...pitchType(pitch),
  };
}

/**
 * `preset` ({ pitches, tiers }) supplies the data instead of fetching it: the public approval
 * sheet gets both from its link endpoint because the visitor has no login.
 */
export default function useMasterlistRows(campaign, preset = null) {
  const fetched = useGetV3Pitches(campaign?.id, null, { enabled: !preset });
  const { tiers: fetchedTiers } = useGetActiveCreditTiers({ enabled: !preset });

  const pitches = preset ? preset.pitches : fetched.pitches;
  const tiers = preset ? preset.tiers : fetchedTiers;
  const isLoading = preset ? false : fetched.isLoading;
  const isError = preset ? undefined : fetched.isError;
  const mutate = preset ? preset.mutate : fetched.mutate;

  const merged = useMemo(() => mergeWithShortlisted(pitches || [], campaign), [pitches, campaign]);

  const rows = useMemo(
    () =>
      merged
        .filter((p) => VISIBLE_STATUSES.includes(canonical(p.displayStatus || p.status)))
        .map((p) => toRow(p, campaign, tiers)),
    [merged, campaign, tiers]
  );

  return { rows, tiers, isLoading, isError, mutate };
}
