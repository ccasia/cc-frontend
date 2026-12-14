import { useMemo } from 'react';

import { useGetAllCreators } from 'src/api/creator';

import { useGuestCreatorModalStore } from '../store/use-guest-creator-modal-store';
import {
  creatorHandles,
  parseProfileQuery,
} from '../../../../admin/masterlist-sheet/profile-search';

export default function useLinkOptions(campaign) {
  const { data: allCreators, isLoading: creatorsLoading } = useGetAllCreators();
  const profileLink = useGuestCreatorModalStore((s) => s.form.profileLink);
  const selectedCreatorId = useGuestCreatorModalStore((s) => s.selectedCreatorId);

  const availableCreators = useMemo(() => {
    if (!allCreators || !campaign) return [];
    const shortlistedIds = new Set((campaign?.shortlisted || []).map((s) => s.userId));
    return allCreators.filter(
      (creator) =>
        creator.status === 'active' &&
        creator.creator?.isFormCompleted &&
        !creator.creator?.isGuest &&
        !shortlistedIds.has(creator.id)
    );
  }, [allCreators, campaign]);

  const guestHandle = useMemo(() => parseProfileQuery(profileLink)?.handle ?? null, [profileLink]);

  const matchingCreators = useMemo(
    () =>
      guestHandle
        ? availableCreators.filter((creator) =>
            creatorHandles({ user: creator }).includes(guestHandle)
          )
        : [],
    [availableCreators, guestHandle]
  );

  const matchingCreatorIds = useMemo(
    () => new Set(matchingCreators.map((creator) => creator.id)),
    [matchingCreators]
  );

  const linkOptions = useMemo(
    () => [
      ...matchingCreators,
      ...availableCreators.filter((creator) => !matchingCreatorIds.has(creator.id)),
    ],
    [availableCreators, matchingCreators, matchingCreatorIds]
  );

  const selectedCreator = useMemo(
    () => availableCreators.find((creator) => creator.id === selectedCreatorId) ?? null,
    [availableCreators, selectedCreatorId]
  );

  return { creatorsLoading, linkOptions, matchingCreators, matchingCreatorIds, selectedCreator };
}
