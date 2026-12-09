import { useState } from 'react';
import PropTypes from 'prop-types';
import { closeSnackbar } from 'notistack';

import { Box, Stack, Tooltip, IconButton, CircularProgress } from '@mui/material';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';

import { useCopyReviewLink } from './use-review-link';
import ReviewLinkSettingsDialog from './ReviewLinkSettingsDialog';

// Square lip buttons, sized like CtaButton's small (28) and medium (40)
const SQUARE = { small: 28, medium: 40 };

/**
 * "Copy review link" (one click: creates the link the first time) + "Link settings".
 * Sits wherever CS picks a submission: the viewer's panel header and the submission card.
 */
export default function ReviewLinkButtons({ submissionId, size = 'small' }) {
  const { copy, copying } = useCopyReviewLink(submissionId);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const iconWidth = size === 'small' ? 16 : 18;
  const squareSx = { width: SQUARE[size], minWidth: SQUARE[size], px: 0 };

  return (
    <>
      <Stack direction="row" gap={0.75} sx={{ flexShrink: 0 }}>
        <Tooltip title="Copy review link for the client">
          <span>
            <CtaButton
              variant="white"
              size={size}
              color="#6E6E76"
              aria-label="Copy review link"
              onClick={copy}
              disabled={copying}
              sx={squareSx}
            >
              {copying ? (
                <CircularProgress size={iconWidth - 2} color="inherit" />
              ) : (
                <Iconify icon="solar:link-linear" width={iconWidth} />
              )}
            </CtaButton>
          </span>
        </Tooltip>
        <Tooltip title="Review link settings">
          <CtaButton
            variant="white"
            size={size}
            color="#6E6E76"
            aria-label="Review link settings"
            onClick={() => setSettingsOpen(true)}
            sx={squareSx}
          >
            <Iconify icon="solar:settings-linear" width={iconWidth} />
          </CtaButton>
        </Tooltip>
      </Stack>

      <ReviewLinkSettingsDialog
        submissionId={submissionId}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

ReviewLinkButtons.propTypes = {
  submissionId: PropTypes.string.isRequired,
  size: PropTypes.oneOf(['small', 'medium']),
};

/** Snackbar action after "Send to client": copy the link to pass on, plus the usual close. */
export function CopyReviewLinkAction({ submissionId, snackbarId }) {
  const { copy, copying } = useCopyReviewLink(submissionId);

  const handleCopy = async () => {
    if (await copy()) closeSnackbar(snackbarId);
  };

  return (
    <Stack direction="row" alignItems="center" gap={0.5}>
      <CtaButton size="small" variant="white" onClick={handleCopy} disabled={copying}>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Iconify icon="solar:link-linear" width={14} />
          {copying ? 'Copying…' : 'Copy review link'}
        </Box>
      </CtaButton>
      <IconButton size="small" onClick={() => closeSnackbar(snackbarId)} sx={{ p: 0.5 }}>
        <Iconify width={16} icon="mingcute:close-line" />
      </IconButton>
    </Stack>
  );
}

CopyReviewLinkAction.propTypes = {
  submissionId: PropTypes.string.isRequired,
  snackbarId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};
