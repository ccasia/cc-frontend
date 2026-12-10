import { it, expect, describe } from 'vitest';

import { resolveFollowerReading, describeFollowerSource } from './follower-reading';

const creator = {
  instagramUser: { followers_count: 9000 },
  tiktokUser: { follower_count: 0 },
  manualInstagramFollowerCount: 2224,
  manualTiktokFollowerCount: 2224,
};
const unconnected = { ...creator, instagramUser: null, tiktokUser: null };

describe('resolveFollowerReading', () => {
  it.each([
    [
      'a superadmin override beats everything',
      { platform: 'instagram', creator, override: 777 },
      777,
      'override',
    ],
    [
      'a locked shortlist count beats the connected account',
      {
        platform: 'instagram',
        creator,
        shortlist: { selectedPlatform: 'instagram', followerCount: 500, creditTierId: 't' },
      },
      500,
      'locked',
    ],
    [
      'the connected account beats an unlocked shortlist',
      { platform: 'instagram', creator, shortlist: { followerCount: 500 } },
      9000,
      'connected',
    ],
    [
      'a connected account reporting 0 falls through to the scrape',
      {
        platform: 'tiktok',
        creator,
        pitch: { selectedPlatform: 'tiktok', followerCount: '11500' },
      },
      11500,
      'pitch',
    ],
    [
      'a running scrape hides a stale saved count',
      {
        platform: 'tiktok',
        creator: unconnected,
        pitch: { selectedPlatform: 'tiktok', pendingExtractionId: 'x' },
      },
      0,
      'pending',
    ],
    [
      'the saved count comes after the campaign counts',
      {
        platform: 'tiktok',
        creator: unconnected,
        pitch: { selectedPlatform: 'instagram', followerCount: '600' },
      },
      2224,
      'saved',
    ],
    ['Threads reads only snapshots', { platform: 'threads', creator }, 0, 'none'],
  ])('%s', (_label, input, followerCount, source) => {
    expect(resolveFollowerReading(input)).toEqual({ followerCount, source });
  });
});

describe('describeFollowerSource', () => {
  const thisYear = new Date().getFullYear();
  const readings = [
    {
      platform: 'tiktok',
      followerCount: 11500,
      source: 'SCRAPE',
      createdAt: `${thisYear}-12-09T14:25:55Z`,
    },
    {
      platform: 'instagram',
      followerCount: 2224,
      source: 'BACKFILL',
      createdAt: `${thisYear}-09-22T09:00:00Z`,
    },
    {
      platform: null,
      followerCount: 300,
      source: 'ADMIN_TYPED',
      createdAt: '2025-03-01T09:00:00Z',
    },
  ];
  const describeAs = (source, followerCount, platform) =>
    describeFollowerSource({ source, followerCount, platform, readings });

  it('names the latest reading behind a saved or campaign count', () => {
    expect(describeAs('saved', 11500, 'tiktok')).toBe('Scraped 9 Dec');
    expect(describeAs('pitch', 11500, 'tiktok')).toBe('Scraped 9 Dec');
    expect(describeAs('legacy', 300, 'instagram')).toBe('Typed by an admin 1 Mar 2025');
  });

  it('says nothing when the reading does not match or its origin is unknown', () => {
    expect(describeAs('pitch', 9999, 'tiktok')).toBeNull();
    expect(describeAs('saved', 2224, 'instagram')).toBeNull();
    expect(describeAs('none', 0, 'tiktok')).toBeNull();
  });

  it('labels counts that do not come from a reading', () => {
    expect(describeAs('connected', 9000, 'instagram')).toBe('From connected account');
    expect(describeAs('locked', 500, 'instagram')).toBe('Priced at approval');
    expect(describeAs('pending', 0, 'tiktok')).toBe('Scrape in progress');
  });
});
