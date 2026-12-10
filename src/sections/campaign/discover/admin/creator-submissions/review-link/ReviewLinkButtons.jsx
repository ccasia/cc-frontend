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

const iconWidthFor = (size) => (size === 'small' ? 16 : 18);
const squareSx = (size) => ({ width: SQUARE[size], minWidth: SQUARE[size], px: 0 });

/** "Copy review link": one click, creating the link the first time. Links are per submission. */
export function CopyReviewLinkButton({ submissionId, size = 'small' }) {
  const { copy, copying } = useCopyReviewLink(submissionId);
  const iconWidth = iconWidthFor(size);

  return (
    <Tooltip title="Copy review link for the client">
      <span>
        <CtaButton
          variant="white"
          size={size}
          color="#6E6E76"
          aria-label="Copy review link"
          onClick={copy}
          disabled={copying}
          sx={squareSx(size)}
        >
          {copying ? (
            <CircularProgress size={iconWidth - 2} color="inherit" />
          ) : (
            <Iconify icon="solar:link-linear" width={iconWidth} />
          )}
        </CtaButton>
      </span>
    </Tooltip>
  );
}

CopyReviewLinkButton.propTypes = {
  submissionId: PropTypes.string.isRequired,
  size: PropTypes.oneOf(['small', 'medium']),
};

/** Opens the review link settings of the submission's creator (shared by all their links). */
export function ReviewLinkSettingsButton({ submissionId, creatorName, size = 'small' }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Tooltip title="Review link settings for this creator">
        <CtaButton
          variant="white"
          size={size}
          color="#6E6E76"
          aria-label="Review link settings"
          onClick={() => setOpen(true)}
          sx={squareSx(size)}
        >
          <Iconify icon="solar:settings-linear" width={iconWidthFor(size)} />
        </CtaButton>
      </Tooltip>

      <ReviewLinkSettingsDialog
        submissionId={submissionId}
        creatorName={creatorName}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

ReviewLinkSettingsButton.propTypes = {
  submissionId: PropTypes.string.isRequired,
  creatorName: PropTypes.string,
  size: PropTypes.oneOf(['small', 'medium']),
};

/** Both together, for the viewer's panel header (one submission on screen). */
export default function ReviewLinkButtons({ submissionId, creatorName, size = 'small' }) {
  return (
    <Stack direction="row" gap={0.75} sx={{ flexShrink: 0 }}>
      <CopyReviewLinkButton submissionId={submissionId} size={size} />
      <ReviewLinkSettingsButton submissionId={submissionId} creatorName={creatorName} size={size} />
    </Stack>
  );
}

ReviewLinkButtons.propTypes = {
  submissionId: PropTypes.string.isRequired,
  creatorName: PropTypes.string,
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
