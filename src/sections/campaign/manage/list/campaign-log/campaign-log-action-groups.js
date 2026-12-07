// Sections for the Actions filter. `prefix` is dropped from item labels inside the section;
// `baseLabel` names the bare category (e.g. "Invoice") once its prefix is gone.
const ACTION_GROUPS = [
  { key: 'campaign', label: 'Campaign', icon: 'solar:flag-bold', color: '#1340FF', prefix: 'Campaign', baseLabel: 'Status', categories: ['Campaign', 'Campaign Edit', 'Company', 'Brand'] },
  {
    key: 'creators',
    label: 'Creators',
    icon: 'solar:users-group-rounded-bold',
    color: '#F59E0B',
    categories: ['Outreach', 'Pitch', 'Pitch Maybe', 'Pitch Approved', 'Pitch Rejected', 'Creator List Approval', 'Shortlisted', 'Withdrawal', 'Removal'],
  },
  {
    key: 'agreements',
    label: 'Agreements',
    icon: 'solar:document-bold',
    color: '#1340FF',
    prefix: 'Agreement',
    baseLabel: 'Submitted',
    categories: ['Agreement', 'Agreement Sent', 'Agreement Approved', 'Agreement Rejected'],
  },
  {
    key: 'content',
    label: 'Content',
    icon: 'solar:file-text-bold',
    color: '#ED6C02',
    categories: ['First Draft', 'Final Draft', 'Draft Approved', 'Changes Requested', 'Draft Rejected', 'Posting', 'Posting Approved'],
  },
  {
    key: 'receipts',
    label: 'Receipts',
    icon: 'solar:document-medicine-bold',
    color: '#00B8D9',
    prefix: 'Receipt',
    categories: ['Receipt Required', 'Receipt Submitted', 'Receipt Approved', 'Receipt Rejected', 'Receipt Removed'],
  },
  {
    key: 'invoices',
    label: 'Invoices',
    icon: 'solar:bill-list-bold',
    color: '#8E33FF',
    prefix: 'Invoice',
    baseLabel: 'Updates',
    categories: ['Invoice', 'Invoice Details Updated', 'Amount Changed', 'Invoice Paid', 'Invoice Rejected', 'Invoice Removed'],
  },
  {
    key: 'logistics',
    label: 'Logistics',
    icon: 'solar:box-bold',
    color: '#00B8D9',
    prefix: 'Logistics',
    baseLabel: 'Updates',
    categories: ['Logistics', 'Logistics Shipped', 'Logistics Received', 'Logistics Completed', 'Logistics Issue', 'Logistics Resolved'],
  },
];

const OTHER_GROUP = { key: 'other', label: 'Other', icon: 'solar:info-circle-bold', color: '#8E8E93' };

const GROUP_PREFIX = 'group:';

export const isGroupFilter = (value) => value?.startsWith(GROUP_PREFIX);

const itemLabel = (category, { prefix, baseLabel }) => {
  if (!prefix || !category.startsWith(prefix)) return category;
  return category.slice(prefix.length).trim() || baseLabel;
};

// Only sections with logs in this campaign, in a fixed order; items keep the section's order
export function buildActionGroups(presentCategories) {
  const present = new Set(presentCategories);
  const known = new Set(ACTION_GROUPS.flatMap((group) => group.categories));
  const other = { ...OTHER_GROUP, categories: [...present].filter((cat) => !known.has(cat)).sort() };

  return [...ACTION_GROUPS, other]
    .map((group) => ({
      ...group,
      value: `${GROUP_PREFIX}${group.key}`,
      items: group.categories
        .filter((cat) => present.has(cat))
        .map((cat) => ({ value: cat, label: itemLabel(cat, group) })),
    }))
    .filter((group) => group.items.length > 0);
}

export function matchesActionFilter(category, filter, groups) {
  if (!filter) return true;
  if (!isGroupFilter(filter)) return category === filter;
  return groups.find((group) => group.value === filter)?.items.some((item) => item.value === category) ?? false;
}
