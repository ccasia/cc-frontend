// Creator Master List "Sheet" view: one-page, spreadsheet-style list of every
// creator in a campaign. It is the Creator Master List tab for admins and clients.

// Admins on the campaign plus its clients (the server checks the client's company too).
export const canUseCreatorNotes = (user, campaign) =>
  user?.role === 'superadmin' ||
  user?.role === 'client' ||
  ['god', 'advanced'].includes(user?.admin?.mode) ||
  (user?.role === 'admin' && (campaign?.campaignAdmin || []).some((a) => a.adminId === user?.id));

// Admins who run the campaign: they add custom columns and pick what the client sees. Same
// people as creator notes, minus clients (the server checks the same rule).
export const canManageColumns = (user, campaign) =>
  user?.role !== 'client' && canUseCreatorNotes(user, campaign);

export const STATUS_META = {
  PENDING_REVIEW: { label: 'Pending review', color: '#FFC702' },
  MAYBE: { label: 'Maybe', color: '#FFC702' },
  SENT_TO_CLIENT: { label: 'Sent to client', color: '#8A5AFE' },
  INVITED: { label: 'Sent to client', color: '#8A5AFE' },
  SENT_TO_CLIENT_WITH_COMMENTS: { label: 'Sent to client', color: '#8A5AFE' },
  AWAITING_APPROVAL: { label: 'Awaiting approval', color: '#8B5CF6' },
  APPROVED: { label: 'Approved', color: '#1ABF66' },
  AGREEMENT_PENDING: { label: 'Agreement pending', color: '#8B5CF6' },
  AGREEMENT_SUBMITTED: { label: 'Agreement submitted', color: '#1ABF66' },
  REJECTED: { label: 'Rejected', color: '#D4321C' },
  WITHDRAWN: { label: 'Withdrawn', color: '#000000' },
};

export const UNKNOWN_STATUS = { label: 'Unknown', color: '#8E8E93' };

// Section order when grouping by status: how CS reads a masterlist sheet.
export const STATUS_GROUPS = [
  {
    key: 'confirmed',
    label: 'Confirmed',
    tint: '#E8F8EF',
    statuses: ['APPROVED', 'AGREEMENT_PENDING', 'AGREEMENT_SUBMITTED'],
  },
  {
    key: 'client',
    label: 'With client',
    tint: '#F3EEFF',
    statuses: [
      'SENT_TO_CLIENT',
      'INVITED',
      'SENT_TO_CLIENT_WITH_COMMENTS',
      'AWAITING_APPROVAL',
      'MAYBE',
    ],
  },
  { key: 'pending', label: 'Pending review', tint: '#FFF8E0', statuses: ['PENDING_REVIEW'] },
  {
    key: 'dropped',
    label: 'Rejected / withdrawn',
    tint: '#FBEAE8',
    statuses: ['REJECTED', 'WITHDRAWN'],
  },
];

// Same statuses the old master list shows (drafts are already removed by the API).
export const VISIBLE_STATUSES = STATUS_GROUPS.flatMap((g) => g.statuses);

// Scrollable columns, after the sticky No. and Name columns.
export const COLUMNS = [
  { key: 'status', label: 'Status', width: 170, chip: true },
  { key: 'type', label: 'Type', width: 210, adminOnly: true },
  { key: 'outreach', label: 'Outreach', width: 150, chip: true },
  { key: 'platform', label: 'Platform', width: 110 },
  { key: 'handle', label: 'Handle', width: 170 },
  { key: 'followers', label: 'Followers', width: 90, align: 'right' },
  { key: 'er', label: 'ER / Views', width: 90, align: 'right' },
  { key: 'tier', label: 'Tier', width: 100 },
  { key: 'credits', label: 'Credits', width: 76, align: 'right' },
  { key: 'products', label: 'Products', width: 200 },
  { key: 'comments', label: 'Comments', width: 150 },
  // chip: the cell holds a chip, so it's clipped without an ellipsis.
  { key: 'angle', label: 'Angle', width: 220, sheetColumn: 'ANGLE', chip: true },
  { key: 'recipe', label: 'Recipe', width: 220, sheetColumn: 'RECIPE', chip: true },
  { key: 'submission', label: 'Submission status', width: 210, chip: true },
  { key: 'receipt', label: 'Receipt', width: 170, adminOnly: true, chip: true },
  { key: 'email', label: 'Email', width: 210 },
  { key: 'phone', label: 'Phone number', width: 150 },
  { key: 'added', label: 'Date Added', width: 120 },
];

export const DEFAULT_HIDDEN = ['email'];

export const PITCH_TYPE_LABELS = {
  video: 'Pitch (Video)',
  text: 'Pitch (Letter)',
  shortlisted: 'Shortlisted',
};

// Built-in columns that can't be sorted by clicking their header.
export const UNSORTABLE = ['comments'];

// Columns whose options admins define per campaign (Angle, Recipe).
export const SHEET_COLUMNS = COLUMNS.filter((c) => c.sheetColumn);

// Colors admins can give an option.
export const OPTION_COLORS = [
  '#1340FF',
  '#8A5AFE',
  '#1ABF66',
  '#FFC702',
  '#FF7A00',
  '#D4321C',
  '#E83E8C',
  '#00A3BF',
  '#636366',
];

// Overall submission status per creator (worked out on the server from their content submissions).
export const SUBMISSION_META = {
  OVERDUE: { label: 'Overdue', color: '#FF5630' },
  CHANGES_REQUIRED: { label: 'Changes required', color: '#D4321C' },
  PENDING_REVIEW: { label: 'Pending review', color: '#FFC702' },
  WITH_CLIENT: { label: 'Sent to client', color: '#7B5CF5' },
  IN_PROGRESS: { label: 'In progress', color: '#8E8E93' },
  ON_HOLD: { label: 'On hold', color: '#8E8E93' },
  APPROVED: { label: 'Approved', color: '#1ABF66' },
  POSTED: { label: 'Posted', color: '#2F6FDE' },
};

export const SUBMISSION_ITEM_META = {
  ...SUBMISSION_META,
  NOT_STARTED: { label: 'Not started', color: '#AEAEB2' },
};

export const SUBMISSION_TYPE_LABEL = {
  VIDEO: 'Video',
  PHOTO: 'Photos',
  RAW_FOOTAGE: 'Raw footage',
  FIRST_DRAFT: 'First draft',
  FINAL_DRAFT: 'Final draft',
  POSTING: 'Posting',
  OTHER: 'Other',
};

// Reimbursement receipts, only for creators whose agreement requires receipts. Admins only.
export const RECEIPT_META = {
  AWAITING: { label: 'Awaiting receipts', color: '#8E8E93' },
  PENDING_REVIEW: { label: 'Pending review', color: '#FFC702' },
  REJECTED: { label: 'Rejected', color: '#D4321C' },
  APPROVED: { label: 'Approved', color: '#1ABF66' },
  INVOICED: { label: 'Invoiced', color: '#1340FF' },
};
