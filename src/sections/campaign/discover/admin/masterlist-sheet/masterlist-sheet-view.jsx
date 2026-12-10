import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useRef, useMemo, useState, useEffect, useDeferredValue } from 'react';

import {
  Box,
  Link,
  Menu,
  Stack,
  Alert,
  Avatar,
  Button,
  Tooltip,
  Checkbox,
  MenuItem,
  TextField,
  Typography,
  ButtonBase,
  IconButton,
  ListItemText,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { fDate } from 'src/utils/format-time';
import { getUserDisplay } from 'src/utils/user-display';
import { formatNumber } from 'src/utils/media-kit-utils';
import axiosInstance, { endpoints } from 'src/utils/axios';
import { platformMeta, formatPrimaryMetric } from 'src/utils/platform-metric';

import { useAuthContext } from 'src/auth/hooks';
import { OUTREACH_STATUS_OPTIONS } from 'src/contants/outreach';

import Iconify from 'src/components/iconify';
import { StatusChip, StatusSelect } from 'src/components/status-chip';

import PitchModal from '../pitch-modal';
import SheetSummaryBar from './SheetSummaryBar';
import useSheetExtras from './use-sheet-extras';
import SquareCheckIcon from './square-check-icon';
import { parseProfileQuery } from './profile-search';
import FieldValue from './custom-columns/FieldValue';
import useMasterlistLive from './use-masterlist-live';
import useMasterlistRows from './use-masterlist-rows';
import ApprovalSetupModal from '../approval-setup-modal';
import { getPlatformIcon } from '../../master-list-row-kit';
import V3PitchModal from '../../client/v3-pitches/v3-pitch-modal';
import ColumnFormPopover from './custom-columns/ColumnFormPopover';
import matchCampaignPercentage from '../match-campaign-percentage';
import useCustomColumns from './custom-columns/use-custom-columns';
import { fieldIdOf, isFieldKey } from './custom-columns/constants';
import ApprovalConfirmationModal from '../approval-confirmation-modal';
import { toPlainText } from '../../client/v3-pitches/creator-notes/mentions';
import useCreatorNotes from '../../client/v3-pitches/creator-notes/use-creator-notes';
import RowNotesPreview from '../../client/v3-pitches/creator-notes/row-notes-preview';
import { SheetOptionCell, DerivedStatusChip, ManageOptionsDialog } from './sheet-options';
import CreatorNotesDrawer from '../../client/v3-pitches/creator-notes/creator-notes-drawer';
import PitchRemovalDialog, { isApprovedPitch } from '../../client/v3-pitches/pitch-removal-dialog';
import useGuestMetricsDecision from '../../client/v3-pitches/guest-extraction/use-guest-metrics-decision';
import AutomaticCreatorScrapeDialog from '../../client/v3-pitches/guest-extraction/automatic-creator-scrape-dialog';
import {
  fieldSortValue,
  formatFieldValue,
  fieldFilterValues,
  fieldFilterChoices,
} from './custom-columns/utils';
import {
  AddCreatorModal,
  PlatformCreatorModal,
  NonPlatformCreatorFormDialog,
} from '../../client/v3-pitches/campaign-v3-pitches';
import {
  COLUMNS,
  UNSORTABLE,
  RECEIPT_META,
  STATUS_GROUPS,
  SHEET_COLUMNS,
  DEFAULT_HIDDEN,
  SUBMISSION_META,
  canManageColumns,
  canUseCreatorNotes,
} from './config';

const HIDDEN_KEY = 'masterlist-sheet:hidden-columns';
const ORDER_KEY = 'masterlist-sheet:column-order';
const WIDTHS_KEY = 'masterlist-sheet:column-widths';

// Column resizing: narrowest / widest a column can be dragged to, and the arrow-key step.
const MIN_COL_W = 60;
const MAX_COL_W = 800;
const KEY_STEP_W = 10;
const clampWidth = (w) => Math.round(Math.min(MAX_COL_W, Math.max(MIN_COL_W, w)));

// Thin strip on a header's right edge that resizes the column; shows a blue line on the edge on hover.
const resizeHandleSx = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  width: 8,
  cursor: 'col-resize',
  zIndex: 1,
  outline: 'none',
  // Full height, flush against the column's border (the header clips anything past it).
  '&::after': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 2,
    bgcolor: 'transparent',
    transition: 'background-color 0.15s',
  },
  '&:hover::after, &:focus-visible::after, &[data-resizing="true"]::after': { bgcolor: '#1340FF' },
};

const BORDER = '#E7E7E7';
const MUTED = '#8E8E93';
const TEXT = '#231F20';
const ROW_HEIGHT = 40;
const NO_W = 48;
// Fits the 24px avatar plus the name.
const NAME_W = 230;

const cellSx = {
  height: ROW_HEIGHT,
  px: 1,
  borderRight: `1px solid ${BORDER}`,
  borderBottom: `1px solid ${BORDER}`,
  fontSize: 13,
  color: TEXT,
  bgcolor: '#FFFFFF',
  boxSizing: 'border-box',
  verticalAlign: 'middle',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const headSx = {
  ...cellSx,
  height: 36,
  bgcolor: '#F4F4F4',
  fontWeight: 600,
  fontSize: 12,
  color: '#636366',
  position: 'sticky',
  top: 0,
  zIndex: 2,
};

const sticky = (left, zIndex = 1) => ({ position: 'sticky', left, zIndex });

// Total row: stays at the bottom of the scroll area.
const footSx = {
  ...cellSx,
  height: 36,
  bgcolor: '#F4F4F4',
  fontWeight: 600,
  position: 'sticky',
  bottom: 0,
  zIndex: 2,
  borderTop: `2px solid ${BORDER}`,
};

const BLUE = '#1340FF';

// Same look as the campaign "Add New Creators" button; 40px tall to line up with the search field.
const toolbarButtonSx = {
  bgcolor: '#FFFFFF',
  border: `1.5px solid ${BORDER}`,
  borderBottom: `3px solid ${BORDER}`,
  borderRadius: 1.15,
  color: BLUE,
  height: 40,
  px: 2,
  fontWeight: 600,
  fontSize: '0.85rem',
  textTransform: 'none',
  whiteSpace: 'nowrap',
  '&:hover': {
    bgcolor: 'rgba(19, 64, 255, 0.08)',
    border: `1.5px solid ${BLUE}`,
    borderBottom: `3px solid ${BLUE}`,
    color: BLUE,
  },
};

function loadHidden() {
  try {
    const raw = window.localStorage.getItem(HIDDEN_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_HIDDEN;
  } catch {
    return DEFAULT_HIDDEN;
  }
}

const DEFAULT_ORDER = COLUMNS.map((c) => c.key);

// Saved column widths: { columnKey: px }. Columns not in it use their default width.
function loadWidths() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(WIDTHS_KEY) || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(([, w]) => typeof w === 'number' && Number.isFinite(w))
    );
  } catch {
    return {};
  }
}

// Saved column order: built-in columns that still exist, plus custom columns ("field:<id>"),
// which are matched to the campaign's columns once they load (see effectiveOrder).
function loadOrder() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ORDER_KEY) || '[]');
    const known = Array.isArray(saved)
      ? saved.filter((k) => typeof k === 'string' && (DEFAULT_ORDER.includes(k) || isFieldKey(k)))
      : [];
    return [...known, ...DEFAULT_ORDER.filter((k) => !known.includes(k))];
  } catch {
    return DEFAULT_ORDER;
  }
}

/** Moves `from` to where `to` sits in the order. */
function moveKey(order, from, to) {
  if (from === to) return order;
  const next = order.filter((k) => k !== from);
  next.splice(order.indexOf(to), 0, from);
  return next;
}

// Plain span (not Typography): it's drawn in most empty cells, so keep it cheap.
const Empty = () => <span style={{ fontSize: 13, color: '#C7C7CC' }}>–</span>;

/** Two-line wrapped text with the full text on hover. */
function NoteCell({ text }) {
  if (!text) return <Empty />;
  return (
    <Tooltip title={text} placement="top-start" enterDelay={400}>
      <Typography
        sx={{
          fontSize: 12,
          lineHeight: '16px',
          whiteSpace: 'normal',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {text}
      </Typography>
    </Tooltip>
  );
}

NoteCell.propTypes = { text: PropTypes.string };

const csv = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const outreachLabel = (value) =>
  OUTREACH_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? '';
const platformLabel = (platform) => platformMeta(platform).label;
// Engagement rate for Instagram / TikTok, Recent Views for Threads.
const primaryMetric = (r) => formatPrimaryMetric(r.platform, r.engagementRate, { compact: true });

// Plain-text value per column, for search and CSV.
const textValue = (key, r) =>
  ({
    status: r.statusLabel,
    outreach: outreachLabel(r.outreachStatus),
    platform: platformLabel(r.platform),
    handle: r.username ? `@${r.username}` : '',
    followers: r.followers ?? '',
    er: primaryMetric(r) ?? '',
    tier: r.tierName ?? '',
    credits: r.credits ?? '',
    products: r.products,
    comments: r.latestComment,
    email: r.email,
    phone: r.phone,
    added: r.createdAt ? fDate(r.createdAt) : '',
    angle: r.angle?.label ?? '',
    recipe: r.recipe?.label ?? '',
    submission: r.submission
      ? `${SUBMISSION_META[r.submission.stage]?.label ?? ''} (${r.submission.posted}/${r.submission.total} posted)`
      : '',
    receipt: r.receipt ? (RECEIPT_META[r.receipt]?.label ?? '') : '',
  })[key];

const NOT_SET = 'NOT_SET';
// Cmd+F / Ctrl+F jumps to the sheet's search, since the browser's find can't see rows not drawn yet.
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const FIND_SHORTCUT = IS_MAC ? '⌘F' : 'Ctrl+F';
const PAUSED_FILTER_HINT = 'Filters are off while searching by link';
const NO_FIELD_VALUES = {};
const NO_TIERS = [];

// Header sorting. The derived statuses (Submission, Receipt) sort most urgent first.
// Status: Pending review > Sent to client > Approved > Maybe > Rejected > Withdrawn. Statuses that
// show under the same name share a rank (e.g. the agreement stages count as Approved).
const STATUS_RANK = {
  PENDING_REVIEW: 0,
  SENT_TO_CLIENT: 1,
  INVITED: 1,
  SENT_TO_CLIENT_WITH_COMMENTS: 1,
  AWAITING_APPROVAL: 1,
  APPROVED: 2,
  AGREEMENT_PENDING: 2,
  AGREEMENT_SUBMITTED: 2,
  MAYBE: 3,
  REJECTED: 4,
  WITHDRAWN: 5,
};
const SUBMISSION_ORDER = Object.keys(SUBMISSION_META);
const RECEIPT_ORDER = Object.keys(RECEIPT_META);
// Outreach: the order of its dropdown (Outreached, Discussing, Confirmed, Rejected, Interested,
// Followed up, Unresponsive).
const OUTREACH_ORDER = OUTREACH_STATUS_OPTIONS.map((o) => o.value);

/** Index in `list`, or null when missing (empty cells sort last). */
const rankIn = (list, value) => {
  const i = list.indexOf(value);
  return i === -1 ? null : i;
};

const lower = (v) => (v ? String(v).toLowerCase() : null);
const numberOrNull = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

/** Built-in column value a row sorts on (null = empty). `ctx` has the tier and option orders. */
const builtinSortValue = (key, r, ctx) => {
  switch (key) {
    case 'name':
      return lower(r.name);
    case 'status':
      return STATUS_RANK[r.status] ?? null;
    case 'outreach':
      return rankIn(OUTREACH_ORDER, r.outreachStatus);
    case 'platform':
      return lower(platformLabel(r.platform));
    case 'handle':
      return lower(r.username);
    case 'followers':
      return numberOrNull(r.followers);
    case 'er':
      return numberOrNull(r.engagementRate);
    case 'tier':
      return ctx.tierRank(r.tierName);
    case 'credits':
      return numberOrNull(r.credits);
    case 'products':
      return lower(r.products);
    case 'angle':
    case 'recipe':
      return r[key] ? rankIn(ctx.optionIds[key], r[key].id) : null;
    case 'submission':
      return r.submission ? rankIn(SUBMISSION_ORDER, r.submission.stage) : null;
    case 'receipt':
      return rankIn(RECEIPT_ORDER, r.receipt);
    case 'email':
      return lower(r.email);
    case 'phone':
      return lower(r.phone);
    case 'added':
      return r.createdAt ? new Date(r.createdAt).getTime() : null;
    default:
      return null;
  }
};

/** Ascending compare with empty values last whichever way the column is sorted. */
const compareSortValues = (a, b, dir) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  let result;
  if (typeof a === 'number' && typeof b === 'number') result = a - b;
  else result = String(a).localeCompare(String(b), undefined, { numeric: true });
  return dir === 'desc' ? -result : result;
};

// Header click: ascending, then descending, then back to the sheet's own order.
const nextSort = (sort, key) => {
  if (sort?.key !== key) return { key, dir: 'asc' };
  if (sort.dir === 'asc') return { key, dir: 'desc' };
  return null;
};

/** Arrow beside a sorted column's name. */
function SortArrow({ dir }) {
  return (
    <Iconify
      icon={dir === 'asc' ? 'eva:arrow-upward-fill' : 'eva:arrow-downward-fill'}
      width={14}
      sx={{ color: BLUE, flexShrink: 0 }}
    />
  );
}

SortArrow.propTypes = { dir: PropTypes.oneOf(['asc', 'desc']).isRequired };

/**
 * Copy text, resolving true/false. The async clipboard can hang (unfocused window, pending
 * permission), so it gets 2s; then the older execCommand copy is tried.
 */
async function copyText(text) {
  try {
    await Promise.race([
      navigator.clipboard.writeText(text),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('clipboard timeout')), 2000);
      }),
    ]);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

// Rows drawn at a time on big sheets (more are added on scroll).
const RENDER_PAGE = 300;
// Start drawing the next rows this far before the bottom is reached.
const LOAD_AHEAD_PX = 600;

// Admin row actions (Withdraw / Remove): a narrow column pinned to the right edge.
const ACTIONS_W = 44;
const actionsCellSx = {
  position: 'sticky',
  right: 0,
  px: 0,
  textAlign: 'center',
  borderRight: 'none',
  borderLeft: `1px solid ${BORDER}`,
};

// Body cell styles, set once on the table instead of an sx per cell: with ~1,000 rows x 18
// columns, per-cell sx was most of the cost of drawing a batch.
const bodySx = {
  '& tr.sheet-row > td': { ...cellSx, px: 1 },
  '& tr.sheet-row:hover > td': { bgcolor: '#F9FAFF' },
  // Same `tr.sheet-row > td` prefix so these win over the base cell rule above.
  '& tr.sheet-row > td.sheet-no': { ...sticky(0), textAlign: 'center', color: MUTED },
  '& tr.sheet-row > td.sheet-name': { ...sticky(NO_W), borderRight: `2px solid ${BORDER}` },
  // Chips aren't text: clip them cleanly instead of adding a stray "…"
  '& tr.sheet-row > td.sheet-clip': { textOverflow: 'clip' },
  // The whole Comments cell opens the notes, not just its text
  '& tr.sheet-row > td.sheet-notes': { cursor: 'pointer' },
  '& tr.sheet-row > td.sheet-notes:hover .MuiButtonBase-root': { color: 'text.primary' },
  '& tr.sheet-row > td.sheet-actions': { ...actionsCellSx, zIndex: 1 },
};

const nameButtonSx = {
  maxWidth: '100%',
  justifyContent: 'flex-start',
  gap: 1,
  '&:hover .name': { color: '#1340FF', textDecoration: 'underline' },
};

/**
 * One body row. Memoized so drawing the next batch, or ticking one box, only renders the rows
 * that changed. Callbacks are read from ctxRef (always the latest); `cellDeps` changes when
 * something the cells read besides the row changes (options, permissions), redrawing every row.
 */
const SheetRow = React.memo(
  ({ r, rowNumber, columns, selectable, selected, notesEnabled, showActions, ctxRef }) => {
    const ctx = ctxRef.current;
    return (
      <tr className="sheet-row">
        <td className="sheet-no">
          {selectable ? (
            <Checkbox
              size="small"
              checked={selected}
              onChange={() => ctxRef.current.toggleSelected(r.id)}
              inputProps={{ 'aria-label': `Select ${r.name}` }}
              icon={<SquareCheckIcon />}
              checkedIcon={<SquareCheckIcon checked />}
              sx={{ p: 0.25 }}
            />
          ) : (
            rowNumber
          )}
        </td>
        <td className="sheet-name">
          <ButtonBase onClick={() => ctxRef.current.openRow(r)} sx={nameButtonSx}>
            <Avatar
              src={r.photoURL || undefined}
              alt={r.name}
              sx={{ width: 24, height: 24, fontSize: 11, flexShrink: 0 }}
            >
              {r.name?.charAt(0)?.toUpperCase()}
            </Avatar>
            <Typography className="name" noWrap sx={{ fontSize: 13, fontWeight: 600 }}>
              {r.name}
            </Typography>
            {r.isGuest && (
              <Typography
                component="span"
                title="Added by profile link; not a registered creator yet"
                sx={{ fontSize: 11, color: MUTED, flexShrink: 0 }}
              >
                Guest
              </Typography>
            )}
          </ButtonBase>
        </td>
        {columns.map((c) => {
          const opensNotes = c.key === 'comments' && notesEnabled && r.creatorId;
          const className = [c.chip && 'sheet-clip', opensNotes && 'sheet-notes']
            .filter(Boolean)
            .join(' ');
          return (
            <td
              key={c.key}
              className={className || undefined}
              style={c.align ? { textAlign: c.align } : undefined}
              onClick={opensNotes ? () => ctxRef.current.openComments(r) : undefined}
            >
              {ctx.renderCell(c.key, r)}
            </td>
          );
        })}
        {showActions && (
          <td className="sheet-actions">
            <IconButton
              size="small"
              aria-label={`Actions for ${r.name}`}
              onClick={(e) => ctxRef.current.openActions(r, e.currentTarget)}
              sx={{ color: MUTED }}
            >
              <Iconify icon="eva:more-vertical-fill" width={18} />
            </IconButton>
          </td>
        )}
      </tr>
    );
  }
);

SheetRow.displayName = 'SheetRow';

SheetRow.propTypes = {
  r: PropTypes.object.isRequired,
  rowNumber: PropTypes.number,
  columns: PropTypes.array.isRequired,
  selectable: PropTypes.bool,
  selected: PropTypes.bool,
  notesEnabled: PropTypes.bool,
  showActions: PropTypes.bool,
  ctxRef: PropTypes.object.isRequired,
  // Only compared by React.memo: a new value redraws the row.
  // eslint-disable-next-line react/no-unused-prop-types
  reviewable: PropTypes.bool,
  // eslint-disable-next-line react/no-unused-prop-types
  cellDeps: PropTypes.object,
};

const SEARCH_DELAY_MS = 200;

/**
 * The search box keeps its own text, so typing only re-renders this input. The sheet gets the
 * text once typing pauses, instead of redrawing every row on each keystroke.
 */
function SheetSearch({ onSearch, inputRef }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => onSearch(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value, onSearch]);

  return (
    <TextField
      size="small"
      placeholder="Search or paste a profile link"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      inputRef={inputRef}
      inputProps={{ 'aria-label': 'Search creators, or paste a profile link' }}
      sx={{ width: { xs: '100%', sm: 300 }, bgcolor: '#FFFFFF' }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Iconify icon="eva:search-fill" width={18} sx={{ color: MUTED }} />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <IconButton
              size="small"
              aria-label="Clear search"
              onClick={() => setValue('')}
              sx={{ p: 0.25 }}
            >
              <Iconify icon="eva:close-fill" width={16} />
            </IconButton>
          </InputAdornment>
        ) : (
          <InputAdornment position="end">
            <Box
              component="kbd"
              sx={{
                px: 0.5,
                borderRadius: 0.5,
                border: `1px solid ${BORDER}`,
                fontFamily: 'inherit',
                fontSize: 11,
                color: MUTED,
                lineHeight: 1.6,
              }}
            >
              {FIND_SHORTCUT}
            </Box>
          </InputAdornment>
        ),
      }}
    />
  );
}

SheetSearch.propTypes = {
  onSearch: PropTypes.func.isRequired,
  inputRef: PropTypes.object,
};

/** Empty sheet after a profile-link search: the creator isn't on this list (or the link isn't a profile). */
function ProfileNotFound({ query, onAdd }) {
  if (query.notProfile) {
    return "That link isn't a profile. Paste the creator's profile link, e.g. instagram.com/username.";
  }
  return (
    <Stack alignItems="center" spacing={1}>
      <span>
        <Box component="strong" sx={{ color: '#221f20' }}>
          @{query.handle}
        </Box>{' '}
        isn&apos;t on this list.
      </span>
      {onAdd && (
        <Button
          size="small"
          onClick={onAdd}
          startIcon={<Iconify icon="fluent:people-add-28-filled" width={16} />}
          sx={{ color: BLUE }}
        >
          Add creators
        </Button>
      )}
    </Stack>
  );
}

ProfileNotFound.propTypes = {
  query: PropTypes.shape({ handle: PropTypes.string, notProfile: PropTypes.bool }).isRequired,
  onAdd: PropTypes.func,
};

/** Same shape as the client Creator Master List gives PitchModal (campaign-creator-master-list-client.jsx). */
export function toClientPitch(pitch, campaign) {
  const userId = pitch.userId || pitch.user?.id;
  const sc = (campaign?.shortlisted || []).find((s) => s.userId === userId);
  const display = getUserDisplay(pitch.user);
  const shaped = {
    id: pitch.id,
    pitchId: pitch.id,
    user: {
      id: userId,
      name: display.name,
      email: display.email,
      ig_username: pitch.user?.creator?.instagramUser?.username,
      tiktok_username: pitch.user?.creator?.tiktokUser?.username,
      photoURL: pitch.user?.photoURL,
      status: pitch.user?.status || 'active',
      creator: pitch.user?.creator,
      engagementRate: pitch.user?.instagramUser?.engagement_rate,
      followerCount: pitch.user?.instagramUser?.followers_count,
      profileLink: pitch.user?.creator?.profileLink,
    },
    status: pitch.displayStatus || pitch.status || 'undecided',
    displayStatus: pitch.displayStatus || pitch.status || 'undecided',
    createdAt: pitch.createdAt,
    type: pitch.type || 'text',
    content: pitch.content || pitch.user?.creator?.about || 'No content available',
    adminComments: pitch.adminComments,
    rejectionReason: pitch.rejectionReason,
    customRejectionText: pitch.customRejectionText,
    clientVisibleApprovalNote: pitch.clientVisibleApprovalNote,
    followerCount: pitch.followerCount,
    engagementRate: pitch.engagementRate,
    isShortlisted: Boolean(pitch._isShortlistedOnly),
    outreachStatus: pitch.outreachStatus,
    _creditTier: sc?.creditTier ?? pitch._creditTier ?? null,
    _creditPerVideo: sc?.creditPerVideo ?? pitch._creditPerVideo ?? null,
    selectedPlatform: sc?.selectedPlatform ?? pitch.selectedPlatform,
  };
  return { ...shaped, matchingPercentage: matchCampaignPercentage(shaped, campaign) };
}

// The value a row is filtered on for each filterable column.
const filterValue = (key, r) =>
  ({
    status: r.statusLabel,
    outreach: r.outreachStatus,
    platform: r.platform,
    tier: r.tierName,
    angle: r.angle?.id,
    recipe: r.recipe?.id,
    submission: r.submission?.stage,
    receipt: r.receipt,
  })[key] ?? NOT_SET;

// Distinct values present in the rows, for columns whose choices come from the data itself.
const choicesFromRows = (rows, key, toChoice) => {
  const seen = new Map();
  rows.forEach((r) => {
    const value = filterValue(key, r);
    if (value !== NOT_SET && !seen.has(value)) seen.set(value, toChoice(value, r));
  });
  return [...seen.values()];
};

export default function MasterlistSheetView({
  campaign,
  campaignMutate,
  isDisabled = false,
  // Public approval link: { pitches, tiers, sheet, mutate, canReview(row), onReview(row) }.
  // The visitor has no login, so data comes from the link and the sheet behaves like the
  // client's view (even if an admin happens to be logged in on the same browser).
  publicLink = null,
}) {
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useAuthContext();
  const isPublic = Boolean(publicLink);
  const {
    rows: baseRows,
    tiers,
    isLoading,
    isError,
    mutate,
  } = useMasterlistRows(campaign, isPublic ? publicLink : null);

  // Comments are the creator notes thread, shared with the old master list.
  const notes = useCreatorNotes({
    campaignId: campaign?.id,
    enabled: !isPublic && canUseCreatorNotes(user, campaign),
  });

  // Angle / Recipe options and values, plus submission and receipt status.
  const extras = useSheetExtras(campaign?.id, isPublic ? publicLink.sheet : null);
  const { statuses: sheetStatuses, valueOf: sheetValueOf } = extras;
  const isAdmin = !isPublic && ['admin', 'superadmin'].includes(user?.role);
  const isClientUser = !isPublic && user?.role === 'client';
  const canEditSheet = isAdmin && !isDisabled;

  // Custom columns, and which columns the client sees (admins who run the campaign pick).
  let columnsMode = 'read';
  if (isPublic) columnsMode = 'preset';
  else if (canManageColumns(user, campaign)) columnsMode = 'manage';
  const custom = useCustomColumns({
    campaignId: campaign?.id,
    mode: columnsMode,
    preset: isPublic ? publicLink.fields : null,
    hidesForViewer: isPublic || isClientUser,
  });
  const canEditFields = custom.canManage && !isDisabled;
  const fieldById = useMemo(() => new Map(custom.fields.map((f) => [f.id, f])), [custom.fields]);
  // Create / edit a custom column beside the Columns menu: null, or { anchor, field } (anchor
  // is the menu; field unset = new column).
  const [columnForm, setColumnForm] = useState(null);
  // The Columns menu's panel, from a click inside it.
  const menuPanelOf = (event) => event.currentTarget.closest('.MuiPaper-root');
  const [managingColumn, setManagingColumn] = useState(null);
  // The campaign's magic link: the client's view of this sheet without logging in. One click
  // gets (or makes) it and copies it; no creators to pick. Each copy restarts its 7 days.
  const [copyingLink, setCopyingLink] = useState(false);
  const copyApprovalLink = async () => {
    setCopyingLink(true);
    try {
      const { data } = await axiosInstance.post(
        `/api/campaign/${campaign.id}/sheet/approval-links`
      );
      if (await copyText(data.url)) {
        enqueueSnackbar(`Approval link copied · open until ${fDate(data.expiresAt)}`, {
          variant: 'success',
        });
      } else {
        // Clipboard blocked (e.g. browser permission): show the link so it can be copied by hand.
        enqueueSnackbar(`Couldn't copy automatically. Link: ${data.url}`, {
          variant: 'warning',
          // Long enough to select and copy by hand, but it still goes away on its own.
          autoHideDuration: 20000,
        });
      }
    } catch (error) {
      enqueueSnackbar(error?.message || 'Could not get the approval link', { variant: 'error' });
    } finally {
      setCopyingLink(false);
    }
  };
  // Show only creators whose comment thread has unread notes
  const [unreadOnly, setUnreadOnly] = useState(false);
  // Client: creators ticked for "Send list for approval", and that flow's modals
  const [selectedForApproval, setSelectedForApproval] = useState([]);
  const [clientApprovalOpen, setClientApprovalOpen] = useState(false);
  const [clientApprovalLink, setClientApprovalLink] = useState(null);

  // Rows waiting on this viewer's decision, and what opens the decision popup.
  const canReview = (r) =>
    isPublic
      ? publicLink.canReview(r)
      : isClientUser && r.status === 'PENDING_REVIEW' && !isDisabled;
  const openReview = (r) => (isPublic ? publicLink.onReview(r) : setSelectedId(r.id));

  // Comments: the notes thread. The public link brings its own summaries and comment popup.
  const notesByCreator = isPublic ? publicLink.notesByCreator : notes.byCreator;
  const commentsEnabled = isPublic || notes.enabled;
  const openComments = (r) =>
    isPublic ? publicLink.onOpenComments(r) : notes.openNotes(r.creatorId);

  const rows = useMemo(
    () =>
      baseRows.map((r) => {
        const summary = notesByCreator.get(r.creatorId);
        const latest = summary?.pinned ?? summary?.lastNote;
        const status = sheetStatuses[r.creatorId];
        return {
          ...r,
          notesSummary: summary,
          latestComment: latest ? toPlainText(latest.text) : '',
          angle: sheetValueOf(r.creatorId, 'ANGLE'),
          recipe: sheetValueOf(r.creatorId, 'RECIPE'),
          submission: status?.submission ?? null,
          receipt: status?.receipt ?? null,
          // Custom column values: { fieldId: value }
          fieldValues: custom.valuesByCreator.get(r.creatorId) || NO_FIELD_VALUES,
        };
      }),
    [baseRows, notesByCreator, sheetStatuses, sheetValueOf, custom.valuesByCreator]
  );

  const handleSheetValue = async (r, column, optionId) => {
    try {
      await extras.setValue(r.creatorId, column, optionId);
    } catch (error) {
      enqueueSnackbar(error?.response?.data?.message || 'Failed to save', { variant: 'error' });
      // Lets the chip switch back to the saved value.
      throw error;
    }
  };

  const notesCreator = useMemo(() => {
    if (!notes.openCreatorId) return null;
    const match = rows.find((r) => r.creatorId === notes.openCreatorId);
    return match?.pitch.user ? { ...match.pitch.user, id: notes.openCreatorId } : null;
  }, [notes.openCreatorId, rows]);

  const [search, setSearch] = useState('');
  const searchInputRef = useRef(null);

  // Cmd+F / Ctrl+F goes to the sheet's search, so pasting a profile link works as it does in
  // Google Sheets. Pressed again while in the search, the browser's own find opens.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f')
        return;
      const input = searchInputRef.current;
      // Not while a dialog or menu is open (its focus trap would pull focus straight back).
      if (!input || document.activeElement === input || e.target.closest?.('.MuiModal-root'))
        return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [grouped, setGrouped] = useState(true);
  const [hidden, setHidden] = useState(loadHidden);
  const [order, setOrder] = useState(loadOrder);
  const [widths, setWidths] = useState(loadWidths);
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const [columnsAnchor, setColumnsAnchor] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  // Status groups (Confirmed, With client, ...) the user has minimized.
  const [collapsed, setCollapsed] = useState([]);
  const toggleSection = (key) =>
    setCollapsed((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
      window.localStorage.setItem(ORDER_KEY, JSON.stringify(order));
      window.localStorage.setItem(WIDTHS_KEY, JSON.stringify(widths));
    } catch {
      // Storage blocked: the choice just won't be remembered.
    }
  }, [hidden, order, widths]);

  // A column's width: what this person dragged it to, else its default.
  const widthOf = (c) => widths[c.key] ?? c.width;

  // Column resizing. While dragging, the <col> and the table are sized directly (no re-render,
  // so a 1,000-row sheet stays smooth); the width is saved when the drag ends.
  const tableRef = useRef(null);
  const resizeRef = useRef(null);

  const startResize = (e, c) => {
    if (e.button !== 0) return;
    // Not a header click (sort) or a column move.
    e.preventDefault();
    e.stopPropagation();
    const table = tableRef.current;
    const col = table?.querySelector(`col[data-col="${CSS.escape(c.key)}"]`);
    if (!table || !col) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.resizing = 'true';
    resizeRef.current = {
      key: c.key,
      startX: e.clientX,
      startWidth: widthOf(c),
      width: widthOf(c),
      startTableWidth: table.offsetWidth,
      col,
      table,
    };
    document.body.style.cursor = 'col-resize';
  };

  const moveResize = (e) => {
    const drag = resizeRef.current;
    if (!drag) return;
    drag.width = clampWidth(drag.startWidth + e.clientX - drag.startX);
    drag.col.style.width = `${drag.width}px`;
    drag.table.style.width = `${drag.startTableWidth + drag.width - drag.startWidth}px`;
  };

  const endResize = (e) => {
    const drag = resizeRef.current;
    if (!drag) return;
    resizeRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    delete e.currentTarget.dataset.resizing;
    document.body.style.cursor = '';
    // Hand the table's width back to React (it's worked out from the saved widths).
    drag.table.style.width = '';
    if (drag.width !== drag.startWidth) {
      setWidths((prev) => ({ ...prev, [drag.key]: drag.width }));
    }
  };

  // Double-click: back to the column's default width.
  const resetWidth = (key) =>
    setWidths((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));

  // Arrow keys on a focused handle: 10px at a time.
  const nudgeWidth = (e, c) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.key === 'ArrowRight' ? KEY_STEP_W : -KEY_STEP_W;
    setWidths((prev) => ({ ...prev, [c.key]: clampWidth((prev[c.key] ?? c.width) + step) }));
  };

  const resizeHandle = (c) => (
    <Box
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${c.label}`}
      aria-valuenow={widthOf(c)}
      aria-valuemin={MIN_COL_W}
      aria-valuemax={MAX_COL_W}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      draggable={false}
      onPointerDown={(e) => startResize(e, c)}
      onPointerMove={moveResize}
      onPointerUp={endResize}
      onPointerCancel={endResize}
      // Swallow the click the resize ends with, so it doesn't sort the column.
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        resetWidth(c.key);
      }}
      onDragStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onKeyDown={(e) => nudgeWidth(e, c)}
      sx={resizeHandleSx}
    />
  );

  // Built-in columns, then the campaign's custom columns.
  const allColumns = useMemo(() => [...COLUMNS, ...custom.columns], [custom.columns]);
  // The saved order applied to the columns this campaign has; new columns go at the end.
  const effectiveOrder = useMemo(() => {
    const keys = allColumns.map((c) => c.key);
    const known = order.filter((k) => keys.includes(k));
    return [...known, ...keys.filter((k) => !known.includes(k))];
  }, [order, allColumns]);
  // Moving a column keeps other campaigns' custom columns in the saved order.
  const moveColumn = (from, to) =>
    setOrder((prev) => [
      ...moveKey(effectiveOrder, from, to),
      ...prev.filter((k) => isFieldKey(k) && !effectiveOrder.includes(k)),
    ]);

  // No. and Name stay fixed on the left; every other column can be dragged into a new spot.
  // Admin-only columns (Receipt) and columns admins hid from the client are left out for clients.
  const orderedColumns = useMemo(
    () =>
      effectiveOrder
        .map((key) => allColumns.find((c) => c.key === key))
        .filter((c) => c && (isAdmin || !c.adminOnly) && !custom.hiddenBuiltins.has(c.key)),
    [effectiveOrder, allColumns, isAdmin, custom.hiddenBuiltins]
  );
  // Memoized: the rows (SheetRow) only redraw when this array actually changes.
  const visibleColumns = useMemo(
    () => orderedColumns.filter((c) => !hidden.includes(c.key)),
    [orderedColumns, hidden]
  );

  const endDrag = () => {
    setDragKey(null);
    setOverKey(null);
  };

  const headerDragProps = (key) => ({
    draggable: true,
    onDragStart: (e) => {
      // Resizing from the header's edge, not moving the column.
      if (resizeRef.current) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = 'move';
      // Firefox needs data set for the drag to start
      e.dataTransfer.setData('text/plain', key);
      setDragKey(key);
    },
    onDragOver: (e) => {
      if (!dragKey) return;
      e.preventDefault();
      if (overKey !== key) setOverKey(key);
    },
    onDrop: (e) => {
      e.preventDefault();
      if (dragKey) moveColumn(dragKey, key);
      endDrag();
    },
    onDragEnd: endDrag,
  });

  // Blue line on the side the dragged column will land.
  const dropIndicator = (key) => {
    if (!dragKey || overKey !== key || dragKey === key) return {};
    const movingRight = effectiveOrder.indexOf(dragKey) < effectiveOrder.indexOf(key);
    return movingRight
      ? { boxShadow: `inset -3px 0 0 ${BLUE}` }
      : { boxShadow: `inset 3px 0 0 ${BLUE}` };
  };

  // Filters: { columnKey: [values] }. A row must match one of the picked values in every column.
  const [filters, setFilters] = useState({});

  const toggleFilter = (key, value) =>
    setFilters((prev) => {
      const current = prev[key] || [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [key]: next };
    });

  // Filter groups and their choices: the campaign's options, then derived statuses.
  const filterGroups = useMemo(() => {
    const withNotSet = (choices) => [
      ...choices,
      { value: NOT_SET, label: 'Not set', color: '#C7C7CC' },
    ];
    const fromMeta = (meta) =>
      withNotSet(
        Object.entries(meta).map(([value, m]) => ({ value, label: m.label, color: m.color }))
      );

    const choicesByKey = {
      status: choicesFromRows(rows, 'status', (value, r) => ({
        value,
        label: value,
        color: r.statusColor,
      })),
      outreach: withNotSet(OUTREACH_STATUS_OPTIONS),
      platform: choicesFromRows(rows, 'platform', (value) => ({
        value,
        label: platformLabel(value),
        color: getPlatformIcon(value).color,
      })),
      tier: withNotSet(
        choicesFromRows(rows, 'tier', (value) => ({ value, label: value, color: '#8E8E93' }))
      ),
      submission: fromMeta(SUBMISSION_META),
      receipt: fromMeta(RECEIPT_META),
    };
    SHEET_COLUMNS.forEach((c) => {
      choicesByKey[c.key] = withNotSet(
        (extras.options[c.sheetColumn] || []).map((o) => ({
          value: o.id,
          label: o.label,
          color: o.color,
        }))
      );
    });
    custom.columns.forEach((c) => {
      const choices = fieldFilterChoices(c.field);
      if (choices) choicesByKey[c.key] = withNotSet(choices);
    });

    // Same order as the columns; Receipt only for admins (orderedColumns already drops it).
    return orderedColumns
      .filter((c) => choicesByKey[c.key])
      .map((c) => ({ key: c.key, label: c.label, choices: choicesByKey[c.key] }));
  }, [rows, extras.options, orderedColumns, custom.columns]);

  const filterGroupByKey = useMemo(
    () => Object.fromEntries(filterGroups.map((g) => [g.key, g])),
    [filterGroups]
  );

  // Funnel menu opened from one column's header: { key, anchor }.
  const [columnFilter, setColumnFilter] = useState(null);

  const renderFilterChoices = (group) =>
    group.choices.map((choice) => (
      <MenuItem
        key={`${group.key}-${choice.value}`}
        dense
        onClick={() => toggleFilter(group.key, choice.value)}
      >
        <Checkbox
          size="small"
          checked={(filters[group.key] || []).includes(choice.value)}
          icon={<SquareCheckIcon />}
          checkedIcon={<SquareCheckIcon checked />}
          sx={{ p: 0.5, mr: 1 }}
        />
        <Box
          component="span"
          sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: choice.color,
            mr: 1,
            flexShrink: 0,
          }}
        />
        <ListItemText primary={choice.label} primaryTypographyProps={{ fontSize: 13 }} />
      </MenuItem>
    ));

  // The input updates on every keystroke; filtering the (possibly large) list follows just after,
  // as lower-priority work, so typing never waits on the table.
  const deferredSearch = useDeferredValue(search);

  const emptyMessage = rows.length
    ? 'No creators match your search.'
    : 'No creators in this campaign yet.';

  // A pasted profile link or @handle, else null (plain text search).
  const profileQuery = useMemo(() => parseProfileQuery(deferredSearch), [deferredSearch]);
  // A link search ignores the filters, so their on-state (blue funnels, Unread notes) greys out.
  const filtersPaused = Boolean(profileQuery);

  const filtered = useMemo(() => {
    // A profile link or @handle: an exact handle match over every creator. Filters don't apply,
    // so a filter can never make a creator who's on the list look missing.
    if (profileQuery) {
      return profileQuery.handle ? rows.filter((r) => r.handles.includes(profileQuery.handle)) : [];
    }
    const q = deferredSearch.trim().toLowerCase();
    // The values a row matches for a column's filter: one for built-in columns; for custom
    // columns, each option a multi-select cell has. null: the column is gone (deleted by
    // someone), so its filter no longer applies.
    const rowFilterValues = (key, r) => {
      if (!isFieldKey(key)) return [filterValue(key, r)];
      const field = fieldById.get(fieldIdOf(key));
      if (!field) return null;
      const values = fieldFilterValues(field, r.fieldValues[field.id]);
      return values.length ? values : [NOT_SET];
    };
    return rows.filter((r) => {
      if (
        q &&
        ![
          r.name,
          r.username,
          ...r.handles,
          r.email,
          r.products,
          r.latestComment,
          // Custom column text, e.g. a tracking number
          ...custom.fields.map((f) => formatFieldValue(f, r.fieldValues[f.id])),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (unreadOnly && !(r.notesSummary?.unreadCount > 0)) return false;
      return Object.entries(filters).every(([key, values]) => {
        if (!values.length) return true;
        const rowValues = rowFilterValues(key, r);
        return rowValues === null || rowValues.some((v) => values.includes(v));
      });
    });
  }, [rows, deferredSearch, profileQuery, filters, unreadOnly, custom.fields, fieldById]);

  // Header sorting: { key, dir } or null for the sheet's own order (newest first).
  const [sort, setSort] = useState(null);
  const toggleSort = (key) => setSort((prev) => nextSort(prev, key));

  // Smallest tier first (tiers come ordered by followers); tiers no longer active go after.
  const tierRank = useMemo(() => {
    const names = (tiers || []).map((t) => t.name);
    return (name) => {
      if (!name) return null;
      const i = names.indexOf(name);
      return i === -1 ? names.length : i;
    };
  }, [tiers]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const ctx = {
      tierRank,
      optionIds: Object.fromEntries(
        SHEET_COLUMNS.map((c) => [c.key, (extras.options[c.sheetColumn] || []).map((o) => o.id)])
      ),
    };
    const field = isFieldKey(sort.key) ? fieldById.get(fieldIdOf(sort.key)) : null;
    const valueOf = (r) =>
      field ? fieldSortValue(field, r.fieldValues[field.id]) : builtinSortValue(sort.key, r, ctx);
    return filtered
      .map((r) => ({ r, v: valueOf(r) }))
      .sort((a, b) => compareSortValues(a.v, b.v, sort.dir))
      .map(({ r }) => r);
  }, [filtered, sort, tierRank, extras.options, fieldById]);

  // A sorted column that's no longer shown (unticked, deleted) stops sorting, so the order
  // never comes from a column you can't see.
  useEffect(() => {
    if (sort && sort.key !== 'name' && !visibleColumns.some((c) => c.key === sort.key)) {
      setSort(null);
    }
  }, [sort, visibleColumns]);

  // Tier counters: creators still on the list (not rejected / withdrawn) per tier.
  const tierCounts = useMemo(() => {
    const byTier = new Map();
    rows.forEach((r) => {
      if (r.group === 'dropped') return;
      const key = r.tierName || NOT_SET;
      const entry = byTier.get(key) || { value: key, total: 0, confirmed: 0 };
      entry.total += 1;
      if (r.group === 'confirmed') entry.confirmed += 1;
      byTier.set(key, entry);
    });
    return [...byTier.values()].sort(
      (a, b) =>
        compareSortValues(
          a.value === NOT_SET ? null : tierRank(a.value),
          b.value === NOT_SET ? null : tierRank(b.value),
          'asc'
        ) || String(a.value).localeCompare(String(b.value))
    );
  }, [rows, tierRank]);
  const showTierCounts =
    tierCounts.some((t) => t.value !== NOT_SET) && !custom.hiddenBuiltins.has('tier');

  // Client "Send list for approval": only creators still waiting on the client can be ticked.
  const canSelectForApproval = isClientUser && !isDisabled;
  // Same rule as the old client master list: only creators still waiting on the client.
  const isSelectable = (r) =>
    canSelectForApproval && ['PENDING_REVIEW', 'UNDECIDED', 'PENDING'].includes(r.status);
  const selectableRows = filtered.filter(isSelectable);
  const toggleSelected = (id) =>
    setSelectedForApproval((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  const allSelectableTicked =
    selectableRows.length > 0 && selectableRows.every((r) => selectedForApproval.includes(r.id));
  const toggleAllSelectable = () =>
    setSelectedForApproval(allSelectableTicked ? [] : selectableRows.map((r) => r.id));
  const approvalPitches = rows
    .filter((r) => selectedForApproval.includes(r.id))
    .map((r) => toClientPitch(r.pitch, campaign));

  const sections = useMemo(() => {
    if (!grouped) return [{ key: 'all', label: null, rows: sorted }];
    return STATUS_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      rows: sorted.filter((r) => r.group === g.key),
    })).filter((s) => s.rows.length);
  }, [sorted, grouped]);

  // Big sheets: draw the first rows, then more as the bottom scrolls into view. Counts, totals,
  // search and filters always cover every creator; only drawing is deferred.
  const [renderLimit, setRenderLimit] = useState(RENDER_PAGE);
  const scrollBoxRef = useRef(null);
  const visibleRowCount = sections.reduce(
    (n, s) => n + (!profileQuery && s.label && collapsed.includes(s.key) ? 0 : s.rows.length),
    0
  );
  const hasMoreRows = visibleRowCount > renderLimit;

  // A new search, filter, sort or grouping starts from the top again.
  useEffect(() => {
    setRenderLimit(RENDER_PAGE);
  }, [sorted, grouped]);

  // Uses the scroll position, not an IntersectionObserver: an observer only fires when
  // visibility changes, so if the bottom was already showing when a batch finished drawing it
  // never fired again and the sheet stopped at e.g. "900 of 1006".
  const nearBottom = () => {
    const el = scrollBoxRef.current;
    return Boolean(el) && el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_AHEAD_PX;
  };
  const handleSheetScroll = () => {
    // One batch per render, however many scroll events arrive before it draws.
    if (hasMoreRows && nearBottom()) {
      setRenderLimit((n) => (n === renderLimit ? n + RENDER_PAGE : n));
    }
  };
  // After each batch draws: if the bottom is still in view, draw the next one.
  useEffect(() => {
    if (hasMoreRows && nearBottom()) setRenderLimit((n) => n + RENDER_PAGE);
  }, [hasMoreRows, renderLimit]);

  // Credits of every creator currently shown, for the Total row.
  const totalCredits = useMemo(
    () => filtered.reduce((sum, r) => sum + (Number(r.credits) || 0), 0),
    [filtered]
  );

  const summary = useMemo(() => {
    const confirmed = rows.filter((r) => r.group === 'confirmed');
    return {
      total: rows.length,
      confirmed: confirmed.length,
      credits: confirmed.reduce((sum, r) => sum + (Number(r.credits) || 0), 0),
    };
  }, [rows]);

  const selectedPitch = useMemo(
    () => rows.find((r) => r.id === selectedId)?.pitch ?? null,
    [rows, selectedId]
  );

  // The client popup expects the pitch shaped like the client Creator Master List builds it.
  const clientPitch = useMemo(
    () => (isClientUser && selectedPitch ? toClientPitch(selectedPitch, campaign) : null),
    [isClientUser, selectedPitch, campaign]
  );

  const refresh = () => {
    mutate();
    campaignMutate?.();
  };

  // Live: other people's changes (status, outreach, creators added or removed, Angle / Recipe,
  // submissions, receipts) show up without a reload. The public link has no login, so no socket.
  useMasterlistLive({
    campaignId: campaign?.id,
    enabled: !isPublic,
    onPitches: refresh,
    onSheet: extras.refresh,
  });

  // Add creators: the same chooser and dialogs as the Creator Master List tab.
  const queryClient = useQueryClient();

  // Ported from the old master list: when a guest's metric fetch finishes, the
  // Agreements tab's snapshots and query are stale, so refresh them.
  const pendingIdsRef = useRef(new Set());
  useEffect(() => {
    const pendingNow = new Set(rows.filter((r) => r.pitch?.pendingExtractionId).map((r) => r.id));
    const settled = [...pendingIdsRef.current].some((id) => !pendingNow.has(id));
    pendingIdsRef.current = pendingNow;
    if (settled) {
      campaignMutate?.();
      queryClient.invalidateQueries({ queryKey: ['agreements', campaign?.id] });
    }
  }, [rows, campaignMutate, queryClient, campaign?.id]);
  const { enabled: guestMetricsEnabled } = useGuestMetricsDecision();
  const [addOpen, setAddOpen] = useState(false);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);

  // Same refresh the master list does after adding creators.
  const handleCreatorsAdded = () => {
    refresh();
    // New creators get submissions, so their Submission status changes too.
    extras.refresh();
    queryClient.invalidateQueries({ queryKey: ['agreements', campaign?.id] });
  };

  const handleCreatorTypeSelect = (type) => {
    setAddOpen(false);
    if (type === 'platform') setPlatformOpen(true);
    if (type === 'non-platform') setGuestOpen(true);
  };

  const handleOutreach = async (pitchId, value) => {
    try {
      await axiosInstance.patch(endpoints.campaign.pitch.v3.outreachStatus(pitchId), {
        outreachStatus: value,
      });
      enqueueSnackbar('Outreach status updated', { variant: 'success' });
      mutate();
    } catch (error) {
      enqueueSnackbar(error?.response?.data?.message || 'Failed to update outreach status', {
        variant: 'error',
      });
      // Lets StatusSelect switch back to the saved value.
      throw error;
    }
  };

  // Not shown for now (Export CSV button hidden); kept so it can be switched back on.
  // eslint-disable-next-line no-unused-vars
  const exportCsv = () => {
    const header = ['No', 'Name', ...visibleColumns.map((c) => c.label)];
    const lines = sorted.map((r, i) =>
      [
        i + 1,
        r.name,
        ...visibleColumns.map((c) =>
          c.field ? formatFieldValue(c.field, r.fieldValues[c.field.id]) : textValue(c.key, r)
        ),
      ]
        .map(csv)
        .join(',')
    );
    const blob = new Blob([[header.map(csv).join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign?.name || 'creator-master-list'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderCell = (key, r) => {
    switch (key) {
      case 'status':
        // Clients decide on creators waiting for them: the chip itself opens the popup with
        // Approve / Reject, styled like the other clickable chips (trailing arrow, hover).
        if (canReview(r)) {
          return (
            <Tooltip title="Review creator" placement="top" enterDelay={300}>
              <StatusChip
                color={r.statusColor}
                borderColor={r.statusColor}
                role="button"
                tabIndex={0}
                onClick={() => openReview(r)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openReview(r)}
                sx={{
                  cursor: 'pointer',
                  transition: 'background-color 0.15s',
                  // Light tint of the chip's own colour
                  '&:hover': { bgcolor: `${r.statusColor}14` },
                }}
              >
                {r.statusLabel.toUpperCase()}
                <Iconify icon="eva:chevron-right-fill" width={14} sx={{ flexShrink: 0 }} />
              </StatusChip>
            </Tooltip>
          );
        }
        return (
          <StatusChip color={r.statusColor} borderColor={r.statusColor}>
            {r.statusLabel.toUpperCase()}
          </StatusChip>
        );
      case 'outreach':
        // Shortlist-only rows have no pitch record to save a status on.
        return r.pitch._isShortlistedOnly ? (
          <Empty />
        ) : (
          <StatusSelect
            value={r.outreachStatus}
            options={OUTREACH_STATUS_OPTIONS}
            onChange={(value) => handleOutreach(r.id, value)}
            // Outreach is internal tracking: admins only
            disabled={isDisabled || !isAdmin}
          />
        );
      case 'platform': {
        const icon = getPlatformIcon(r.platform);
        return (
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Iconify icon={icon.icon} width={14} sx={{ color: icon.color, flexShrink: 0 }} />
            <span>{platformLabel(r.platform)}</span>
          </Stack>
        );
      }
      case 'handle':
        if (!r.username) return <Empty />;
        return r.profileUrl ? (
          <Link href={r.profileUrl} target="_blank" rel="noopener" noWrap sx={{ fontSize: 13 }}>
            @{r.username}
          </Link>
        ) : (
          `@${r.username}`
        );
      case 'followers':
        return r.followers != null ? formatNumber(r.followers) : <Empty />;
      case 'er':
        return primaryMetric(r) ?? <Empty />;
      case 'tier':
        return r.tierName ?? <Empty />;
      case 'credits':
        return r.credits ?? <Empty />;
      case 'products':
        return <NoteCell text={r.products} />;
      case 'comments':
        return commentsEnabled && r.creatorId ? (
          <RowNotesPreview summary={r.notesSummary} onOpen={() => openComments(r)} />
        ) : (
          <Empty />
        );
      case 'email':
        return r.email || <Empty />;
      case 'phone':
        return r.phone || <Empty />;
      case 'added':
        return r.createdAt ? fDate(r.createdAt) : <Empty />;
      case 'angle':
      case 'recipe': {
        const column = COLUMNS.find((c) => c.key === key);
        return (
          <SheetOptionCell
            option={r[key]}
            options={extras.options[column.sheetColumn] || []}
            canEdit={canEditSheet}
            onChange={(optionId) => handleSheetValue(r, column.sheetColumn, optionId)}
            onManage={() => setManagingColumn(column)}
          />
        );
      }
      case 'submission':
        return (
          <DerivedStatusChip
            meta={r.submission && SUBMISSION_META[r.submission.stage]}
            suffix={r.submission ? ` ${r.submission.posted}/${r.submission.total}` : undefined}
          />
        );
      case 'receipt':
        return <DerivedStatusChip meta={r.receipt && RECEIPT_META[r.receipt]} />;
      default: {
        const field = isFieldKey(key) ? fieldById.get(fieldIdOf(key)) : null;
        if (!field) return null;
        return (
          <FieldValue
            field={field}
            value={r.fieldValues[field.id]}
            dense
            // Guest rows without a creator account have nothing to save the value on.
            disabled={!canEditFields || !r.creatorId}
            onSave={(value) => custom.setValue(field.id, r.creatorId, value)}
          />
        );
      }
    }
  };

  // Admin row actions: Withdraw (approved creators) or Remove (everyone else), same as the
  // old Creator Master List.
  const showActions = canEditSheet;
  const extraCols = showActions ? 1 : 0;
  const [actionMenu, setActionMenu] = useState(null); // { row, anchor }
  const [removalRow, setRemovalRow] = useState(null);
  const handleRemoved = () => {
    refresh();
    extras.refresh();
    // Withdrawing deletes the agreement and submissions too.
    queryClient.invalidateQueries({ queryKey: ['agreements', campaign?.id] });
  };

  // Latest callbacks for the memoized rows (see SheetRow).
  const rowCtxRef = useRef(null);
  rowCtxRef.current = {
    renderCell,
    toggleSelected,
    openComments,
    openRow: (r) => (isPublic ? openReview(r) : setSelectedId(r.id)),
    openActions: (row, anchor) => setActionMenu({ row, anchor }),
  };
  // What the cells read besides the row itself: when any of it changes, every row redraws.
  const cellDeps = useMemo(
    () => ({}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      extras.options,
      isDisabled,
      isAdmin,
      canEditSheet,
      commentsEnabled,
      isPublic,
      publicLink,
      fieldById,
      canEditFields,
    ]
  );

  const sortAria = (key) => {
    if (sort?.key !== key) return 'none';
    return sort.dir === 'asc' ? 'ascending' : 'descending';
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert severity="error">Couldn&apos;t load creators. Refresh the page to try again.</Alert>
    );
  }

  const tableWidth =
    NO_W +
    NAME_W +
    visibleColumns.reduce((sum, c) => sum + widthOf(c), 0) +
    (showActions ? ACTIONS_W : 0);
  let rowNumber = 0;
  // Rows drawn so far this render (see renderLimit)
  let drawnRows = 0;

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <SheetSearch onSearch={setSearch} inputRef={searchInputRef} />
        {/* Totals are in the bar at the bottom of the page; this pushes the buttons right. */}
        <Box sx={{ flex: 1 }} />
        {canEditSheet && (
          <Button
            onClick={() => setAddOpen(true)}
            startIcon={<Iconify icon="fluent:people-add-28-filled" width={16} />}
            sx={toolbarButtonSx}
          >
            Add creators
          </Button>
        )}
        {canEditSheet && (
          <Button
            onClick={copyApprovalLink}
            disabled={copyingLink}
            startIcon={<Iconify icon="eva:link-2-fill" width={16} />}
            sx={toolbarButtonSx}
          >
            Copy approval link
          </Button>
        )}
        {canSelectForApproval && (
          <Button
            onClick={() => setClientApprovalOpen(true)}
            disabled={!selectedForApproval.length}
            startIcon={<Iconify icon="eva:paper-plane-fill" width={16} />}
            sx={toolbarButtonSx}
          >
            Send list for approval
            {selectedForApproval.length ? ` (${selectedForApproval.length})` : ''}
          </Button>
        )}
        {commentsEnabled && !isPublic && (
          <Button
            aria-pressed={unreadOnly}
            title={filtersPaused && unreadOnly ? PAUSED_FILTER_HINT : undefined}
            onClick={() => setUnreadOnly((v) => !v)}
            startIcon={<Iconify icon="eva:message-circle-fill" width={16} />}
            sx={{
              ...toolbarButtonSx,
              ...(unreadOnly &&
                !filtersPaused && {
                  bgcolor: 'rgba(19, 64, 255, 0.08)',
                  border: `1.5px solid ${BLUE}`,
                  borderBottom: `3px solid ${BLUE}`,
                }),
            }}
          >
            Unread notes
          </Button>
        )}
        <Button
          aria-pressed={grouped}
          onClick={() => setGrouped((g) => !g)}
          startIcon={<Iconify icon="eva:layers-fill" width={16} />}
          sx={toolbarButtonSx}
        >
          {grouped ? 'Ungroup' : 'Group by status'}
        </Button>
        <Button
          onClick={(e) => setColumnsAnchor(e.currentTarget)}
          startIcon={<Iconify icon="eva:options-2-fill" width={16} />}
          sx={toolbarButtonSx}
        >
          Columns ({visibleColumns.length}/{orderedColumns.length})
        </Button>
        {/* Export CSV hidden for now; exportCsv is kept so it can be switched back on. */}
      </Stack>

      {/* Filter for a single column, opened from the funnel in its header */}
      <Menu
        anchorEl={columnFilter?.anchor}
        open={Boolean(columnFilter && filterGroupByKey[columnFilter.key])}
        onClose={() => setColumnFilter(null)}
        slotProps={{ paper: { sx: { maxHeight: 420, minWidth: 200 } } }}
      >
        {columnFilter &&
          filterGroupByKey[columnFilter.key] && [
            ...renderFilterChoices(filterGroupByKey[columnFilter.key]),
            <MenuItem
              key="clear"
              dense
              disabled={!filters[columnFilter.key]?.length}
              onClick={() => setFilters((prev) => ({ ...prev, [columnFilter.key]: [] }))}
              sx={{ borderTop: `1px solid ${BORDER}`, mt: 0.5, pt: 1, fontSize: 13, color: BLUE }}
            >
              Clear
            </MenuItem>,
          ]}
      </Menu>

      <Menu
        anchorEl={columnsAnchor}
        open={Boolean(columnsAnchor)}
        onClose={() => setColumnsAnchor(null)}
        // Two columns of compact rows so the list stays short
        MenuListProps={{
          sx: {
            display: 'grid',
            gridTemplateColumns: `repeat(2, minmax(${custom.canManage ? 190 : 140}px, 1fr))`,
            py: 0.5,
          },
        }}
      >
        {orderedColumns.map((c) => {
          // Receipt is admin-only: never shown to clients, so its eye is locked.
          const blocked = Boolean(c.adminOnly);
          const hiddenFromClient = blocked || custom.isClientHidden(c.key);
          let eyeIcon = 'eva:eye-fill';
          let eyeHint = 'The client sees this column. Click to hide it from them.';
          if (blocked) {
            eyeIcon = 'eva:lock-fill';
            eyeHint = 'Never shown to clients';
          } else if (hiddenFromClient) {
            eyeIcon = 'eva:eye-off-fill';
            eyeHint = 'Hidden from the client. Click to show it to them.';
          }
          return (
            <MenuItem
              key={c.key}
              dense
              onClick={() =>
                setHidden((prev) =>
                  prev.includes(c.key) ? prev.filter((k) => k !== c.key) : [...prev, c.key]
                )
              }
              sx={{ minHeight: 30, py: 0.25, pl: 1, pr: custom.canManage ? 0.5 : 1.5 }}
            >
              <Checkbox
                size="small"
                checked={!hidden.includes(c.key)}
                icon={<SquareCheckIcon />}
                checkedIcon={<SquareCheckIcon checked />}
                sx={{ p: 0.25, mr: 0.75 }}
              />
              <ListItemText
                primary={c.label}
                primaryTypographyProps={{ fontSize: 13, noWrap: true }}
              />
              {c.field && canEditFields && (
                <Tooltip title="Edit column" placement="top">
                  <IconButton
                    size="small"
                    aria-label={`Edit ${c.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setColumnForm({ anchor: menuPanelOf(e), field: c.field });
                    }}
                    sx={{ p: 0.5, color: MUTED, '&:hover': { color: BLUE } }}
                  >
                    <Iconify icon="solar:pen-bold" width={14} />
                  </IconButton>
                </Tooltip>
              )}
              {custom.canManage && (
                <Tooltip title={eyeHint} placement="top">
                  {/* span: a disabled button can't show a tooltip */}
                  <span>
                    <IconButton
                      size="small"
                      disabled={blocked || isDisabled}
                      aria-label={`${hiddenFromClient ? 'Show' : 'Hide'} ${c.label} for the client`}
                      aria-pressed={!hiddenFromClient}
                      onClick={(e) => {
                        e.stopPropagation();
                        // The hook shows the error; the eye switches back on its own.
                        custom.toggleClientHidden(c.key).catch(() => {});
                      }}
                      sx={{
                        p: 0.5,
                        color: hiddenFromClient ? '#D4321C' : MUTED,
                        '&:hover': { color: hiddenFromClient ? '#D4321C' : BLUE },
                      }}
                    >
                      <Iconify icon={eyeIcon} width={16} />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
            </MenuItem>
          );
        })}
        {canEditFields && (
          <MenuItem
            dense
            onClick={(e) => setColumnForm({ anchor: menuPanelOf(e) })}
            sx={{
              gridColumn: '1 / -1',
              borderTop: `1px solid ${BORDER}`,
              mt: 0.5,
              pt: 1,
              fontSize: 13,
              fontWeight: 600,
              color: BLUE,
            }}
          >
            <Iconify icon="mingcute:add-line" width={16} sx={{ mr: 0.75 }} />
            Add a column
          </MenuItem>
        )}
        <MenuItem
          dense
          disabled={order.join() === DEFAULT_ORDER.join() && !Object.keys(widths).length}
          onClick={() => {
            setOrder(DEFAULT_ORDER);
            setWidths({});
          }}
          sx={{
            gridColumn: '1 / -1',
            ...(!canEditFields && { borderTop: `1px solid ${BORDER}`, mt: 0.5, pt: 1 }),
            fontSize: 13,
            color: BLUE,
          }}
        >
          Reset column order and widths
        </MenuItem>
      </Menu>

      <Box
        ref={scrollBoxRef}
        onScroll={hasMoreRows ? handleSheetScroll : undefined}
        sx={{
          border: `1px solid ${BORDER}`,
          borderRadius: 1,
          overflow: 'auto',
          // A sideways trackpad swipe that reaches the edge stays in the sheet, instead of the
          // browser taking it as Back and leaving the campaign. Vertical still hands off to the page.
          overscrollBehaviorX: 'contain',
          maxHeight: 'calc(100vh - 240px)',
          bgcolor: '#FFFFFF',
        }}
      >
        <Box
          component="table"
          ref={tableRef}
          sx={{
            borderCollapse: 'separate',
            borderSpacing: 0,
            tableLayout: 'fixed',
            width: tableWidth,
            ...bodySx,
          }}
        >
          <colgroup>
            <col style={{ width: NO_W }} />
            <col style={{ width: NAME_W }} />
            {visibleColumns.map((c) => (
              <col key={c.key} data-col={c.key} style={{ width: widthOf(c) }} />
            ))}
            {showActions && <col style={{ width: ACTIONS_W }} />}
          </colgroup>

          <thead>
            <tr>
              <Box component="th" sx={{ ...headSx, ...sticky(0, 3), textAlign: 'center' }}>
                {canSelectForApproval && selectableRows.length > 0 ? (
                  <Checkbox
                    size="small"
                    checked={allSelectableTicked}
                    indeterminate={selectedForApproval.length > 0 && !allSelectableTicked}
                    onChange={toggleAllSelectable}
                    inputProps={{ 'aria-label': 'Select all creators waiting for your review' }}
                    icon={<SquareCheckIcon />}
                    checkedIcon={<SquareCheckIcon checked />}
                    sx={{ p: 0.25 }}
                  />
                ) : (
                  'No.'
                )}
              </Box>
              <Box
                component="th"
                title="Click to sort"
                aria-sort={sortAria('name')}
                onClick={() => toggleSort('name')}
                sx={{
                  ...headSx,
                  ...sticky(NO_W, 3),
                  textAlign: 'left',
                  borderRight: `2px solid ${BORDER}`,
                  cursor: 'pointer',
                  userSelect: 'none',
                  '&:hover': { bgcolor: '#EDEDED' },
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.5}>
                  <span>Name</span>
                  {sort?.key === 'name' && <SortArrow dir={sort.dir} />}
                </Stack>
              </Box>
              {visibleColumns.map((c) => {
                const sortable = !UNSORTABLE.includes(c.key);
                return (
                  <Box
                    component="th"
                    key={c.key}
                    title={sortable ? 'Click to sort · drag to move' : 'Drag to move column'}
                    aria-sort={sortable ? sortAria(c.key) : undefined}
                    {...headerDragProps(c.key)}
                    // A drag that ends on the header doesn't fire a click, so dragging never sorts.
                    onClick={sortable ? () => toggleSort(c.key) : undefined}
                    sx={{
                      ...headSx,
                      textAlign: c.align || 'left',
                      cursor: dragKey ? 'grabbing' : 'pointer',
                      userSelect: 'none',
                      opacity: dragKey === c.key ? 0.5 : 1,
                      '&:hover': { bgcolor: '#EDEDED' },
                      ...dropIndicator(c.key),
                    }}
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={0.5}
                      // Right-aligned columns keep their name over the numbers.
                      justifyContent={c.align === 'right' ? 'flex-end' : 'flex-start'}
                      // Room for the resize handle on the right edge.
                      sx={{ pr: 0.5 }}
                    >
                      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.label}
                      </Box>
                      {sort?.key === c.key && <SortArrow dir={sort.dir} />}
                      {custom.canManage && !c.adminOnly && custom.isClientHidden(c.key) && (
                        <Tooltip title="Hidden from the client" placement="top">
                          <Iconify
                            icon="eva:eye-off-fill"
                            width={14}
                            aria-label="Hidden from the client"
                            sx={{ color: '#AEAEB2', flexShrink: 0 }}
                          />
                        </Tooltip>
                      )}
                      {filterGroupByKey[c.key] && (
                        <Tooltip
                          title={filtersPaused && filters[c.key]?.length ? PAUSED_FILTER_HINT : ''}
                          placement="top"
                        >
                          <IconButton
                            size="small"
                            draggable={false}
                            aria-label={`Filter ${c.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setColumnFilter({ key: c.key, anchor: e.currentTarget });
                            }}
                            sx={{
                              p: 0.25,
                              ml: 'auto',
                              color: filters[c.key]?.length && !filtersPaused ? BLUE : '#AEAEB2',
                              '&:hover': { color: BLUE },
                            }}
                          >
                            <Iconify icon="eva:funnel-fill" width={14} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                    {resizeHandle(c)}
                  </Box>
                );
              })}
              {showActions && (
                <Box
                  component="th"
                  aria-label="Actions"
                  sx={{ ...headSx, ...actionsCellSx, top: 0, zIndex: 3 }}
                />
              )}
            </tr>
          </thead>

          <tbody>
            {sections.map((section) => {
              // A profile search shows its match even inside a minimized group.
              const isCollapsed =
                !profileQuery && Boolean(section.label) && collapsed.includes(section.key);
              // Past the drawing limit: later groups (and their headers) appear as you scroll.
              if (!isCollapsed && drawnRows >= renderLimit) return null;
              // Keep numbering stable: collapsed rows still count.
              if (isCollapsed) rowNumber += section.rows.length;

              return (
                <React.Fragment key={section.key}>
                  {section.label && (
                    <Box
                      component="tr"
                      onClick={() => toggleSection(section.key)}
                      aria-expanded={!isCollapsed}
                      sx={{ cursor: 'pointer', '&:hover td': { bgcolor: '#F2F2F2' } }}
                    >
                      <Box
                        component="td"
                        colSpan={2}
                        sx={{
                          ...cellSx,
                          ...sticky(0),
                          height: 32,
                          bgcolor: '#FAFAFA',
                          fontWeight: 600,
                          fontSize: 12,
                          borderRight: `2px solid ${BORDER}`,
                        }}
                      >
                        <Iconify
                          icon={isCollapsed ? 'eva:chevron-right-fill' : 'eva:chevron-down-fill'}
                          width={16}
                          sx={{ color: MUTED, mr: 0.5, verticalAlign: 'middle' }}
                        />
                        {section.label}
                        <Box component="span" sx={{ color: MUTED, fontWeight: 400, ml: 1 }}>
                          {section.rows.length}
                        </Box>
                      </Box>
                      <Box
                        component="td"
                        colSpan={visibleColumns.length + extraCols}
                        sx={{ ...cellSx, height: 32, bgcolor: '#FAFAFA', borderRight: 'none' }}
                      />
                    </Box>
                  )}

                  {!isCollapsed &&
                    section.rows.map((r) => {
                      if (drawnRows >= renderLimit) return null;
                      drawnRows += 1;
                      rowNumber += 1;
                      return (
                        <SheetRow
                          key={r.id}
                          r={r}
                          rowNumber={rowNumber}
                          columns={visibleColumns}
                          selectable={isSelectable(r)}
                          selected={selectedForApproval.includes(r.id)}
                          reviewable={canReview(r)}
                          notesEnabled={commentsEnabled}
                          showActions={showActions}
                          cellDeps={cellDeps}
                          ctxRef={rowCtxRef}
                        />
                      );
                    })}
                </React.Fragment>
              );
            })}

            {/* Reaching this row draws the next batch */}
            {hasMoreRows && (
              <tr>
                <Box
                  component="td"
                  colSpan={2 + visibleColumns.length + extraCols}
                  sx={{ ...cellSx, ...sticky(0), textAlign: 'left', color: MUTED, height: 40 }}
                >
                  Showing {Math.min(renderLimit, visibleRowCount)} of {visibleRowCount} creators ·
                  loading more…
                </Box>
              </tr>
            )}

            {!filtered.length && (
              <tr>
                <Box
                  component="td"
                  colSpan={2 + visibleColumns.length + extraCols}
                  sx={{ ...cellSx, textAlign: 'center', color: MUTED, height: 80 }}
                >
                  {profileQuery ? (
                    <ProfileNotFound
                      query={profileQuery}
                      onAdd={canEditSheet ? () => setAddOpen(true) : undefined}
                    />
                  ) : (
                    emptyMessage
                  )}
                </Box>
              </tr>
            )}
          </tbody>

          {/* Total row: sums Credits for the creators shown (follows search and filters) */}
          {filtered.length > 0 && (
            <tfoot>
              <tr>
                <Box component="td" sx={{ ...footSx, ...sticky(0, 3), bottom: 0 }} />
                <Box
                  component="td"
                  sx={{
                    ...footSx,
                    ...sticky(NO_W, 3),
                    bottom: 0,
                    borderRight: `2px solid ${BORDER}`,
                  }}
                >
                  Total
                </Box>
                {visibleColumns.map((c) => (
                  <Box component="td" key={c.key} sx={{ ...footSx, textAlign: c.align || 'left' }}>
                    {c.key === 'credits' ? totalCredits : ''}
                  </Box>
                ))}
                {showActions && (
                  <Box component="td" sx={{ ...footSx, ...actionsCellSx, bottom: 0, zIndex: 3 }} />
                )}
              </tr>
            </tfoot>
          )}
        </Box>
      </Box>

      {/* Totals and tier counters, pinned to the bottom of the page */}
      <SheetSummaryBar
        summary={{
          total: summary.total,
          confirmed: summary.confirmed,
          credits: summary.credits,
          creditsTotal: campaign?.campaignCredits ?? null,
        }}
        tiers={showTierCounts ? tierCounts : NO_TIERS}
        activeTiers={filters.tier || []}
        noTierValue={NOT_SET}
        onToggleTier={(value) => toggleFilter('tier', value)}
      />

      {notes.enabled && (
        <CreatorNotesDrawer
          campaignId={campaign?.id}
          creator={notesCreator}
          initialThread={notes.openThread}
          onClose={notes.closeNotes}
        />
      )}

      {managingColumn && (
        <ManageOptionsDialog
          column={managingColumn}
          options={extras.options[managingColumn.sheetColumn] || []}
          onClose={() => setManagingColumn(null)}
          onCreate={extras.createOption}
          onUpdate={extras.updateOption}
          onDelete={extras.deleteOption}
        />
      )}

      {custom.canManage && (
        <ColumnFormPopover
          anchorEl={columnForm?.anchor ?? null}
          field={columnForm?.field}
          onClose={() => setColumnForm(null)}
          onCreate={custom.createField}
          onUpdate={custom.updateField}
          onDelete={custom.archiveField}
          clientToggle
        />
      )}

      {showActions && (
        <>
          <Menu
            open={Boolean(actionMenu)}
            anchorEl={actionMenu?.anchor}
            onClose={() => setActionMenu(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <MenuItem
              onClick={() => {
                setActionMenu(null);
                setSelectedId(actionMenu.row.id);
              }}
              sx={{ fontSize: 13 }}
            >
              View
            </MenuItem>
            <MenuItem
              onClick={() => {
                setRemovalRow(actionMenu.row);
                setActionMenu(null);
              }}
              sx={{ fontSize: 13, color: '#D4321C' }}
            >
              {actionMenu && isApprovedPitch(actionMenu.row.pitch)
                ? 'Withdraw from campaign'
                : 'Remove from list'}
            </MenuItem>
          </Menu>
          <PitchRemovalDialog
            open={Boolean(removalRow)}
            onClose={() => setRemovalRow(null)}
            pitch={removalRow?.pitch}
            campaignId={campaign?.id}
            onDone={handleRemoved}
          />
        </>
      )}

      {/* Client: send the ticked creators to their approver (same flow as the old master list) */}
      {canSelectForApproval && (
        <>
          <ApprovalSetupModal
            open={clientApprovalOpen}
            onClose={() => setClientApprovalOpen(false)}
            campaignId={campaign?.id}
            selectedPitches={approvalPitches}
            onSuccess={(link) => {
              setClientApprovalLink(link);
              setClientApprovalOpen(false);
            }}
            onRemoveCreator={(id) => setSelectedForApproval((prev) => prev.filter((x) => x !== id))}
            onViewPitch={(p) => setSelectedId(p.id)}
          />
          <ApprovalConfirmationModal
            open={Boolean(clientApprovalLink)}
            onClose={() => {
              setClientApprovalLink(null);
              setSelectedForApproval([]);
              refresh();
            }}
            approvalLink={clientApprovalLink}
          />
        </>
      )}

      {/* Add creators: same chooser and dialogs as the Creator Master List tab (admins only) */}
      {canEditSheet && (
        <>
          <AddCreatorModal
            open={addOpen}
            onClose={() => setAddOpen(false)}
            onSelect={handleCreatorTypeSelect}
            campaign={campaign}
          />

          <PlatformCreatorModal
            open={platformOpen}
            onClose={() => setPlatformOpen(false)}
            campaign={campaign}
            pitches={rows.map((r) => r.pitch)}
            // Same flag as the guest flow; the extraction endpoints 404 when it is off.
            scrapeEnabled={guestMetricsEnabled}
            onUpdated={handleCreatorsAdded}
          />

          {guestMetricsEnabled ? (
            <AutomaticCreatorScrapeDialog
              open={guestOpen}
              onClose={() => setGuestOpen(false)}
              campaign={campaign}
              campaignId={campaign?.id}
              onUpdated={handleCreatorsAdded}
            />
          ) : (
            <NonPlatformCreatorFormDialog
              open={guestOpen}
              onClose={() => setGuestOpen(false)}
              campaign={campaign}
              campaignId={campaign?.id}
              onUpdated={handleCreatorsAdded}
            />
          )}
        </>
      )}

      {/* Public link: its page renders its own decision popup */}
      {!isPublic && isClientUser && (
        // Clients get the same popup as their Creator Master List: Approve / Maybe / Reject,
        // with reasons and the approver note.
        <PitchModal
          open={Boolean(selectedPitch)}
          onClose={() => setSelectedId(null)}
          pitch={clientPitch}
          campaign={campaign}
          onUpdate={() => {
            refresh();
            setSelectedId(null);
          }}
          readOnly={isDisabled}
          showClientApprovalNote
        />
      )}
      {!isPublic && !isClientUser && (
        <V3PitchModal
          open={Boolean(selectedPitch)}
          onClose={() => setSelectedId(null)}
          pitch={selectedPitch}
          campaign={campaign}
          onUpdate={() => {
            refresh();
            setSelectedId(null);
          }}
          isDisabled={isDisabled}
        />
      )}
    </Stack>
  );
}

MasterlistSheetView.propTypes = {
  campaign: PropTypes.object.isRequired,
  campaignMutate: PropTypes.func,
  isDisabled: PropTypes.bool,
  publicLink: PropTypes.shape({
    pitches: PropTypes.array,
    tiers: PropTypes.array,
    sheet: PropTypes.object,
    fields: PropTypes.object,
    mutate: PropTypes.func,
    canReview: PropTypes.func.isRequired,
    onReview: PropTypes.func.isRequired,
    notesByCreator: PropTypes.instanceOf(Map).isRequired,
    onOpenComments: PropTypes.func.isRequired,
  }),
};
