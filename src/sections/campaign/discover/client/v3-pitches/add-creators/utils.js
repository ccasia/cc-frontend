import {
  metricError,
  isKnownPlatform,
  RECENT_VIEWS_HINT,
  storedProfileLink,
  hasSafePrimaryMetric,
  isRecentViewsPlatform,
} from 'src/utils/platform-metric';

import { SCRAPE_HINTS } from './constants';
import { extractionErrorCopy } from '../guest-extraction/extraction-error-copy';

export const getSourceFeedback = (row) => {
  if (
    row.saveError?.code === 'FALLBACK_NOT_ALLOWED' ||
    row.error?.code === 'FALLBACK_NOT_ALLOWED'
  ) {
    return SCRAPE_HINTS.FAILED;
  }
  return row.saveError?.message || extractionErrorCopy(row) || SCRAPE_HINTS[row.status] || '';
};

export const normalizeSaveErrorBody = (error) =>
  error?.response?.data ?? (error && typeof error === 'object' ? error : null);

export const getPlatformSaveResult = (rows, body) => {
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

export const getPlatformFollowerCount = (creator, selectedPlatform) => {
  if (!creator || isRecentViewsPlatform(selectedPlatform)) return 0;

  const igFollowers = creator?.creator?.instagramUser?.followers_count || 0;
  const tkFollowers = creator?.creator?.tiktokUser?.follower_count || 0;
  const hasInstagramConnected = !!creator?.creator?.instagramUser;
  const hasTiktokConnected = !!creator?.creator?.tiktokUser;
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

export const getPlatformEngagementRate = (creator, selectedPlatform) => {
  if (!creator || isRecentViewsPlatform(selectedPlatform)) return null;
  const isTiktok = selectedPlatform === 'tiktok';
  const connected = isTiktok ? creator?.creator?.tiktokUser : creator?.creator?.instagramUser;
  const manualRate = isTiktok
    ? creator?.creator?.manualTiktokEngagementRate
    : creator?.creator?.manualInstagramEngagementRate;
  const rate = connected ? connected.engagement_rate : manualRate;
  if (rate == null) return null;
  return String(Number(Number(rate).toFixed(2)));
};

export const hasMediaKitForPlatform = (creator, selectedPlatform) => {
  if (!creator) return false;
  if (selectedPlatform === 'tiktok') return !!creator?.creator?.tiktokUser;
  if (selectedPlatform === 'threads') return false;
  return !!creator?.creator?.instagramUser;
};

export const getStoredProfileLink = (creator, platform) =>
  storedProfileLink(creator?.creator, platform);

export const metricFieldProps = (row) => {
  const isViews = isRecentViewsPlatform(row.selectedPlatform);
  const value = String(row.engagementRate ?? '').trim();
  const invalid =
    !row.hasMediaKit && value.length > 0 && !hasSafePrimaryMetric(row.selectedPlatform, value);
  if (invalid) return { error: true, helperText: metricError(row.selectedPlatform) };
  return isViews ? { helperText: RECENT_VIEWS_HINT } : {};
};

export const getDefaultPlatformFromMediaKit = (creator) => {
  if (creator?.creator?.instagramUser) return 'instagram';
  if (creator?.creator?.tiktokUser) return 'tiktok';
  return '';
};

export const getConnectedPlatformValues = (creator) => {
  const values = [];
  if (creator?.creator?.instagramUser) values.push('instagram');
  if (creator?.creator?.tiktokUser) values.push('tiktok');
  return values;
};

export const formatFollowerCountDisplay = (value) => {
  if (value === '' || value === undefined) return '';
  const n = Number(value);
  if (Number.isNaN(n)) return '';
  return n.toLocaleString();
};

export const resolveInitialPlatformForCreator = (creator, previousPlatform) => {
  if (!creator) return '';

  if (isKnownPlatform(previousPlatform)) {
    return previousPlatform;
  }

  const connected = getConnectedPlatformValues(creator);
  if (connected.length === 0) return '';

  return getDefaultPlatformFromMediaKit(creator);
};

export const getCreditsRemaining = (campaign) => {
  if (campaign?.campaignCredits == null) return null;

  const isCreditTier = campaign?.isCreditTier === true;

  const sentAgreementUserIds = new Set(
    (campaign?.creatorAgreement || []).filter((a) => a.isSent).map((a) => a.userId)
  );

  const utilizedCredits = (campaign?.shortlisted || []).reduce((total, creator) => {
    if (sentAgreementUserIds.has(creator.userId) && creator.user?.creator?.isGuest !== true) {
      const videos = creator.ugcVideos || 0;
      const creditsPerVideo = isCreditTier ? creator.creditPerVideo || 1 : 1;
      return total + videos * creditsPerVideo;
    }
    return total;
  }, 0);

  return Math.max(0, campaign.campaignCredits - utilizedCredits);
};
