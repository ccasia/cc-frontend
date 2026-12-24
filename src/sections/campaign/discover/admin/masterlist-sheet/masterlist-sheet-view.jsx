import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useRef, useMemo, useState, useEffect, useCallback, useDeferredValue } from 'react';

import {
  Box,
  Link,
  Menu,
  Stack,
  Alert,
  Dialog,
  Avatar,
  Button,
  Switch,
  Tooltip,
  Checkbox,
  MenuItem,
  Typography,
  ButtonBase,
  IconButton,
  DialogTitle,
  ListItemText,
  DialogContent,
} from '@mui/material';

import { useBlockSwipeBack } from 'src/hooks/use-block-swipe-back';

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
import useChipWidths from './use-chip-widths';
import SheetSummaryBar from './SheetSummaryBar';
import useSheetExtras from './use-sheet-extras';
import SquareCheckIcon from './square-check-icon';
import SheetFilterMenu from './sheet-filter-menu';
import { parseProfileQuery } from './profile-search';
import FieldValue from './custom-columns/FieldValue';
import useMasterlistLive from './use-masterlist-live';
import useMasterlistRows from './use-masterlist-rows';
import useFitTableHeight from './use-fit-table-height';
import ApprovalSetupModal from '../approval-setup-modal';
import { getPlatformIcon } from '../../master-list-row-kit';
import SheetSearch, { useFindShortcut } from './sheet-search';
import V3PitchModal from '../../client/v3-pitches/v3-pitch-modal';
import ColumnFormPopover from './custom-columns/ColumnFormPopover';
import matchCampaignPercentage from '../match-campaign-percentage';
import useCustomColumns from './custom-columns/use-custom-columns';
import { fieldIdOf, isFieldKey } from './custom-columns/constants';
import ApprovalConfirmationModal from '../approval-confirmation-modal';
import { toPlainText } from '../../client/v3-pitches/creator-notes/mentions';
import MasterlistSheetSkeleton from '../components/masterlist-sheet-skeleton';
import useCreatorNotes from '../../client/v3-pitches/creator-notes/use-creator-notes';
import RowNotesPreview from '../../client/v3-pitches/creator-notes/row-notes-preview';
import AddCreatorsDialog from '../../client/v3-pitches/add-creators/AddCreatorsDialog';
import { lower, rankIn, nextSort, numberOrNull, compareSortValues } from './sheet-sort';
import CreatorNotesDrawer from '../../client/v3-pitches/creator-notes/creator-notes-drawer';
import PitchRemovalDialog, { isApprovedPitch } from '../../client/v3-pitches/pitch-removal-dialog';
import useGuestMetricsDecision from '../../client/v3-pitches/guest-extraction/use-guest-metrics-decision';
import {
  fieldSortValue,
  formatFieldValue,
  fieldFilterValues,
  fieldFilterChoices,
} from './custom-columns/utils';
import {
  moveKey,
  SortArrow,
  loadWidths,
  useColumnDrag,
  SHEET_HEAD_SX,
  useColumnResize,
} from './sheet-columns';
import {
  SheetOptionCell,
  SubmissionChips,
  DerivedStatusChip,
  ManageOptionsDialog,
  labelSubmissionItems,
} from './sheet-options';
import {
  COLUMNS,
  UNSORTABLE,
  STATUS_META,
  RECEIPT_META,
  STATUS_GROUPS,
  SHEET_COLUMNS,
  UNKNOWN_STATUS,
  DEFAULT_HIDDEN,
  SUBMISSION_META,
  canManageColumns,
  canUseCreatorNotes,
} from './config';

const HIDDEN_KEY = 'masterlist-sheet:hidden-columns';
const PHONE_SHOWN_KEY = 'masterlist-sheet:phone-shown';
const ORDER_KEY = 'masterlist-sheet:column-order';
const WIDTHS_KEY = 'masterlist-sheet:column-widths';
const GROUP_ORDER_KEY = 'masterlist-sheet:group-order';
const COMMENTS_COLLAPSED_KEY = 'masterlist-sheet:comments-collapsed';
const FOOTER_COUNT_KEY = 'masterlist-sheet:footer-count';
const COMMENTS_COLLAPSED_W = 48;

const BORDER = '#E7E7E7';
const MUTED = '#8E8E93';
const TEXT = '#231F20';
const ROW_HEIGHT = 40;
const CELL_PX = 8;
const CHIP_GAP = 4;
const MAX_FIT_W = 360;
const MORE_W = 28;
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
  ...SHEET_HEAD_SX,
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
  color: '#3A3A3C',
  height: 40,
  px: 1.5,
  fontWeight: 600,
  fontSize: '0.85rem',
  textTransform: 'none',
  whiteSpace: 'nowrap',
  '& .MuiButton-startIcon': { mr: 0.75 },
  '& .MuiButton-endIcon': { ml: 0.5 },
  '&:hover': {
    bgcolor: '#FAFAFB',
    border: '1.5px solid #C9CEDB',
    borderBottom: '3px solid #C9CEDB',
  },
};

const primaryButtonSx = {
  ...toolbarButtonSx,
  px: 2,
  bgcolor: BLUE,
  color: '#FFFFFF',
  border: 'none',
  borderBottom: '3px solid #0B2DBF',
  '&:hover': { bgcolor: '#0F35E0', borderBottom: '3px solid #0B2DBF' },
  '&.Mui-disabled': { bgcolor: '#E7E7E7', color: '#AEAEB2', borderBottom: '3px solid #D1D1D6' },
};

const filterChipSx = (active) => ({
  height: 32,
  px: 1.5,
  gap: 0.75,
  borderRadius: 4,
  fontSize: 13,
  fontWeight: 600,
  whiteSpace: 'nowrap',
  border: `1px solid ${active ? BLUE : BORDER}`,
  bgcolor: active ? 'rgba(19, 64, 255, 0.08)' : '#FFFFFF',
  color: active ? BLUE : '#3A3A3C',
  '&:hover': { borderColor: active ? BLUE : '#C9CEDB' },
});

const shareItemSx = { alignItems: 'flex-start', gap: 1.25, py: 1.25, px: 1.25, borderRadius: 1 };

function loadHidden() {
  try {
    const raw = window.localStorage.getItem(HIDDEN_KEY);
    const hidden = raw ? JSON.parse(raw) : DEFAULT_HIDDEN;
    if (window.localStorage.getItem(PHONE_SHOWN_KEY)) return hidden;
    window.localStorage.setItem(PHONE_SHOWN_KEY, '1');
    return hidden.filter((key) => key !== 'phone');
  } catch {
    return DEFAULT_HIDDEN;
  }
}

const DEFAULT_ORDER = COLUMNS.map((c) => c.key);
const DEFAULT_GROUP_ORDER = STATUS_GROUPS.map((g) => g.key);

function loadGroupOrder() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(GROUP_ORDER_KEY) || '[]');
    const known = Array.isArray(saved) ? saved.filter((k) => DEFAULT_GROUP_ORDER.includes(k)) : [];
    return [...known, ...DEFAULT_GROUP_ORDER.filter((k) => !known.includes(k))];
  } catch {
    return DEFAULT_GROUP_ORDER;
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
const typeText = (r) => [r.typeLabel, r.typeDetail].filter(Boolean).join(' ');

// Plain-text value per column, for search and CSV.
const textValue = (key, r) =>
  ({
    status: r.statusLabel,
    type: typeText(r),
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
    angle: r.angle.map((o) => o.label).join(', '),
    recipe: r.recipe.map((o) => o.label).join(', '),
    submission: labelSubmissionItems(r.submission?.items)
      .map((item) => `${item.name}: ${item.meta?.label ?? ''}`)
      .join(', '),
    receipt: r.receipt ? (RECEIPT_META[r.receipt]?.label ?? '') : '',
  })[key];

const NOT_SET = 'NOT_SET';
const CHIP_FILTERS = ['status', 'outreach'];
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

/** Built-in column value a row sorts on (null = empty). `ctx` has the tier and option orders. */
const builtinSortValue = (key, r, ctx) => {
  switch (key) {
    case 'name':
      return lower(r.name);
    case 'status':
      return STATUS_RANK[r.status] ?? null;
    case 'type':
      return lower(typeText(r));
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
      return r[key].length ? rankIn(ctx.optionIds[key], r[key][0].id) : null;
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
  '& tr.sheet-row > td.sheet-clip': { textOverflow: 'clip', cursor: 'default' },
  // The whole Comments cell opens the notes, not just its text
  '& tr.sheet-row > td.sheet-notes': { cursor: 'pointer' },
  '& tr.sheet-row > td.sheet-notes:hover .MuiButtonBase-root': { color: 'text.primary' },
  '& tr.sheet-row > td.sheet-actions': { ...actionsCellSx, zIndex: 1 },
  '& tr.sheet-row > td.sheet-pinned': {
    position: 'sticky',
    right: 'var(--pinned-right)',
    zIndex: 1,
    borderLeft: `2px solid ${BORDER}`,
  },
};

const pinnedCellSx = {
  position: 'sticky',
  right: 'var(--pinned-right)',
  borderLeft: `2px solid ${BORDER}`,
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
const STATUS_COUNT_LABELS = { confirmed: 'Approved', client: 'Sent to client' };

const CLIENT_VISIBLE_STATUSES = [
  'SENT_TO_CLIENT',
  'INVITED',
  'APPROVED',
  'REJECTED',
  'MAYBE',
  'AGREEMENT_PENDING',
  'AGREEMENT_SUBMITTED',
  'AWAITING_APPROVAL',
];

const CLIENT_STATUS_OF = {
  SENT_TO_CLIENT: 'PENDING_REVIEW',
  INVITED: 'PENDING_REVIEW',
  AGREEMENT_PENDING: 'APPROVED',
  AGREEMENT_SUBMITTED: 'APPROVED',
};

function asClientRow(r) {
  const raw = String(r.pitch?.status || r.status || '').toUpperCase();
  if (!CLIENT_VISIBLE_STATUSES.includes(raw)) return null;
  const status = CLIENT_STATUS_OF[raw] ?? raw;
  const meta = STATUS_META[status] || UNKNOWN_STATUS;
  return {
    ...r,
    status,
    statusLabel: meta.label,
    statusColor: meta.color,
    group: STATUS_GROUPS.find((g) => g.statuses.includes(status))?.key ?? 'pending',
  };
}

function CollapsedNotes({ summary }) {
  const unread = summary?.unreadCount || 0;
  const hasNotes = Boolean(summary?.pinned ?? summary?.lastNote);
  return (
    <Box
      aria-label={unread ? `Open comments, ${unread} unread` : 'Open comments'}
      sx={{ position: 'relative', display: 'flex', justifyContent: 'center', color: MUTED }}
    >
      <Iconify
        icon={hasNotes ? 'solar:chat-round-dots-bold' : 'solar:chat-round-line-linear'}
        width={18}
        sx={{ color: hasNotes ? '#636366' : '#C7C7CC' }}
      />
      {unread > 0 && (
        <Box
          sx={{
            position: 'absolute',
            top: -2,
            right: 'calc(50% - 12px)',
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: BLUE,
            border: '1.5px solid #FFFFFF',
          }}
        />
      )}
    </Box>
  );
}

CollapsedNotes.propTypes = { summary: PropTypes.object };

function CommentsHead({ label, collapsed, onToggle, clientHidden, resizeHandle }) {
  return (
    <Box
      component="th"
      sx={{ ...headSx, ...pinnedCellSx, top: 0, zIndex: 3, px: collapsed ? 0 : 1 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent={collapsed ? 'center' : 'flex-start'}
        spacing={0.5}
      >
        {!collapsed && (
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {label}
          </Box>
        )}
        {!collapsed && clientHidden && (
          <Tooltip title="Hidden from the client" placement="top">
            <Iconify
              icon="solar:eye-closed-linear"
              width={14}
              aria-label="Hidden from the client"
              sx={{ color: '#AEAEB2', flexShrink: 0 }}
            />
          </Tooltip>
        )}
        <Tooltip title={collapsed ? `Show ${label}` : `Collapse ${label}`} placement="top">
          <IconButton
            size="small"
            aria-label={collapsed ? `Show ${label}` : `Collapse ${label}`}
            onClick={onToggle}
            sx={{
              p: 0.25,
              ...(!collapsed && { ml: 'auto' }),
              color: '#AEAEB2',
              '&:hover': { color: BLUE },
            }}
          >
            <Iconify
              icon={collapsed ? 'solar:alt-arrow-left-linear' : 'solar:alt-arrow-right-linear'}
              width={16}
            />
          </IconButton>
        </Tooltip>
      </Stack>
      {resizeHandle}
    </Box>
  );
}

CommentsHead.propTypes = {
  label: PropTypes.string.isRequired,
  collapsed: PropTypes.bool,
  onToggle: PropTypes.func.isRequired,
  clientHidden: PropTypes.bool,
  resizeHandle: PropTypes.node,
};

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
          const className = [
            c.chip && 'sheet-clip',
            opensNotes && 'sheet-notes',
            c.key === 'comments' && 'sheet-pinned',
          ]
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
    type: typeText(r) || null,
    outreach: r.outreachStatus,
    platform: r.platform,
    tier: r.tierName,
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
  clientPreview = false,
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
  const { statuses: sheetStatuses, valuesOf: sheetValuesOf } = extras;
  const isAdmin = !isPublic && ['admin', 'superadmin'].includes(user?.role);
  const isClientUser = !isPublic && user?.role === 'client';
  const previewAsClient = clientPreview;
  const [previewOpen, setPreviewOpen] = useState(false);
  const canEditSheet = isAdmin && !isDisabled && !previewAsClient;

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
  const canEditFields = custom.canManage && !isDisabled && !previewAsClient;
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

  const allRows = useMemo(
    () =>
      baseRows.map((r) => {
        const summary = notesByCreator.get(r.creatorId);
        const latest = summary?.pinned ?? summary?.lastNote;
        const status = sheetStatuses[r.creatorId];
        return {
          ...r,
          notesSummary: summary,
          latestComment: latest ? toPlainText(latest.text) : '',
          angle: sheetValuesOf(r.creatorId, 'ANGLE'),
          recipe: sheetValuesOf(r.creatorId, 'RECIPE'),
          submission: status?.submission ?? null,
          receipt: status?.receipt ?? null,
          agreementApproved: Boolean(status?.agreementApproved),
          // Custom column values: { fieldId: value }
          fieldValues: custom.valuesByCreator.get(r.creatorId) || NO_FIELD_VALUES,
        };
      }),
    [baseRows, notesByCreator, sheetStatuses, sheetValuesOf, custom.valuesByCreator]
  );
  const rows = useMemo(
    () => (previewAsClient ? allRows.map(asClientRow).filter(Boolean) : allRows),
    [allRows, previewAsClient]
  );
  const unreadCreators = useMemo(
    () => rows.filter((r) => r.notesSummary?.unreadCount > 0).length,
    [rows]
  );

  const handleSheetValues = async (r, column, optionIds) => {
    try {
      await extras.setValues(r.creatorId, column, optionIds);
    } catch (error) {
      throw new Error(error?.response?.data?.message || 'Failed to save');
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
  useFindShortcut(searchInputRef);
  const [grouped, setGrouped] = useState(true);
  const [hidden, setHidden] = useState(loadHidden);
  const [order, setOrder] = useState(loadOrder);
  const [groupOrder, setGroupOrder] = useState(loadGroupOrder);
  const [widths, setWidths] = useState(() => loadWidths(WIDTHS_KEY));
  const [commentsCollapsed, setCommentsCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COMMENTS_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [footerCount, setFooterCount] = useState(() => {
    try {
      return window.localStorage.getItem(FOOTER_COUNT_KEY) || 'group:confirmed';
    } catch {
      return 'group:confirmed';
    }
  });
  const selectFooterCount = (key) => {
    setFooterCount(key);
    try {
      window.localStorage.setItem(FOOTER_COUNT_KEY, key);
    } catch {
      setFooterCount(key);
    }
  };
  const toggleCommentsCollapsed = () =>
    setCommentsCollapsed((prev) => {
      try {
        window.localStorage.setItem(COMMENTS_COLLAPSED_KEY, prev ? '0' : '1');
      } catch {
        return !prev;
      }
      return !prev;
    });
  const [columnsAnchor, setColumnsAnchor] = useState(null);
  useBlockSwipeBack(Boolean(columnsAnchor));
  const [shareAnchor, setShareAnchor] = useState(null);
  useBlockSwipeBack(Boolean(shareAnchor));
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
      window.localStorage.setItem(GROUP_ORDER_KEY, JSON.stringify(groupOrder));
    } catch {
      // Storage blocked: the choice just won't be remembered.
    }
  }, [hidden, order, widths, groupOrder]);

  // A column's width: what this person dragged it to, else its default.
  const optionLabels = useMemo(
    () => SHEET_COLUMNS.flatMap((c) => (extras.options[c.sheetColumn] || []).map((o) => o.label)),
    [extras.options]
  );
  const [chipWidths, chipSizer] = useChipWidths(optionLabels);
  const fitWidths = useMemo(() => {
    const fitted = {};
    SHEET_COLUMNS.forEach((c) => {
      let widest = 0;
      rows.forEach((r) => {
        const picked = r[c.key];
        if (!picked.length) return;
        const chips = picked.reduce((sum, o) => sum + (chipWidths.get(o.label) ?? 0), 0);
        widest = Math.max(widest, chips + CHIP_GAP * (picked.length - 1));
      });
      if (widest) {
        fitted[c.key] = Math.min(MAX_FIT_W, Math.max(c.width, Math.ceil(widest) + CELL_PX * 2));
      }
    });
    return fitted;
  }, [rows, chipWidths]);
  const defaultWidthOf = (c) => fitWidths[c.key] ?? c.width;
  const widthOf = (c) =>
    c.key === 'comments' && commentsCollapsed
      ? COMMENTS_COLLAPSED_W
      : (widths[c.key] ?? defaultWidthOf(c));
  const chipsThatFit = (picked, column) => {
    const room = widthOf(column) - CELL_PX * 2;
    let used = 0;
    for (let i = 0; i < picked.length; i += 1) {
      const next = used + (i ? CHIP_GAP : 0) + (chipWidths.get(picked[i].label) ?? 0);
      const reserve = i < picked.length - 1 ? CHIP_GAP + MORE_W : 0;
      if (next + reserve > room) return Math.max(1, i);
      used = next;
    }
    return picked.length;
  };

  const { tableRef, resizeRef, resizeHandle } = useColumnResize({
    widthOf,
    defaultWidthOf,
    setWidths,
  });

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
  const { hiddenBuiltins, isClientHidden } = custom;
  const orderedColumns = useMemo(
    () =>
      effectiveOrder
        .map((key) => allColumns.find((c) => c.key === key))
        .filter(
          (c) =>
            c &&
            ((isAdmin && !previewAsClient) || !c.adminOnly) &&
            !hiddenBuiltins.has(c.key) &&
            !(previewAsClient && isClientHidden(c.key))
        ),
    [effectiveOrder, allColumns, isAdmin, previewAsClient, hiddenBuiltins, isClientHidden]
  );
  // Memoized: the rows (SheetRow) only redraw when this array actually changes.
  const visibleColumns = useMemo(() => {
    const shown = orderedColumns.filter((c) => !hidden.includes(c.key));
    const comments = shown.find((c) => c.key === 'comments');
    return comments ? [...shown.filter((c) => c !== comments), comments] : shown;
  }, [orderedColumns, hidden]);

  const { dragKey, headerDragProps, dropIndicator } = useColumnDrag({
    order: effectiveOrder,
    onMove: moveColumn,
    resizeRef,
  });

  const canReorderGroups = isAdmin && !previewAsClient;
  const groupDrag = useColumnDrag({
    order: groupOrder,
    onMove: (from, to) => setGroupOrder((prev) => moveKey(prev, from, to)),
    vertical: true,
  });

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
      type: choicesFromRows(rows, 'type', (value) => ({ value, label: value, color: '#8E8E93' })),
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

  // The input updates on every keystroke; filtering the (possibly large) list follows just after,
  // as lower-priority work, so typing never waits on the table.
  const deferredSearch = useDeferredValue(search);

  const emptyMessage = rows.length
    ? 'No creators match your search.'
    : 'No creators in this campaign yet.';

  // A pasted profile link or @handle, else null (plain text search).
  const profileQuery = useMemo(() => parseProfileQuery(deferredSearch), [deferredSearch]);
  // A link search ignores the filters, so their on-state (blue funnels, the Unread chip) greys out.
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
      if (key === 'angle' || key === 'recipe') {
        return r[key].length ? r[key].map((o) => o.id) : [NOT_SET];
      }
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

  const tierCounts = useMemo(() => {
    const byTier = new Map();
    filtered.forEach((r) => {
      if (!r.agreementApproved) return;
      const key = r.tierName || NOT_SET;
      const entry = byTier.get(key) || {
        value: key,
        label: key === NOT_SET ? 'No tier' : key,
        count: 0,
      };
      entry.count += 1;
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
  }, [filtered, tierRank]);
  const showTierCounts = tierCounts.length > 0 && !hiddenBuiltins.has('tier');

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
    const groups = canReorderGroups
      ? groupOrder.map((key) => STATUS_GROUPS.find((g) => g.key === key))
      : STATUS_GROUPS;
    return groups
      .map((g) => ({
        key: g.key,
        label: g.label,
        tint: g.tint,
        rows: sorted.filter((r) => r.group === g.key),
      }))
      .filter((s) => s.rows.length);
  }, [sorted, grouped, canReorderGroups, groupOrder]);

  // Big sheets: draw the first rows, then more as the bottom scrolls into view. Counts, totals,
  // search and filters always cover every creator; only drawing is deferred.
  const [renderLimit, setRenderLimit] = useState(RENDER_PAGE);
  const scrollBoxRef = useRef(null);
  const [scrollBoxEl, setScrollBoxEl] = useState(null);
  const setScrollBox = useCallback((el) => {
    scrollBoxRef.current = el;
    setScrollBoxEl(el);
  }, []);
  const summaryBarRef = useRef(null);
  useFitTableHeight(previewAsClient ? null : scrollBoxEl, summaryBarRef);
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

  const countGroups = useMemo(() => {
    const groups = [
      {
        title: 'Status',
        items: STATUS_GROUPS.map((g) => ({
          key: `group:${g.key}`,
          label: STATUS_COUNT_LABELS[g.key] ?? g.label,
          count: filtered.filter((r) => r.group === g.key).length,
        })),
      },
    ];
    if (!hiddenBuiltins.has('outreach')) {
      groups.push({
        title: 'Outreach',
        items: OUTREACH_STATUS_OPTIONS.map((o) => ({
          key: `outreach:${o.value}`,
          label: o.label,
          count: filtered.filter((r) => r.outreachStatus === o.value).length,
        })),
      });
    }
    return groups;
  }, [filtered, hiddenBuiltins]);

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
  const [platformOpen, setPlatformOpen] = useState(false);

  // Same refresh the master list does after adding creators.
  const handleCreatorsAdded = () => {
    refresh();
    // New creators get submissions, so their Submission status changes too.
    extras.refresh();
    queryClient.invalidateQueries({ queryKey: ['agreements', campaign?.id] });
  };

  const openAddCreators = () => setPlatformOpen(true);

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
                <Iconify icon="solar:alt-arrow-right-linear" width={14} sx={{ flexShrink: 0 }} />
              </StatusChip>
            </Tooltip>
          );
        }
        return (
          <StatusChip color={r.statusColor} borderColor={r.statusColor}>
            {r.statusLabel.toUpperCase()}
          </StatusChip>
        );
      case 'type':
        if (!r.typeLabel) return <Empty />;
        return (
          <>
            {r.typeLabel}
            {r.typeDetail && (
              <Box component="span" sx={{ color: MUTED, ml: 0.5 }}>
                {r.typeDetail}
              </Box>
            )}
          </>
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
        if (!commentsEnabled || !r.creatorId) return <Empty />;
        if (commentsCollapsed) return <CollapsedNotes summary={r.notesSummary} />;
        return <RowNotesPreview summary={r.notesSummary} onOpen={() => openComments(r)} />;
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
            label={column.label}
            values={r[key]}
            limit={chipsThatFit(r[key], column)}
            options={extras.options[column.sheetColumn] || []}
            canEdit={canEditSheet}
            onChange={(optionIds) => handleSheetValues(r, column.sheetColumn, optionIds)}
            onManage={() => setManagingColumn(column)}
          />
        );
      }
      case 'submission':
        return <SubmissionChips submission={r.submission} />;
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
  const canPreviewAsClient = isAdmin && !previewAsClient;
  const hiddenColumnCount = orderedColumns.length - visibleColumns.length;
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
      chipWidths,
      widths,
      fitWidths,
      commentsCollapsed,
    ]
  );

  const sortAria = (key) => {
    if (sort?.key !== key) return 'none';
    return sort.dir === 'asc' ? 'ascending' : 'descending';
  };

  if (isLoading) {
    return <MasterlistSheetSkeleton campaignId={campaign?.id} />;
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
        <SheetSearch
          onSearch={setSearch}
          inputRef={searchInputRef}
          placeholder="Search or paste a profile link"
          ariaLabel="Search creators, or paste a profile link"
        />
        {commentsEnabled && !isPublic && (unreadCreators > 0 || unreadOnly) && (
          <ButtonBase
            aria-pressed={unreadOnly}
            title={filtersPaused && unreadOnly ? PAUSED_FILTER_HINT : undefined}
            onClick={() => setUnreadOnly((v) => !v)}
            sx={filterChipSx(unreadOnly && !filtersPaused)}
          >
            <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#FF3B30' }} />
            Unread · {unreadCreators}
          </ButtonBase>
        )}
        <Box sx={{ flex: 1 }} />
        <Button
          onClick={(e) => setColumnsAnchor(e.currentTarget)}
          aria-haspopup="menu"
          startIcon={<Iconify icon="solar:tuning-2-linear" width={16} />}
          endIcon={<Iconify icon="solar:alt-arrow-down-linear" width={14} />}
          sx={toolbarButtonSx}
        >
          {hiddenColumnCount ? `View · ${hiddenColumnCount} hidden` : 'View'}
        </Button>
        {(canEditSheet || canPreviewAsClient) && (
          <Button
            onClick={(e) => setShareAnchor(e.currentTarget)}
            aria-haspopup="menu"
            startIcon={<Iconify icon="solar:share-linear" width={16} />}
            endIcon={<Iconify icon="solar:alt-arrow-down-linear" width={14} />}
            sx={toolbarButtonSx}
          >
            Share with client
          </Button>
        )}
        {canSelectForApproval && (
          <Button
            onClick={() => setClientApprovalOpen(true)}
            disabled={!selectedForApproval.length}
            startIcon={<Iconify icon="solar:plain-2-linear" width={16} />}
            sx={primaryButtonSx}
          >
            Send list for approval
            {selectedForApproval.length ? ` (${selectedForApproval.length})` : ''}
          </Button>
        )}
        {canEditSheet && (
          <Button
            onClick={openAddCreators}
            startIcon={<Iconify icon="fluent:people-add-28-filled" width={16} />}
            sx={primaryButtonSx}
          >
            Add creators
          </Button>
        )}
        {/* Export CSV hidden for now; exportCsv is kept so it can be switched back on. */}
      </Stack>

      {/* Filter for a single column, opened from the funnel in its header */}
      {chipSizer}
      <SheetFilterMenu
        anchorEl={columnFilter && filterGroupByKey[columnFilter.key] ? columnFilter.anchor : null}
        choices={filterGroupByKey[columnFilter?.key]?.choices ?? []}
        chips={CHIP_FILTERS.includes(columnFilter?.key)}
        selected={filters[columnFilter?.key] || []}
        onToggle={(value) => toggleFilter(columnFilter.key, value)}
        onClear={() => setFilters((prev) => ({ ...prev, [columnFilter.key]: [] }))}
        onClose={() => setColumnFilter(null)}
      />

      <Menu
        anchorEl={shareAnchor}
        open={Boolean(shareAnchor)}
        onClose={() => setShareAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        MenuListProps={{ sx: { width: 300, p: 0.5 } }}
      >
        {canEditSheet && (
          <MenuItem
            disabled={copyingLink}
            onClick={() => {
              setShareAnchor(null);
              copyApprovalLink();
            }}
            sx={shareItemSx}
          >
            <Iconify icon="eva:link-2-fill" width={18} sx={{ color: BLUE, mt: 0.25 }} />
            <ListItemText
              primary="Copy approval link"
              secondary="The client approves creators without logging in"
              primaryTypographyProps={{ fontSize: 13.5, fontWeight: 600 }}
              secondaryTypographyProps={{ fontSize: 12, whiteSpace: 'normal' }}
              sx={{ m: 0 }}
            />
          </MenuItem>
        )}
        {canPreviewAsClient && (
          <MenuItem
            onClick={() => {
              setShareAnchor(null);
              setPreviewOpen(true);
            }}
            sx={shareItemSx}
          >
            <Iconify icon="solar:eye-linear" width={18} sx={{ color: BLUE, mt: 0.25 }} />
            <ListItemText
              primary="Preview as client"
              secondary="See the list the way the client does"
              primaryTypographyProps={{ fontSize: 13.5, fontWeight: 600 }}
              secondaryTypographyProps={{ fontSize: 12, whiteSpace: 'normal' }}
              sx={{ m: 0 }}
            />
          </MenuItem>
        )}
      </Menu>

      <Menu
        anchorEl={columnsAnchor}
        open={Boolean(columnsAnchor)}
        onClose={() => setColumnsAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        // Two columns of compact rows so the list stays short
        MenuListProps={{
          sx: {
            display: 'grid',
            gridTemplateColumns: `repeat(2, minmax(${custom.canManage ? 190 : 140}px, 1fr))`,
            py: 0.5,
          },
        }}
      >
        <MenuItem
          dense
          onClick={() => setGrouped((g) => !g)}
          sx={{ gridColumn: '1 / -1', minHeight: 36, justifyContent: 'space-between', px: 1.25 }}
        >
          <Typography sx={{ fontSize: 13 }}>Group by status</Typography>
          <Switch size="small" checked={grouped} tabIndex={-1} />
        </MenuItem>
        <Typography
          sx={{
            gridColumn: '1 / -1',
            borderTop: `1px solid ${BORDER}`,
            mt: 0.5,
            pt: 1,
            pb: 0.5,
            px: 1.25,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: MUTED,
          }}
        >
          Columns
        </Typography>
        {orderedColumns.map((c) => {
          // Receipt is admin-only: never shown to clients, so its eye is locked.
          const blocked = Boolean(c.adminOnly);
          const hiddenFromClient = blocked || custom.isClientHidden(c.key);
          let eyeIcon = 'solar:eye-linear';
          let eyeHint = 'The client sees this column. Click to hide it from them.';
          if (blocked) {
            eyeIcon = 'solar:lock-keyhole-minimalistic-linear';
            eyeHint = 'Never shown to clients';
          } else if (hiddenFromClient) {
            eyeIcon = 'solar:eye-closed-linear';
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
                    <Iconify icon="solar:pen-linear" width={14} />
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
        ref={setScrollBox}
        onScroll={hasMoreRows ? handleSheetScroll : undefined}
        sx={{
          border: `1px solid ${BORDER}`,
          borderRadius: 1,
          overflow: 'auto',
          overscrollBehavior: 'contain',
          maxHeight: previewAsClient ? 'calc(90vh - 220px)' : 'calc(100vh - 240px)',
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
            '--pinned-right': `${showActions ? ACTIONS_W : 0}px`,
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
                if (c.key === 'comments') {
                  return (
                    <CommentsHead
                      key={c.key}
                      label={c.label}
                      collapsed={commentsCollapsed}
                      onToggle={toggleCommentsCollapsed}
                      clientHidden={
                        custom.canManage && custom.isClientHidden(c.key) ? true : undefined
                      }
                      resizeHandle={commentsCollapsed ? null : resizeHandle(c)}
                    />
                  );
                }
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
                            icon="solar:eye-closed-linear"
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
                            <Iconify icon="solar:filter-linear" width={14} />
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
                      {...(canReorderGroups && {
                        ...groupDrag.headerDragProps(section.key),
                        title: 'Click to minimize · drag to move the group',
                      })}
                      sx={{
                        cursor: 'pointer',
                        opacity: groupDrag.dragKey === section.key ? 0.5 : 1,
                        '& td': {
                          bgcolor: section.tint ?? '#FAFAFA',
                          ...groupDrag.dropIndicator(section.key),
                        },
                        '&:hover td': { filter: 'brightness(0.97)' },
                      }}
                    >
                      <Box
                        component="td"
                        colSpan={2}
                        sx={{
                          ...cellSx,
                          ...sticky(0, 3),
                          top: SHEET_HEAD_SX.height,
                          height: 40,
                          fontWeight: 600,
                          fontSize: 15,
                          color: '#221F20',
                          borderRight: 'none',
                        }}
                      >
                        <Iconify
                          icon={isCollapsed ? 'solar:alt-arrow-right-linear' : 'solar:alt-arrow-down-linear'}
                          width={18}
                          sx={{ color: '#636366', mr: 0.5, verticalAlign: 'middle' }}
                        />
                        {section.label}
                        <Box
                          component="span"
                          sx={{
                            ml: 1,
                            px: 0.875,
                            py: 0.125,
                            borderRadius: 999,
                            bgcolor: 'rgba(255, 255, 255, 0.8)',
                            color: '#636366',
                            fontSize: 12,
                            fontWeight: 600,
                            verticalAlign: 'middle',
                          }}
                        >
                          {section.rows.length}
                        </Box>
                      </Box>
                      <Box
                        component="td"
                        colSpan={visibleColumns.length + extraCols}
                        sx={{
                          ...cellSx,
                          position: 'sticky',
                          top: SHEET_HEAD_SX.height,
                          zIndex: 2,
                          height: 40,
                          borderRight: 'none',
                        }}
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
                      onAdd={canEditSheet ? openAddCreators : undefined}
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
                  <Box
                    component="td"
                    key={c.key}
                    sx={{
                      ...footSx,
                      textAlign: c.align || 'left',
                      ...(c.key === 'comments' && { ...pinnedCellSx, bottom: 0, zIndex: 3 }),
                    }}
                  >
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
        creators={{ shown: filtered.length, total: rows.length }}
        countGroups={countGroups}
        selectedCount={footerCount}
        onSelectCount={selectFooterCount}
        tiers={showTierCounts ? tierCounts : NO_TIERS}
        barRef={summaryBarRef}
        inline={previewAsClient}
      />

      {isAdmin && !previewAsClient && (
        <ClientPreviewDialog
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          campaign={campaign}
          campaignMutate={campaignMutate}
        />
      )}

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

      {canEditSheet && (
        <AddCreatorsDialog
          open={platformOpen}
          onClose={() => setPlatformOpen(false)}
          campaign={campaign}
          pitches={rows.map((r) => r.pitch)}
          scrapeEnabled={guestMetricsEnabled}
          allowGuests
          onUpdated={handleCreatorsAdded}
        />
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
  clientPreview: PropTypes.bool,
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

function ClientPreviewDialog({ open, onClose, campaign, campaignMutate }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xl"
      PaperProps={{ sx: { height: '90vh', borderRadius: 2 } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 2 }}>
        <Iconify icon="solar:eye-linear" width={22} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6">Client preview</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            The master list as the client sees it: only the creators and columns they can see,
            read-only.
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close client preview">
          <Iconify icon="mingcute:close-line" width={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pb: 2 }}>
        {open && (
          <MasterlistSheetView
            campaign={campaign}
            campaignMutate={campaignMutate}
            isDisabled
            clientPreview
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

ClientPreviewDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  campaign: PropTypes.object.isRequired,
  campaignMutate: PropTypes.func,
};
