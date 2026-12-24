import { extractUsernameFromProfileLink } from 'src/utils/media-kit-utils';

// Searching the sheet by a pasted profile link or @handle: CS check whether a creator is already
// on the list by pasting their Instagram / TikTok / Threads URL, as they do in Google Sheets.

const SOCIAL_HOST = /(?:^|[./])(?:instagram\.com|tiktok\.com|threads\.(?:com|net))/i;
const HANDLE_ONLY = /^@[\w.]+$/;
// Instagram links to a post, not a profile: the path has no username in it.
const INSTAGRAM_POST = /instagram\.com\/(?:p|reels?|tv)\//i;
// TikTok profile links always have the @ (tiktok.com/@username).
const TIKTOK_NOT_PROFILE = /tiktok\.com(?!\/@)/i;

/** "@Jane.Doe" / "jane.doe" → "jane.doe", so handles compare however they were typed or saved. */
export const normalizeHandle = (handle) =>
  String(handle || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase();

/**
 * What a search box value means when it's a profile link or @handle:
 * { handle } for a profile, { notProfile: true } for a post or other non-profile link, null for plain text.
 */
export function parseProfileQuery(text) {
  const q = String(text || '').trim();
  if (!q) return null;
  if (HANDLE_ONLY.test(q)) return { handle: normalizeHandle(q) };
  if (!SOCIAL_HOST.test(q)) return null;
  if (INSTAGRAM_POST.test(q) || TIKTOK_NOT_PROFILE.test(q)) return { notProfile: true };
  const handle = normalizeHandle(extractUsernameFromProfileLink(q));
  return handle ? { handle } : { notProfile: true };
}

/** Every handle a creator goes by (connected accounts and saved profile links), normalized. */
export function creatorHandles(pitch, rowUsername) {
  const creator = pitch.user?.creator;
  const fromLinks = [
    creator?.instagramProfileLink,
    creator?.tiktokProfileLink,
    creator?.threadsProfileLink,
    creator?.profileLink,
    pitch.user?.profileLink,
  ].map((link) => (link ? extractUsernameFromProfileLink(link) : null));
  return [
    ...new Set(
      [creator?.instagramUser?.username, creator?.tiktokUser?.username, rowUsername, ...fromLinks]
        .filter(Boolean)
        .map(normalizeHandle)
    ),
  ];
}
