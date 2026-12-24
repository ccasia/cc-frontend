// Meta Creator Discovery API filter values.
// These are Meta's fixed buckets — arbitrary numbers are rejected by the API.

// ─── Cult Creative house tokens (mirrors discovery-tool/creator-helpers.js) ──
// Same palette as the Creator Discovery Tool so admins read both as one family.
export const ONYX = '#231F20';
export const BLUE = '#1340FF';
export const CARD_BG = '#F5F5F5';
export const BORDER_GREY = '#EBEBEB';
export const MUTED_GREY = '#8E8E93';
export const PLACEHOLDER_GREY = '#B0B0B0';

// Chunky house action button (discovery-tool ACTION_BUTTON_SX): dark slab with
// an inset bottom shadow that lightens on hover, the "pressable" admin button.
export const ACTION_BUTTON_SX = {
  height: 32,
  px: 1.5,
  bgcolor: '#3A3A3C',
  borderRadius: '6px',
  boxShadow: 'inset 0px -3px 0px rgba(0, 0, 0, 0.45)',
  color: '#FFFFFF',
  fontSize: 13,
  fontWeight: 600,
  lineHeight: '17px',
  textTransform: 'none',
  '&:hover': {
    bgcolor: '#3A3A3C',
    boxShadow: 'inset 0px -3px 0px rgba(0, 0, 0, 0.35)',
  },
  '&.Mui-disabled': {
    bgcolor: '#D9D9D9',
    boxShadow: 'none',
    color: '#FFFFFF',
  },
};

// The one BLUE accent: outreach is the tool's primary action.
export const PRIMARY_BUTTON_SX = {
  ...ACTION_BUTTON_SX,
  bgcolor: BLUE,
  '&:hover': {
    bgcolor: BLUE,
    boxShadow: 'inset 0px -3px 0px rgba(0, 0, 0, 0.35)',
  },
  '&.Mui-disabled': {
    bgcolor: '#D9D9D9',
    boxShadow: 'none',
    color: '#FFFFFF',
  },
};

// 48px white input, matching the discovery filter bar.
export const INPUT_SX = {
  height: 48,
  bgcolor: '#FFFFFF',
  borderRadius: '8px',
  '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER_GREY },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: BORDER_GREY },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: ONYX,
    borderWidth: 1,
  },
  fontSize: 14,
  color: ONYX,
  '& input::placeholder': { color: PLACEHOLDER_GREY, opacity: 1 },
};

export const FOLLOWER_BUCKETS = [
  { value: 0, label: '0' },
  { value: 10000, label: '10K' },
  { value: 25000, label: '25K' },
  { value: 50000, label: '50K' },
  { value: 75000, label: '75K' },
  { value: 100000, label: '100K' },
  { value: 250000, label: '250K' },
  { value: 1000000, label: '1M' },
];

export const AGE_BUCKETS = [
  { value: '18_to_24', label: '18 to 24' },
  { value: '25_to_34', label: '25 to 34' },
  { value: '35_to_44', label: '35 to 44' },
  { value: '45_to_54', label: '45 to 54' },
  { value: '55_to_64', label: '55 to 64' },
  { value: '65_and_above', label: '65 and above' },
];

export const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export const INTEREST_CATEGORIES = [
  { value: 'ANIMALS_AND_PETS', label: 'Animals & Pets' },
  { value: 'BOOKS_AND_LITERATURE', label: 'Books & Literature' },
  { value: 'BUSINESS_FINANCE_AND_ECONOMICS', label: 'Business & Finance' },
  { value: 'EDUCATION_AND_LEARNING', label: 'Education' },
  { value: 'BEAUTY', label: 'Beauty' },
  { value: 'FASHION', label: 'Fashion' },
  { value: 'FITNESS_AND_WORKOUTS', label: 'Fitness' },
  { value: 'FOOD_AND_DRINK', label: 'Food & Drink' },
  { value: 'GAMES_PUZZLES_AND_PLAY', label: 'Gaming' },
  { value: 'HISTORY_AND_PHILOSOPHY', label: 'History & Philosophy' },
  { value: 'HOLIDAYS_AND_CELEBRATIONS', label: 'Holidays & Celebrations' },
  { value: 'HOME_AND_GARDEN', label: 'Home & Garden' },
  { value: 'MUSIC_AND_AUDIO', label: 'Music & Audio' },
  { value: 'PERFORMING_ARTS', label: 'Performing Arts' },
  { value: 'SCIENCE_AND_TECH', label: 'Science & Tech' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'TV_AND_MOVIES', label: 'TV & Movies' },
  { value: 'TRAVEL_AND_LEISURE_ACTIVITIES', label: 'Travel & Leisure' },
  { value: 'VEHICLES_AND_TRANSPORTATION', label: 'Vehicles' },
  { value: 'VISUAL_ARTS_ARCHITECTURE_AND_CRAFTS', label: 'Visual Arts & Crafts' },
];

export const POST_ACTIVITY_OPTIONS = [
  { value: 'last_7_days', label: 'Posted in last 7 days' },
  { value: 'last_30_days', label: 'Posted in last 30 days' },
  { value: 'last_90_days', label: 'Posted in last 90 days' },
];

// Common Southeast Asia markets first; extend as needed.
export const COUNTRY_OPTIONS = [
  { value: 'MY', label: 'Malaysia' },
  { value: 'SG', label: 'Singapore' },
  { value: 'ID', label: 'Indonesia' },
  { value: 'TH', label: 'Thailand' },
  { value: 'PH', label: 'Philippines' },
  { value: 'VN', label: 'Vietnam' },
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'AU', label: 'Australia' },
];

export const formatFollowerCount = (count) => {
  if (count == null || Number.isNaN(Number(count))) return '—';
  const value = Number(count);
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(value);
};

// ─── TikTok One Creator Marketplace filter values ────────────────────────────
// TikTok only accepts country codes from one regional group per search.
export const TT_COUNTRY_OPTIONS = [
  { value: 'MY', label: 'Malaysia', region: 'other' },
  { value: 'SG', label: 'Singapore', region: 'other' },
  { value: 'ID', label: 'Indonesia', region: 'other' },
  { value: 'TH', label: 'Thailand', region: 'other' },
  { value: 'PH', label: 'Philippines', region: 'other' },
  { value: 'VN', label: 'Vietnam', region: 'other' },
  { value: 'TW', label: 'Taiwan', region: 'other' },
  { value: 'JP', label: 'Japan', region: 'other' },
  { value: 'KR', label: 'South Korea', region: 'other' },
  { value: 'AU', label: 'Australia', region: 'other' },
  { value: 'AE', label: 'United Arab Emirates', region: 'other' },
  { value: 'SA', label: 'Saudi Arabia', region: 'other' },
  { value: 'US', label: 'United States', region: 'us' },
  { value: 'GB', label: 'United Kingdom', region: 'europe' },
  { value: 'DE', label: 'Germany', region: 'europe' },
  { value: 'FR', label: 'France', region: 'europe' },
];

export const TT_FOLLOWER_AGES = ['18-24', '25-34', '35-44', '45-54', '55+'].map((value) => ({
  value,
  label: value,
}));

export const TT_GENDER_RATIOS = [
  { value: 'FEMALE_50', label: 'Over 50% female' },
  { value: 'FEMALE_70', label: 'Over 70% female' },
  { value: 'MALE_50', label: 'Over 50% male' },
  { value: 'MALE_70', label: 'Over 70% male' },
];

export const TT_CREATOR_FLAGS = [
  { value: 'highlyResponsive', label: 'Highly responsive' },
  { value: 'highlyActive', label: 'Highly active' },
  { value: 'highPotentialToDriveSales', label: 'Drives sales' },
  { value: 'highQualityContentCreator', label: 'High-quality content' },
];

export const TT_SORT_OPTIONS = [
  { value: 'RELEVANCE', label: 'Relevance' },
  { value: 'FOLLOWERS', label: 'Followers' },
  { value: 'MEDIAN_VIEWS', label: 'Median views' },
  { value: 'ENGAGEMENT_RATE', label: 'Engagement rate' },
];

export const TT_CREATOR_LABEL_NAMES = {
  HIGHLY_RESPONSIVE: 'Highly responsive',
  HIGHLY_ACTIVE: 'Highly active',
  HIGH_POTENTIAL_TO_DRIVE_SALES: 'Drives sales',
  HIGH_QUALITY_CONTENT_CREATOR: 'High-quality content',
};

export const formatEngagementRate = (rate) =>
  rate == null || !Number.isFinite(Number(rate)) ? '—' : `${Number(rate).toFixed(2)}%`;

export const formatPrice = (amount, currency) =>
  amount == null ? '—' : `${currency || 'USD'} ${Number(amount).toLocaleString()}`;
