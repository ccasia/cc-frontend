import { useMemo, useCallback } from 'react';

import { useGetAllCreators } from 'src/api/creator';

import { useGuestCreatorModalStore } from '../store/use-guest-creator-modal-store';
import {
  creatorHandles,
  normalizeHandle,
  parseProfileQuery,
} from '../../../../admin/masterlist-sheet/profile-search';

export const handlesOf = (user) => [
  ...new Set([
    ...creatorHandles({ user }),
    ...[user?.creator?.instagram, user?.creator?.tiktok].filter(Boolean).map(normalizeHandle),
  ]),
];

export default function useLinkOptions(campaign) {
  const linkStepOpen = useGuestCreatorModalStore((s) => s.linkStepOpen);
  const { data: allCreators, isLoading: creatorsLoading } = useGetAllCreators(linkStepOpen);
  const profileLink = useGuestCreatorModalStore((s) => s.form.profileLink);
  const selectedCreatorId = useGuestCreatorModalStore((s) => s.selectedCreatorId);

  const onCampaignIds = useMemo(
    () =>
      new Set([
        ...(campaign?.shortlisted || []).map((s) => s.userId),
        ...(campaign?.pitch || []).map((p) => p.userId),
      ]),
    [campaign]
  );

  const isOnCampaign = useCallback((creator) => onCampaignIds.has(creator?.id), [onCampaignIds]);

  const platformCreators = useMemo(() => {
    if (!allCreators || !campaign) return [];
    return allCreators.filter(
      (creator) =>
        creator.status === 'active' && creator.creator?.isFormCompleted && !creator.creator?.isGuest
    );
  }, [allCreators, campaign]);

  const availableCreators = useMemo(
    () => platformCreators.filter((creator) => !isOnCampaign(creator)),
    [platformCreators, isOnCampaign]
  );

  const guestHandle = useMemo(() => parseProfileQuery(profileLink)?.handle ?? null, [profileLink]);

  const matchingCreators = useMemo(
    () =>
      guestHandle
        ? availableCreators.filter((creator) => handlesOf(creator).includes(guestHandle))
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
      ...platformCreators.filter((creator) => !matchingCreatorIds.has(creator.id)),
    ],
    [platformCreators, matchingCreators, matchingCreatorIds]
  );

  const selectedCreator = useMemo(
    () => availableCreators.find((creator) => creator.id === selectedCreatorId) ?? null,
    [availableCreators, selectedCreatorId]
  );

  const handleMismatch = Boolean(
    guestHandle && selectedCreator && !handlesOf(selectedCreator).includes(guestHandle)
  );

  return {
    guestHandle,
    handleMismatch,
    creatorsLoading,
    linkOptions,
    isOnCampaign,
    matchingCreators,
    matchingCreatorIds,
    selectedCreator,
  };
}
