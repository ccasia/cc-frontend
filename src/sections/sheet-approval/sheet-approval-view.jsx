import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useParams } from 'react-router-dom';
import { useMemo, useState, useCallback } from 'react';

import {
  Box,
  Link,
  Stack,
  Button,
  Dialog,
  TextField,
  Typography,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import axiosInstance from 'src/utils/axios';
import { fDate } from 'src/utils/format-time';

import PitchModal from 'src/sections/campaign/discover/admin/pitch-modal';
import CreatorNotesDrawer from 'src/sections/campaign/discover/client/v3-pitches/creator-notes/creator-notes-drawer';
import MasterlistSheetView, {
  toClientPitch,
} from 'src/sections/campaign/discover/admin/masterlist-sheet/masterlist-sheet-view';
import {
  whiteFieldSx,
  modalPaperProps,
  primaryButtonSx,
  secondaryButtonSx,
  PlatformModalTitle,
} from 'src/sections/campaign/discover/admin/masterlist-sheet/platform-modal';

const serifTitleSx = {
  fontFamily: 'Instrument Serif',
  fontSize: 40,
  fontWeight: 400,
  lineHeight: 1.2,
};

// ----------------------------------------------------------------------

const MUTED = '#8E8E93';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Creators still waiting on a decision. PENDING_REVIEW is how "Sent to client" shows to
// clients (they can also decide those in the platform). Maybe is final, as in the platform.
const REVIEWABLE = ['PENDING_REVIEW', 'AWAITING_APPROVAL'];

const endpoint = (token) => `/api/public/sheet-approval/${token}`;
const storageKey = (token) => `sheet-approval:${token}`;

const loadApprover = (token) => {
  try {
    return JSON.parse(window.sessionStorage.getItem(storageKey(token)) || 'null');
  } catch {
    return null;
  }
};

const saveApprover = (token, approver) => {
  try {
    window.sessionStorage.setItem(storageKey(token), JSON.stringify(approver));
  } catch {
    // Storage blocked: they'll be asked again on reload.
  }
};

// ----------------------------------------------------------------------

function CenteredCard({ children }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: '#FFFFFF',
        px: 2,
      }}
    >
      {/* Same look as the platform's modals: grey card, serif title */}
      <Box
        sx={{
          width: '100%',
          maxWidth: 480,
          bgcolor: '#F4F4F4',
          borderRadius: 2,
          p: { xs: 3, sm: 4 },
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

CenteredCard.propTypes = { children: PropTypes.node };

/**
 * The visitor says who they are before acting (saved for this browser tab only). Shown as the
 * platform's standard modal over a blurred preview of the sheet, so they see what's waiting.
 */
function ApproverDialog({ campaignName, initial, onSubmit, onCancel }) {
  const [name, setName] = useState(initial?.name || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [touched, setTouched] = useState(false);

  const nameError = touched && !name.trim();
  const emailError = touched && !EMAIL_PATTERN.test(email.trim());

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !EMAIL_PATTERN.test(email.trim())) return;
    onSubmit({ name: name.trim(), email: email.trim().toLowerCase() });
  };

  return (
    <Dialog
      open
      // Can't be dismissed until they've said who they are (unless they're just changing it)
      onClose={onCancel || undefined}
      disableEscapeKeyDown={!onCancel}
      fullWidth
      maxWidth="sm"
      PaperProps={modalPaperProps}
      // Lighter backdrop so the sheet preview behind still reads as a teaser
      slotProps={{ backdrop: { sx: { bgcolor: 'rgba(22, 28, 36, 0.32)' } } }}
    >
      <PlatformModalTitle onClose={onCancel}>Creator Approval</PlatformModalTitle>
      <Box component="form" onSubmit={submit} noValidate>
        <DialogContent sx={{ pt: 2 }}>
          <Typography sx={{ fontSize: 13, color: MUTED, mb: 0.25 }}>Campaign</Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 600, mb: 2.5 }}>{campaignName}</Typography>
          <Stack spacing={1}>
            <TextField
              label="Approver name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={nameError}
              helperText={nameError ? 'Enter your name' : ' '}
              inputProps={{ maxLength: 120 }}
              autoFocus
              fullWidth
              sx={whiteFieldSx}
            />
            <TextField
              label="Approver email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              helperText={emailError ? 'Enter a valid email' : ' '}
              fullWidth
              sx={whiteFieldSx}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, pt: 1 }}>
          {onCancel && (
            <Button onClick={onCancel} sx={secondaryButtonSx}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="contained" sx={primaryButtonSx}>
            Continue
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

ApproverDialog.propTypes = {
  campaignName: PropTypes.string,
  initial: PropTypes.object,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
};

/**
 * A creator's comment thread in the same right-hand drawer the team uses, fed from the link.
 * The visitor's own comments ("Name (via link)") sit on the right.
 */
function PublicCommentsDrawer({ token, row, approver, onClose, onPosted }) {
  const url = row ? `${endpoint(token)}/comments/${row.creatorId}` : null;
  const { data, error, isLoading, mutate } = useSWR(url, (u) =>
    axiosInstance.get(u).then((res) => res.data)
  );
  const [posting, setPosting] = useState(false);
  const myName = `${approver?.name} (via link)`;

  const external = {
    thread: data,
    isLoading,
    error,
    refetch: mutate,
    posting,
    isMine: (note) =>
      String(note.author?.id || '').startsWith('guest:') && note.author?.name === myName,
    footnote: `Posted as ${myName}. Shared with your team. Cult Creative can read it too.`,
    post: async (text) => {
      setPosting(true);
      try {
        await axiosInstance.post(url, {
          text,
          approverName: approver?.name,
          approverEmail: approver?.email,
        });
        await mutate();
        onPosted?.();
      } finally {
        setPosting(false);
      }
    },
  };

  // The drawer shows the creator's avatar, name and handle from this shape.
  const creator = row && { ...row.pitch?.user, id: row.creatorId, name: row.name };

  return (
    <CreatorNotesDrawer campaignId={null} creator={creator} onClose={onClose} external={external} />
  );
}

PublicCommentsDrawer.propTypes = {
  token: PropTypes.string.isRequired,
  row: PropTypes.object,
  approver: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onPosted: PropTypes.func,
};

// ----------------------------------------------------------------------

/**
 * Public page for an admin's approval link: no platform sidebar or header, just the Master List
 * Sheet for the creators in the link. The visitor enters their approver name + email first.
 */
export default function SheetApprovalView() {
  const { token } = useParams();
  const { enqueueSnackbar } = useSnackbar();
  const [approver, setApprover] = useState(() => loadApprover(token));
  const [editingApprover, setEditingApprover] = useState(false);
  const [reviewRow, setReviewRow] = useState(null);
  const [commentsRow, setCommentsRow] = useState(null);

  const { data, error, isLoading, mutate } = useSWR(
    token ? endpoint(token) : null,
    (url) => axiosInstance.get(url).then((res) => res.data),
    { revalidateOnFocus: true, shouldRetryOnError: false }
  );

  const handleApprover = (next) => {
    saveApprover(token, next);
    setApprover(next);
    setEditingApprover(false);
  };

  const handleDecide = useCallback(
    async (row, action, comment) => {
      try {
        await axiosInstance.patch(`${endpoint(token)}/creators/${row.id}`, {
          action,
          comment,
          approverName: approver?.name,
          approverEmail: approver?.email,
        });
        const verb = { approve: 'Approved', reject: 'Rejected', maybe: 'Marked as maybe' }[action];
        enqueueSnackbar(`${verb}: ${row.name}`, { variant: 'success' });
        await mutate();
      } catch (err) {
        enqueueSnackbar(err?.message || 'Could not save your decision', { variant: 'error' });
        await mutate();
        throw err;
      }
    },
    [token, approver, enqueueSnackbar, mutate]
  );

  const publicLink = useMemo(() => {
    if (!data) return null;
    // Same as a logged-in client: any creator still waiting on the client can be decided here.
    const canReview = (row) => REVIEWABLE.includes(row.status);
    return {
      pitches: data.pitches,
      tiers: data.tiers,
      sheet: data.sheet,
      // Custom columns the client may see, and the built-in columns admins hid from the client.
      fields: data.fields,
      mutate,
      canReview,
      onReview: (row) => canReview(row) && setReviewRow(row),
      notesByCreator: new Map((data.notes || []).map((s) => [s.creatorId, s])),
      onOpenComments: (row) => setCommentsRow(row),
    };
  }, [data, mutate]);

  if (isLoading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress size={24} />
      </Box>
    );
  }

  if (error || !data) {
    return (
      <CenteredCard>
        <Typography sx={{ ...serifTitleSx, fontSize: 32, mb: 1 }}>
          This link isn&apos;t available
        </Typography>
        <Typography sx={{ fontSize: 14, color: '#636366' }}>
          {error?.message || 'It may have expired or been turned off.'} Ask the Cult Creative team
          for a new link.
        </Typography>
      </CenteredCard>
    );
  }

  // displayStatus is the client's view ("Sent to client" shows as PENDING_REVIEW).
  const waiting = data.pitches.filter((p) =>
    REVIEWABLE.includes(p.displayStatus || p.status)
  ).length;

  // Before they've said who they are, the sheet is a blurred, non-interactive teaser.
  const locked = !approver;

  return (
    <>
      {(locked || editingApprover) && (
        <ApproverDialog
          campaignName={data.campaign.name}
          initial={approver}
          onSubmit={handleApprover}
          onCancel={locked ? undefined : () => setEditingApprover(false)}
        />
      )}
      <Box
        aria-hidden={locked || undefined}
        sx={{
          minHeight: '100vh',
          bgcolor: '#FFFFFF',
          px: { xs: 2, md: 4 },
          py: 3,
          ...(locked && {
            filter: 'blur(5px)',
            pointerEvents: 'none',
            userSelect: 'none',
            // The sheet scrolls inside its own box; keep the teaser to one screen
            maxHeight: '100vh',
            overflow: 'hidden',
          }),
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ sm: 'flex-end' }}
          justifyContent="space-between"
          spacing={1}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography sx={serifTitleSx}>{data.campaign.name}</Typography>
            <Typography sx={{ fontSize: 13, color: MUTED }}>
              {waiting
                ? `${waiting} creator${waiting === 1 ? '' : 's'} waiting for your decision. Click a status to review.`
                : 'All creators in this link have a decision.'}{' '}
              Link open until {fDate(data.expiresAt)}.
            </Typography>
          </Box>
          {approver && (
            <Typography sx={{ fontSize: 13, color: MUTED }}>
              Reviewing as {approver.name} ({approver.email}) ·{' '}
              <Link
                component="button"
                onClick={() => setEditingApprover(true)}
                sx={{ fontSize: 13 }}
              >
                Change
              </Link>
            </Typography>
          )}
        </Stack>

        <MasterlistSheetView campaign={data.campaign} publicLink={publicLink} />

        {/* Same creator popup a logged-in client gets: profile, pitch, Reject / Approve / Maybe */}
        {reviewRow && (
          <PitchModal
            open
            pitch={toClientPitch(reviewRow.pitch, data.campaign)}
            campaign={data.campaign}
            onClose={() => setReviewRow(null)}
            onUpdate={() => mutate()}
            onExternalDecision={(action, comment) => handleDecide(reviewRow, action, comment)}
            showClientApprovalNote
          />
        )}

        {/* Same right-hand notes drawer the team uses; stays mounted so it can slide in and out */}
        <PublicCommentsDrawer
          token={token}
          row={commentsRow}
          approver={approver}
          onClose={() => setCommentsRow(null)}
          onPosted={mutate}
        />
      </Box>
    </>
  );
}
