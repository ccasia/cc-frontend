import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useParams } from 'react-router-dom';
import { MuiOtpInput } from 'mui-one-time-password-input';
import { useMemo, useState, useEffect, useCallback } from 'react';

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

// Seconds until a resend is allowed, ticking down
function useSecondsUntil(timestamp) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(0, Math.ceil((timestamp - now) / 1000));

  useEffect(() => {
    if (!seconds) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  return seconds;
}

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
 * The visitor proves who they are before acting: name + email, then the 6-digit code emailed to
 * them. The server remembers the verified email in a signed cookie (7 days, shared with
 * submission review links), so they aren't asked again on reload. Shown as the platform's
 * standard modal over a blurred preview of the sheet, so they see what's waiting.
 */
function ApproverDialog({ token, campaignName, initial, onVerified, onCancel }) {
  const [step, setStep] = useState('details');
  const [name, setName] = useState(initial?.name || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [resendAt, setResendAt] = useState(0);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const secondsToResend = useSecondsUntil(resendAt);

  const nameError = touched && !name.trim();
  const emailError = touched && !EMAIL_PATTERN.test(email.trim());
  const details = { name: name.trim(), email: email.trim().toLowerCase() };

  const sendCode = async () => {
    setSending(true);
    setError(null);
    setInfo(null);
    try {
      const { data } = await axiosInstance.post(`${endpoint(token)}/identify`, details);
      setResendAt(Date.now() + (data.resendAfter || 60) * 1000);
      return true;
    } catch (err) {
      // Held back by the resend limits: a code already went out, so carry on with that one
      if (err?.retryAfter) {
        setResendAt(Date.now() + err.retryAfter * 1000);
        setInfo(
          err.retryAfter <= 60 ? "We've already sent you a code. Check your inbox." : err.message
        );
        return true;
      }
      setError(err?.message || "Couldn't send your code, try again");
      return false;
    } finally {
      setSending(false);
    }
  };

  const submitDetails = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!details.name || !EMAIL_PATTERN.test(details.email)) return;
    if (await sendCode()) {
      setCode('');
      setStep('code');
    }
  };

  const verify = async (value = code) => {
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code');
      return;
    }
    setVerifying(true);
    setError(null);
    setInfo(null);
    try {
      const { data } = await axiosInstance.post(`${endpoint(token)}/verify`, {
        email: details.email,
        code: value,
      });
      await onVerified(data.approver);
    } catch (err) {
      setCode('');
      setError(err?.message || "That code didn't work, try again");
      if (err?.codeExpired) setResendAt(0);
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setCode('');
    if (await sendCode()) setInfo('New code sent. Check your inbox.');
  };

  const submitCode = (e) => {
    e.preventDefault();
    verify();
  };

  if (step === 'code') {
    let resendLink = (
      <Link component="button" type="button" onClick={resend} sx={{ fontSize: 13 }}>
        Resend
      </Link>
    );
    if (sending) resendLink = 'Sending…';
    else if (secondsToResend > 0) resendLink = `Resend in ${secondsToResend}s`;

    return (
      <Dialog
        open
        onClose={onCancel || undefined}
        disableEscapeKeyDown={!onCancel}
        fullWidth
        maxWidth="sm"
        PaperProps={modalPaperProps}
        slotProps={{ backdrop: { sx: { bgcolor: 'rgba(22, 28, 36, 0.32)' } } }}
      >
        <PlatformModalTitle onClose={onCancel}>Check your email</PlatformModalTitle>
        <Box component="form" onSubmit={submitCode} noValidate>
          <DialogContent sx={{ pt: 2 }}>
            <Typography sx={{ fontSize: 14, color: '#3C3C44', mb: 2 }}>
              Enter the 6-digit code we sent to{' '}
              <Box component="span" sx={{ fontWeight: 600, wordBreak: 'break-all' }}>
                {details.email}
              </Box>
              .{' '}
              <Link
                component="button"
                type="button"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep('details');
                }}
                sx={{ fontSize: 14, verticalAlign: 'baseline' }}
              >
                Change
              </Link>
            </Typography>

            <MuiOtpInput
              value={code}
              onChange={(value) => {
                setCode(value);
                if (error) setError(null);
              }}
              onComplete={(value) => verify(value)}
              length={6}
              gap={1}
              autoFocus
              validateChar={(char) => /^\d$/.test(char)}
              TextFieldsProps={{
                error: Boolean(error),
                disabled: verifying,
                placeholder: '–',
                inputProps: { inputMode: 'numeric', autoComplete: 'one-time-code' },
                sx: whiteFieldSx,
              }}
            />

            <Box sx={{ minHeight: 20, mt: 1 }}>
              {error && <Typography sx={{ fontSize: 13, color: 'error.main' }}>{error}</Typography>}
              {!error && info && (
                <Typography sx={{ fontSize: 13, color: '#067647' }}>{info}</Typography>
              )}
            </Box>

            <Typography sx={{ fontSize: 13, color: MUTED, mt: 1 }}>
              Didn&apos;t get it? Check your spam folder or {resendLink}
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2, pt: 1 }}>
            {onCancel && (
              <Button onClick={onCancel} sx={secondaryButtonSx}>
                Cancel
              </Button>
            )}
            <Button type="submit" variant="contained" disabled={verifying} sx={primaryButtonSx}>
              {verifying ? 'Verifying…' : 'Verify'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    );
  }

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
      <Box component="form" onSubmit={submitDetails} noValidate>
        <DialogContent sx={{ pt: 2 }}>
          <Typography sx={{ fontSize: 13, color: MUTED, mb: 0.25 }}>Campaign</Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 600, mb: 2.5 }}>{campaignName}</Typography>
          {error && (
            <Typography sx={{ fontSize: 13, color: 'error.main', mb: 1.5 }}>{error}</Typography>
          )}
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
          <Typography sx={{ fontSize: 13, color: MUTED }}>
            We&apos;ll email you a code to confirm it&apos;s you. Your name is shown to the team
            next to your decisions and comments.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, pt: 1 }}>
          {onCancel && (
            <Button onClick={onCancel} sx={secondaryButtonSx}>
              Cancel
            </Button>
          )}
          <Button type="submit" variant="contained" disabled={sending} sx={primaryButtonSx}>
            {sending ? 'Sending code…' : 'Continue'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

ApproverDialog.propTypes = {
  token: PropTypes.string.isRequired,
  campaignName: PropTypes.string,
  initial: PropTypes.object,
  onVerified: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
};

/**
 * A creator's comment thread in the same right-hand drawer the team uses, fed from the link.
 * The visitor's own comments ("Name (via link)") sit on the right.
 */
function PublicCommentsDrawer({ token, row, approver, onClose, onPosted, onIdentityRequired }) {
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
        // Who posts comes from the verified-email cookie, not the body
        await axiosInstance.post(url, { text });
        await mutate();
        onPosted?.();
      } catch (err) {
        if (err?.identityRequired) onIdentityRequired?.();
        throw err;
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
  onIdentityRequired: PropTypes.func,
};

// ----------------------------------------------------------------------

/**
 * Public page for an admin's approval link: no platform sidebar or header, just the Master List
 * Sheet for the creators in the link. The visitor enters their name + email and the code emailed
 * to them before they can act.
 */
export default function SheetApprovalView() {
  const { token } = useParams();
  const { enqueueSnackbar } = useSnackbar();
  const [editingApprover, setEditingApprover] = useState(false);
  const [reviewRow, setReviewRow] = useState(null);
  const [commentsRow, setCommentsRow] = useState(null);

  const { data, error, isLoading, mutate } = useSWR(
    token ? endpoint(token) : null,
    (url) => axiosInstance.get(url).then((res) => res.data),
    { revalidateOnFocus: true, shouldRetryOnError: false }
  );

  // Verified by code: the server sends it back while the browser's cookie is valid
  const approver = data?.approver || null;

  const handleVerified = async () => {
    await mutate();
    setEditingApprover(false);
  };

  const handleDecide = useCallback(
    async (row, action, comment) => {
      try {
        // Who decides comes from the verified-email cookie, not the body
        await axiosInstance.patch(`${endpoint(token)}/creators/${row.id}`, { action, comment });
        const verb = { approve: 'Approved', reject: 'Rejected', maybe: 'Marked as maybe' }[action];
        enqueueSnackbar(`${verb}: ${row.name}`, { variant: 'success' });
        await mutate();
      } catch (err) {
        // Verification lapsed (e.g. cookie expired): ask for a new code
        if (err?.identityRequired) {
          enqueueSnackbar('Please confirm your email to continue', { variant: 'info' });
          await mutate();
          throw err;
        }
        enqueueSnackbar(err?.message || 'Could not save your decision', { variant: 'error' });
        await mutate();
        throw err;
      }
    },
    [token, enqueueSnackbar, mutate]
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
          token={token}
          campaignName={data.campaign.name}
          initial={approver}
          onVerified={handleVerified}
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
          onIdentityRequired={() => mutate()}
        />
      </Box>
    </>
  );
}
