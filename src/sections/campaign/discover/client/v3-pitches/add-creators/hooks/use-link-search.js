import { useMemo } from 'react';

import { validateProfileLink } from '../../guest-extraction/profile-link-validation';
import {
  creatorHandles,
  parseProfileQuery,
} from '../../../../admin/masterlist-sheet/profile-search';

const notice = (id, message) => [{ kind: 'notice', id, message }];

export default function useLinkSearch({ pitches, creators, enabled }) {
  const masterlistHandles = useMemo(() => {
    const handles = new Set();
    (pitches || []).forEach((pitch) => creatorHandles(pitch).forEach((h) => handles.add(h)));
    return handles;
  }, [pitches]);

  const platformCreatorsByHandle = useMemo(() => {
    const byHandle = new Map();
    if (!enabled) return byHandle;
    (creators || [])
      .filter(
        (item) =>
          item.status === 'active' && item.creator?.isFormCompleted && !item.creator?.isGuest
      )
      .forEach((creator) => {
        creatorHandles({ user: creator }).forEach((handle) => {
          byHandle.set(handle, [...(byHandle.get(handle) || []), creator]);
        });
      });
    return byHandle;
  }, [enabled, creators]);

  const conflictOf = (row) => {
    const handle = parseProfileQuery(row.canonicalProfileUrl ?? row.profileLink)?.handle;
    if (!handle) return null;
    if (masterlistHandles.has(handle)) {
      return `@${handle} is already in the Creator Master List.`;
    }
    const onPlatform = platformCreatorsByHandle.get(handle)?.[0];
    if (onPlatform) {
      return `@${handle} is on Cult Creative as ${onPlatform.name}. Remove this row and search for them instead.`;
    }
    return null;
  };

  const linkSearchOptions = (profile, input, options, isAddedBelow) => {
    if (profile.notProfile) {
      return notice(
        'notice:not-profile',
        "That link isn't a profile. Paste the creator's profile link."
      );
    }
    const { handle } = profile;
    const onPlatform = platformCreatorsByHandle.get(handle) || [];
    if (onPlatform.length) {
      const pickable = new Set(options.map((option) => option.id));
      const shown = onPlatform.filter((creator) => pickable.has(creator.id));
      return shown.length
        ? shown
        : notice('notice:in-dialog', `@${handle} is already added above.`);
    }
    if (!validateProfileLink(input.trim()).ok) return [];
    if (masterlistHandles.has(handle)) {
      return notice('notice:taken', `@${handle} is already in the Creator Master List.`);
    }
    if (isAddedBelow(handle)) {
      return notice('notice:in-dialog', `@${handle} is already added below.`);
    }
    return [{ kind: 'guest', id: `guest:${handle}`, handle, link: input.trim() }];
  };

  return { conflictOf, linkSearchOptions };
}
