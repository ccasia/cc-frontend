import * as Yup from 'yup';
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { enqueueSnackbar } from 'notistack';
import { yupResolver } from '@hookform/resolvers/yup';

import {
  Box,
  Stack,
  Alert,
  Dialog,
  Switch,
  Divider,
  Tooltip,
  TextField,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  InputAdornment,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFTextField } from 'src/components/hook-form';

import { useReviewLinkSettings } from './use-review-link';
import { useCreatorSubmissionsStore } from '../store/use-creator-submissions-store';
import DecisionConfirmDialog from '../submission-viewer/components/DecisionConfirmDialog';

const passphraseSchema = Yup.object({
  passphrase: Yup.string()
    .trim()
    .required('Enter a passphrase')
    .min(4, 'At least 4 characters')
    .max(128, 'At most 128 characters'),
});

function PassphraseEditor({ onSave, onCancel, saving }) {
  const methods = useForm({
    resolver: yupResolver(passphraseSchema),
    defaultValues: { passphrase: '' },
  });

  const onSubmit = methods.handleSubmit(({ passphrase }) => onSave(passphrase));

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Stack direction="row" gap={1} alignItems="flex-start">
        <RHFTextField
          name="passphrase"
          size="small"
          label="New passphrase"
          autoFocus
          autoComplete="off"
          helperText="Share it with the client separately from the link"
        />
        <CtaButton variant="white" onClick={onCancel} disabled={saving}>
          Cancel
        </CtaButton>
        <CtaButton type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </CtaButton>
      </Stack>
    </FormProvider>
  );
}

PassphraseEditor.propTypes = {
  onSave: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

const copyText = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text);
    enqueueSnackbar(`${label} copied`);
  } catch {
    enqueueSnackbar('Could not copy, select it and copy it instead', { variant: 'error' });
  }
};

/** The link's passphrase, hidden until asked for, for the admin to pass on to the client. */
function PassphraseField({ passphrase }) {
  const [shown, setShown] = useState(false);

  if (passphrase === null) {
    return (
      <Typography variant="caption" color="text.secondary">
        This passphrase can&apos;t be shown. Change it to set one you can see here.
      </Typography>
    );
  }

  return (
    <TextField
      value={passphrase}
      type={shown ? 'text' : 'password'}
      size="small"
      fullWidth
      InputProps={{
        readOnly: true,
        endAdornment: (
          <InputAdornment position="end">
            <Tooltip title={shown ? 'Hide passphrase' : 'Show passphrase'}>
              <IconButton onClick={() => setShown((value) => !value)}>
                <Iconify icon={shown ? 'solar:eye-closed-linear' : 'solar:eye-linear'} width={18} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Copy passphrase">
              <IconButton edge="end" onClick={() => copyText(passphrase, 'Passphrase')}>
                <Iconify icon="solar:copy-linear" width={18} />
              </IconButton>
            </Tooltip>
          </InputAdornment>
        ),
      }}
      onFocus={(event) => event.target.select()}
    />
  );
}

PassphraseField.propTypes = {
  passphrase: PropTypes.string,
};

/**
 * Who can do what on a submission's review link, and turning it off. Settings save as they're
 * changed. Anyone with an active link can view; acting asks for a name + email, confirmed with a
 * code sent to that email.
 */
export default function ReviewLinkSettingsDialog({ submissionId, open, onClose }) {
  const hasClient = useCreatorSubmissionsStore((s) => s.campaignHasClient);
  const { link, isPending, error, create, update, revoke } = useReviewLinkSettings(
    submissionId,
    open
  );
  const [editingPassphrase, setEditingPassphrase] = useState(false);
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);

  const active = Boolean(link?.url);
  const busy = update.isPending || revoke.isPending || create.isPending;

  const copyUrl = () => copyText(link.url, 'Review link');

  const savePassphrase = (passphrase) =>
    update.mutate({ passphrase }, { onSuccess: () => setEditingPassphrase(false) });

  const handleClose = () => {
    setEditingPassphrase(false);
    onClose();
  };

  let content;
  if (open && isPending) {
    content = (
      <Stack alignItems="center" sx={{ py: 4 }}>
        <CircularProgress size={28} />
      </Stack>
    );
  } else if (error) {
    content = <Alert severity="error">{error.message || 'Could not load the review link'}</Alert>;
  } else if (!active) {
    content = (
      <Stack gap={2} alignItems="flex-start">
        <Typography variant="body2" color="text.secondary">
          {link?.revokedAt
            ? 'This link was turned off. A new link gets a new address. The old one stays off.'
            : 'No review link yet. Create one to share this submission with the client, no login needed.'}
        </Typography>
        <CtaButton disabled={create.isPending} onClick={() => create.mutate()}>
          {create.isPending && 'Creating…'}
          {!create.isPending && (link?.revokedAt ? 'Create a new link' : 'Create link')}
        </CtaButton>
      </Stack>
    );
  } else {
    content = (
      <Stack gap={2.5}>
        <TextField
          value={link.url}
          size="small"
          fullWidth
          InputProps={{
            readOnly: true,
            endAdornment: (
              <InputAdornment position="end">
                <Tooltip title="Copy link">
                  <IconButton edge="end" onClick={copyUrl}>
                    <Iconify icon="solar:copy-linear" width={18} />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            ),
          }}
          onFocus={(event) => event.target.select()}
        />

        <Typography variant="caption" color="text.secondary">
          Anyone with the link can view. Commenting{hasClient ? ' or approving' : ''} asks for a
          name and email, confirmed with a code sent to that email.
        </Typography>

        <Stack gap={0.5}>
          <FormControlLabel
            control={
              <Switch
                checked={link.allowComments}
                disabled={busy}
                onChange={(event) => update.mutate({ allowComments: event.target.checked })}
              />
            }
            label="Allow comments"
          />
          {hasClient ? (
            <FormControlLabel
              control={
                <Switch
                  checked={link.allowApprovals}
                  disabled={busy}
                  onChange={(event) => update.mutate({ allowApprovals: event.target.checked })}
                />
              }
              label="Allow approve / request changes"
            />
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ pl: 1 }}>
              This campaign has no client, so people with the link can comment while it&apos;s
              pending review. Their comments go straight to the team, and they can&apos;t approve.
            </Typography>
          )}
        </Stack>

        <Divider />

        <Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
            <Box>
              <Typography variant="subtitle2">Passphrase</Typography>
              <Typography variant="caption" color="text.secondary">
                {link.hasPassphrase
                  ? 'On: visitors need it to open the link'
                  : 'Off: the link alone opens the review'}
              </Typography>
            </Box>
            {!editingPassphrase && (
              <Stack direction="row" gap={1}>
                {link.hasPassphrase && (
                  <CtaButton
                    size="small"
                    variant="white"
                    disabled={busy}
                    onClick={() => update.mutate({ passphrase: null })}
                  >
                    Remove
                  </CtaButton>
                )}
                <CtaButton
                  size="small"
                  variant="white"
                  disabled={busy}
                  onClick={() => setEditingPassphrase(true)}
                >
                  {link.hasPassphrase ? 'Change' : 'Add'}
                </CtaButton>
              </Stack>
            )}
          </Stack>
          {link.hasPassphrase && !editingPassphrase && (
            <Box sx={{ mt: 1.5 }}>
              <PassphraseField passphrase={link.passphrase ?? null} />
            </Box>
          )}
          {editingPassphrase && (
            <Box sx={{ mt: 1.5 }}>
              <PassphraseEditor
                saving={update.isPending}
                onSave={savePassphrase}
                onCancel={() => setEditingPassphrase(false)}
              />
            </Box>
          )}
        </Box>
      </Stack>
    );
  }

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>Review link</DialogTitle>
        <DialogContent>{content}</DialogContent>
        <DialogActions sx={{ justifyContent: active ? 'space-between' : 'flex-end' }}>
          {active && (
            <CtaButton
              variant="white"
              color="#D4321C"
              disabled={busy}
              onClick={() => setConfirmingRevoke(true)}
            >
              Turn off link
            </CtaButton>
          )}
          <CtaButton onClick={handleClose}>Done</CtaButton>
        </DialogActions>
      </Dialog>

      <DecisionConfirmDialog
        open={confirmingRevoke}
        title="Turn off this review link?"
        description="Anyone who has it will lose access straight away. Copying a link again makes a new one with a new address."
        confirmLabel="Turn off"
        loading={revoke.isPending}
        onConfirm={() => revoke.mutate(undefined, { onSettled: () => setConfirmingRevoke(false) })}
        onClose={() => setConfirmingRevoke(false)}
      />
    </>
  );
}

ReviewLinkSettingsDialog.propTypes = {
  submissionId: PropTypes.string.isRequired,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};
