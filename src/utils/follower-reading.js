import dayjs from 'dayjs';

// Mirrors resolveFollowerReading in cc-backend (src/utils/followerReading.ts). Keep the order in step.
//
// 1. A superadmin's typed count.
// 2. The shortlist count a saved campaign tier was priced on.
// 3. The connected Instagram/TikTok account.
// 4. Nothing while a scrape for this platform is still running (only a typed seed).
// 5. The campaign's own counts: shortlist, then pitch.
// 6. The creator's saved per-platform count, then the general manual count.
// 7. A count any admin typed, when nothing else is known.

export const DEFAULT_AGREEMENT_PLATFORM = 'instagram';

export const toFollowerCount = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  const raw = String(value ?? '').trim();
  if (!raw || raw.startsWith('-')) return 0;
  const parsed = parseInt(raw.replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const isForPlatform = (snapshot, platform) =>
  Boolean(snapshot) && (snapshot.selectedPlatform || DEFAULT_AGREEMENT_PLATFORM) === platform;

const snapshotCount = (snapshot, platform) =>
  isForPlatform(snapshot, platform) ? toFollowerCount(snapshot.followerCount) : 0;

export const resolveFollowerReading = ({
  platform,
  creator,
  shortlist,
  pitch,
  override,
  seed,
  legacyCount,
}) => {
  const reading = (followerCount, source) => ({ followerCount, source });

  const overrideCount = toFollowerCount(override);
  if (overrideCount) return reading(overrideCount, 'override');

  const shortlistCount = snapshotCount(shortlist, platform);
  if (shortlistCount && shortlist?.creditTierId) return reading(shortlistCount, 'locked');

  const isThreads = platform === 'threads';
  const connected = isThreads
    ? 0
    : toFollowerCount(
        platform === 'tiktok'
          ? creator?.tiktokUser?.follower_count
          : creator?.instagramUser?.followers_count
      );
  if (connected) return reading(connected, 'connected');

  const seedCount = toFollowerCount(seed);
  if (pitch?.pendingExtractionId && isForPlatform(pitch, platform)) {
    return seedCount ? reading(seedCount, 'seed') : reading(0, 'pending');
  }

  if (shortlistCount) return reading(shortlistCount, 'shortlist');

  const pitchCount = snapshotCount(pitch, platform);
  if (pitchCount) return reading(pitchCount, 'pitch');

  const saved = isThreads
    ? 0
    : toFollowerCount(
        platform === 'tiktok'
          ? creator?.manualTiktokFollowerCount
          : creator?.manualInstagramFollowerCount
      );
  if (saved) return reading(saved, 'saved');

  const legacy = toFollowerCount(legacyCount);
  if (legacy) return reading(legacy, 'legacy');

  if (seedCount) return reading(seedCount, 'seed');
  return reading(0, 'none');
};

const READING_LABELS = {
  SCRAPE: 'Scraped',
  ADMIN_TYPED: 'Typed by an admin',
  SUPERADMIN_OVERRIDE: 'Set by a superadmin',
  CREATOR_TYPED: 'Given by the creator',
  GUEST_COPY: 'Copied from guest profile',
};

const formatReadingDate = (date) => {
  const day = dayjs(date);
  return day.format(day.year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY');
};

// Where a resolved count came from, e.g. "Scraped 9 Dec". `readings` are the creator's latest
// saved readings (newest first). Null when the origin is unknown, such as a backfilled count.
export const describeFollowerSource = ({ source, followerCount, platform, readings }) => {
  if (source === 'connected') return 'From connected account';
  if (source === 'locked') return 'Priced at approval';
  if (source === 'pending') return 'Scrape in progress';
  if (!['shortlist', 'pitch', 'saved', 'legacy'].includes(source)) return null;

  const readingPlatform = source === 'legacy' ? null : platform;
  const reading = readings?.find((item) => (item.platform ?? null) === readingPlatform);
  // A campaign count can predate the latest reading; only label it when they agree.
  if (!reading || toFollowerCount(reading.followerCount) !== followerCount) return null;

  const label = READING_LABELS[reading.source];
  return label ? `${label} ${formatReadingDate(reading.createdAt)}` : null;
};
