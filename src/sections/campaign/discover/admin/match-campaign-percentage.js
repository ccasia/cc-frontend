/* eslint-disable no-plusplus, no-nested-ternary -- moved as-is from campaign-creator-master-list-client.jsx, which disables the same rules */
import dayjs from 'dayjs';

/**
 * How well a creator fits the campaign's requirements, 0-100 (shown as "% MATCH WITH CAMPAIGN"
 * in the client's pitch popup). Half interests vs. creator persona, half age / gender / language.
 * Shared by the client Creator Master List and the Master List Sheet.
 */
export default function matchCampaignPercentage(pitch, campaign) {
  if (!pitch) return null;

  const creator = pitch?.user?.creator;
  const requirements = campaign?.campaignRequirement;

  if (!requirements || !creator) return 100; // Default to 100% if no requirements

  const calculateInterestMatchingPercentage = () => {
    if (!requirements?.creator_persona?.length || !creator?.interests?.length) return 0;

    // Convert creator interests to lowercase names
    const creatorInterests = creator.interests
      .map((int) => (typeof int === 'string' ? int.toLowerCase() : int?.name?.toLowerCase()))
      .filter(Boolean);

    // Count matching interests
    const matchingInterests = creatorInterests.filter((interest) =>
      requirements.creator_persona.map((p) => p.toLowerCase()).includes(interest)
    ).length;

    return (matchingInterests / requirements.creator_persona.length) * 100;
  };

  const calculateRequirementMatchingPercentage = () => {
    let matches = 0;
    let totalCriteria = 0;

    // Age check
    if (requirements?.age?.length) {
      totalCriteria++;
      const creatorAge = dayjs().diff(dayjs(creator.birthDate), 'year');
      const isAgeInRange = requirements.age.some((range) => {
        const [min, max] = range.split('-').map(Number);
        return creatorAge >= min && creatorAge <= max;
      });
      if (isAgeInRange) matches++;
    }

    // Gender check
    if (requirements?.gender?.length) {
      totalCriteria++;
      const creatorGender =
        creator.pronounce === 'he/him'
          ? 'male'
          : creator.pronounce === 'she/her'
            ? 'female'
            : 'nonbinary';
      if (requirements.gender.includes(creatorGender)) matches++;
    }

    // Language check
    if (requirements?.language?.length && creator.languages?.length) {
      totalCriteria++;
      const hasLanguageMatch = creator.languages.some((lang) =>
        requirements.language.map((l) => l.toLowerCase()).includes(lang.toLowerCase())
      );
      if (hasLanguageMatch) matches++;
    }

    return totalCriteria > 0 ? (matches / totalCriteria) * 100 : 0;
  };

  const interestMatch = calculateInterestMatchingPercentage();
  const requirementMatch = calculateRequirementMatchingPercentage();

  return Math.round(interestMatch * 0.5 + requirementMatch * 0.5);
}
