import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useRef, useMemo, useState, useEffect, useDeferredValue } from 'react';

import {
  Box,
  Link,
  Avatar,
  Menu,
  Stack,
  Alert,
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
import { platformMeta, formatPrimaryMetric } from 'src/utils/platform-metric';
import axiosInstance, { endpoints } from 'src/utils/axios';

import { OUTREACH_STATUS_OPTIONS } from 'src/contants/outreach';

import Iconify from 'src/components/iconify';
import { StatusChip, StatusSelect } from 'src/components/status-chip';

import { useAuthContext } from 'src/auth/hooks';

import useMasterlistRows from './use-masterlist-rows';
import V3PitchModal from '../../client/v3-pitches/v3-pitch-modal';
import PitchModal from '../pitch-modal';
import PitchRemovalDialog, { isApprovedPitch } from '../../client/v3-pitches/pitch-removal-dialog';
import ApprovalSetupModal from '../approval-setup-modal';
import ApprovalConfirmationModal from '../approval-confirmation-modal';
import matchCampaignPercentage from '../match-campaign-percentage';
import {
  AddCreatorModal,
  PlatformCreatorModal,
  NonPlatformCreatorFormDialog,
} from '../../client/v3-pitches/campaign-v3-pitches';
import useGuestMetricsDecision from '../../client/v3-pitches/guest-extraction/use-guest-metrics-decision';
import AutomaticCreatorScrapeDialog from '../../client/v3-pitches/guest-extraction/automatic-creator-scrape-dialog';
import { getPlatformIcon } from '../../master-list-row-kit';
import { toPlainText } from '../../client/v3-pitches/creator-notes/mentions';
import useCreatorNotes from '../../client/v3-pitches/creator-notes/use-creator-notes';
import RowNotesPreview from '../../client/v3-pitches/creator-notes/row-notes-preview';
import CreatorNotesDrawer from '../../client/v3-pitches/creator-notes/creator-notes-drawer';
import useSheetExtras from './use-sheet-extras';
import SquareCheckIcon from './square-check-icon';
import { SheetOptionCell, DerivedStatusChip, ManageOptionsDialog } from './sheet-options';
import {
  COLUMNS,
  RECEIPT_META,
  STATUS_GROUPS,
  SHEET_COLUMNS,
  DEFAULT_HIDDEN,
  SUBMISSION_META,
  canUseCreatorNotes,
} from './config';

const HIDDEN_KEY = 'masterlist-sheet:hidden-columns';
const ORDER_KEY = 'masterlist-sheet:column-order';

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

// Saved column order; drops keys that no longer exist and appends new columns at the end.
function loadOrder() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ORDER_KEY) || '[]');
    const known = Array.isArray(saved) ? saved.filter((k) => DEFAULT_ORDER.includes(k)) : [];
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
function SheetSearch({ onSearch }) {
  const [value, setValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => onSearch(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value, onSearch]);

  return (
    <TextField
      size="small"
      placeholder="Search creators"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      sx={{ width: { xs: '100%', sm: 260 }, bgcolor: '#FFFFFF' }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Iconify icon="eva:search-fill" width={18} sx={{ color: MUTED }} />
          </InputAdornment>
        ),
      }}
    />
  );
}

SheetSearch.propTypes = { onSearch: PropTypes.func.isRequired };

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
        };
      }),
    [baseRows, notesByCreator, sheetStatuses, sheetValueOf]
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
  const [grouped, setGrouped] = useState(true);
  const [hidden, setHidden] = useState(loadHidden);
  const [order, setOrder] = useState(loadOrder);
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
    } catch {
      // Storage blocked: the choice just won't be remembered.
    }
  }, [hidden, order]);

  // No. and Name stay fixed on the left; every other column can be dragged into a new spot.
  // Admin-only columns (Receipt) are left out for clients.
  const orderedColumns = useMemo(
    () =>
      order
        .map((key) => COLUMNS.find((c) => c.key === key))
        .filter((c) => c && (isAdmin || !c.adminOnly)),
    [order, isAdmin]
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
      if (dragKey) setOrder((prev) => moveKey(prev, dragKey, key));
      endDrag();
    },
    onDragEnd: endDrag,
  });

  // Blue line on the side the dragged column will land.
  const dropIndicator = (key) => {
    if (!dragKey || overKey !== key || dragKey === key) return {};
    const movingRight = order.indexOf(dragKey) < order.indexOf(key);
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

    // Same order as the columns; Receipt only for admins (orderedColumns already drops it).
    return orderedColumns
      .filter((c) => choicesByKey[c.key])
      .map((c) => ({ key: c.key, label: c.label, choices: choicesByKey[c.key] }));
  }, [rows, extras.options, orderedColumns]);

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

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (
        q &&
        ![r.name, r.username, r.email, r.products, r.latestComment]
          .join(' ')
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (unreadOnly && !(r.notesSummary?.unreadCount > 0)) return false;
      return Object.entries(filters).every(
        ([key, values]) => !values.length || values.includes(filterValue(key, r))
      );
    });
  }, [rows, deferredSearch, filters, unreadOnly]);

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
    if (!grouped) return [{ key: 'all', label: null, rows: filtered }];
    return STATUS_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      rows: filtered.filter((r) => r.group === g.key),
    })).filter((s) => s.rows.length);
  }, [filtered, grouped]);

  // Big sheets: draw the first rows, then more as the bottom scrolls into view. Counts, totals,
  // search and filters always cover every creator; only drawing is deferred.
  const [renderLimit, setRenderLimit] = useState(RENDER_PAGE);
  const scrollBoxRef = useRef(null);
  const visibleRowCount = sections.reduce(
    (n, s) => n + (s.label && collapsed.includes(s.key) ? 0 : s.rows.length),
    0
  );
  const hasMoreRows = visibleRowCount > renderLimit;

  // A new search, filter or grouping starts from the top again.
  useEffect(() => {
    setRenderLimit(RENDER_PAGE);
  }, [filtered, grouped]);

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
    const lines = filtered.map((r, i) =>
      [i + 1, r.name, ...visibleColumns.map((c) => textValue(c.key, r))].map(csv).join(',')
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
      default:
        return null;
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
    [extras.options, isDisabled, isAdmin, canEditSheet, commentsEnabled, isPublic, publicLink]
  );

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
    visibleColumns.reduce((sum, c) => sum + c.width, 0) +
    (showActions ? ACTIONS_W : 0);
  let rowNumber = 0;
  // Rows drawn so far this render (see renderLimit)
  let drawnRows = 0;

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <SheetSearch onSearch={setSearch} />
        <Typography sx={{ fontSize: 13, color: MUTED, mr: 'auto' }}>
          {summary.total} creators · {summary.confirmed} confirmed · {summary.credits} credits
          {campaign?.campaignCredits != null ? ` of ${campaign.campaignCredits}` : ''}
        </Typography>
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
            onClick={() => setUnreadOnly((v) => !v)}
            startIcon={<Iconify icon="eva:message-circle-fill" width={16} />}
            sx={{
              ...toolbarButtonSx,
              ...(unreadOnly && {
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
          sx: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(140px, 1fr))', py: 0.5 },
        }}
      >
        {orderedColumns.map((c) => (
          <MenuItem
            key={c.key}
            dense
            onClick={() =>
              setHidden((prev) =>
                prev.includes(c.key) ? prev.filter((k) => k !== c.key) : [...prev, c.key]
              )
            }
            sx={{ minHeight: 30, py: 0.25, pl: 1, pr: 1.5 }}
          >
            <Checkbox
              size="small"
              checked={!hidden.includes(c.key)}
              icon={<SquareCheckIcon />}
              checkedIcon={<SquareCheckIcon checked />}
              sx={{ p: 0.25, mr: 0.75 }}
            />
            <ListItemText primary={c.label} primaryTypographyProps={{ fontSize: 13 }} />
          </MenuItem>
        ))}
        <MenuItem
          dense
          disabled={order.join() === DEFAULT_ORDER.join()}
          onClick={() => setOrder(DEFAULT_ORDER)}
          sx={{
            gridColumn: '1 / -1',
            borderTop: `1px solid ${BORDER}`,
            mt: 0.5,
            pt: 1,
            fontSize: 13,
            color: BLUE,
          }}
        >
          Reset column order
        </MenuItem>
      </Menu>

      <Box
        ref={scrollBoxRef}
        onScroll={hasMoreRows ? handleSheetScroll : undefined}
        sx={{
          border: `1px solid ${BORDER}`,
          borderRadius: 1,
          overflow: 'auto',
          maxHeight: 'calc(100vh - 240px)',
          bgcolor: '#FFFFFF',
        }}
      >
        <Box
          component="table"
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
              <col key={c.key} style={{ width: c.width }} />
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
                sx={{
                  ...headSx,
                  ...sticky(NO_W, 3),
                  textAlign: 'left',
                  borderRight: `2px solid ${BORDER}`,
                }}
              >
                Name
              </Box>
              {visibleColumns.map((c) => (
                <Box
                  component="th"
                  key={c.key}
                  title="Drag to move column"
                  {...headerDragProps(c.key)}
                  sx={{
                    ...headSx,
                    textAlign: c.align || 'left',
                    cursor: dragKey ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    opacity: dragKey === c.key ? 0.5 : 1,
                    '&:hover': { bgcolor: '#EDEDED' },
                    ...dropIndicator(c.key),
                  }}
                >
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.label}
                    </Box>
                    {filterGroupByKey[c.key] && (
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
                          color: filters[c.key]?.length ? BLUE : '#AEAEB2',
                          '&:hover': { color: BLUE },
                        }}
                      >
                        <Iconify icon="eva:funnel-fill" width={14} />
                      </IconButton>
                    )}
                  </Stack>
                </Box>
              ))}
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
              const isCollapsed = Boolean(section.label) && collapsed.includes(section.key);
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
                  {rows.length
                    ? 'No creators match your search.'
                    : 'No creators in this campaign yet.'}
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

      {notes.enabled && (
        <CreatorNotesDrawer
          campaignId={campaign?.id}
          creator={notesCreator}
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
    mutate: PropTypes.func,
    canReview: PropTypes.func.isRequired,
    onReview: PropTypes.func.isRequired,
    notesByCreator: PropTypes.instanceOf(Map).isRequired,
    onOpenComments: PropTypes.func.isRequired,
  }),
};
