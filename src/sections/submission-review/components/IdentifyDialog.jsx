import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';

import { Box, Grow, Link, Paper, Stack, Popper, Divider, IconButton, Typography } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import axiosInstance, { endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFCode, RHFTextField } from 'src/components/hook-form';

import { useCreatorSubmissionsStore } from 'src/sections/campaign/discover/admin/creator-submissions/store/use-creator-submissions-store';

import { submissionReviewKey } from '../hooks/use-submission-review';
import { settleIdentity, useReviewIdentityStore } from '../review-identity-store';

const detailsSchema = Yup.object({
  name: Yup.string().trim().required('Please enter your name').max(100),
  email: Yup.string()
    .trim()
    .required('Please enter your email')
    .email('Please enter a valid email')
    .max(254),
});

const codeSchema = Yup.object({
  code: Yup.string()
    .required('Enter the 6-digit code')
    .matches(/^\d{6}$/, 'Enter the 6-digit code'),
});

const EDGE = 12;
const CARD_WIDTH = 360;
const TITLE_ID = 'review-identify-title';
const ACCENT = '#1340FF';

// Lifted well off the page: it floats over the comments with no backdrop behind it
const CARD_SHADOW =
  '0 24px 56px -8px rgba(17, 17, 19, 0.36), 0 8px 20px -4px rgba(17, 17, 19, 0.18), 0 0 0 1px rgba(17, 17, 19, 0.04)';

// Above the button pressed when there's room, else below; kept inside the window
const POPPER_MODIFIERS = [
  { name: 'offset', options: { offset: [0, 10] } },
  { name: 'flip', options: { fallbackPlacements: ['bottom-end', 'top-start', 'bottom-start'] } },
  { name: 'preventOverflow', options: { padding: EDGE } },
];

const transformOrigin = (placement = 'top-end') =>
  `${placement.startsWith('top') ? 'bottom' : 'top'} ${placement.endsWith('start') ? 'left' : 'right'}`;

const noteSx = { fontSize: 12, color: '#8A8A92' };
const errorSx = { fontSize: 12.5, color: 'error.main' };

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

// Step 1: name + email, then a code is emailed
function DetailsStep({ token, details, signInHref, onCodeSent }) {
  const methods = useForm({ resolver: yupResolver(detailsSchema), defaultValues: details });
  const {
    setError,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = methods;

  const onSubmit = handleSubmit(async ({ name, email }) => {
    try {
      const { data } = await axiosInstance.post(endpoints.submissionReview.identify(token), {
        name,
        email,
      });
      onCodeSent({ name, email }, data.resendAfter);
    } catch (error) {
      // Held back by the resend limits: a code already went out, so carry on with that one
      if (error?.retryAfter) {
        const notice =
          error.retryAfter <= 60 ? "We've already sent you a code. Check your inbox." : error.message;
        onCodeSent({ name, email }, error.retryAfter, notice);
        return;
      }
      setError('root', { message: error?.message || "Couldn't send your code, try again" });
    }
  });

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Stack gap={1.5} sx={{ px: 2.25, pt: 2, pb: 2 }}>
        {errors.root?.message && <Typography sx={errorSx}>{errors.root.message}</Typography>}

        <RHFTextField
          name="name"
          size="small"
          placeholder="Your name"
          autoFocus
          autoComplete="name"
          inputProps={{ 'aria-label': 'Your name' }}
        />
        <RHFTextField
          name="email"
          size="small"
          type="email"
          placeholder="Your email"
          autoComplete="email"
          inputProps={{ 'aria-label': 'Your email' }}
        />

        <CtaButton type="submit" variant="blue" fullWidth disabled={isSubmitting}>
          {isSubmitting ? (
            'Sending code…'
          ) : (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
              Continue
              <Iconify icon="eva:arrow-forward-fill" width={16} />
            </Box>
          )}
        </CtaButton>

        {signInHref && (
          <Typography sx={{ fontSize: 12.5, color: '#6E6E76' }}>
            Have a Cult Creative account?{' '}
            <Link component={RouterLink} href={signInHref} sx={{ color: ACCENT }}>
              Sign in
            </Link>
          </Typography>
        )}
      </Stack>

      <Divider sx={{ borderColor: '#EDEDF0' }} />

      <Box sx={{ px: 2.25, py: 1.5 }}>
        <Typography sx={noteSx}>
          We&apos;ll email you a code to confirm it&apos;s you. Your name is shown to the team
          next to your comments and decisions.
        </Typography>
      </Box>
    </FormProvider>
  );
}

DetailsStep.propTypes = {
  token: PropTypes.string.isRequired,
  details: PropTypes.shape({ name: PropTypes.string, email: PropTypes.string }).isRequired,
  signInHref: PropTypes.string,
  onCodeSent: PropTypes.func.isRequired,
};

// Step 2: the 6-digit code from their email. Completing it submits.
function CodeStep({ token, details, resendAt, notice, onResent, onChangeEmail }) {
  const queryClient = useQueryClient();
  const [resending, setResending] = useState(false);
  const [info, setInfo] = useState(notice);
  const secondsToResend = useSecondsUntil(resendAt);

  const methods = useForm({ resolver: yupResolver(codeSchema), defaultValues: { code: '' } });
  const {
    setValue,
    setError,
    clearErrors,
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit = handleSubmit(async ({ code }) => {
    setInfo(null);
    try {
      await axiosInstance.post(endpoints.submissionReview.verify(token), {
        email: details.email,
        code,
      });
      // Refetch first: who they act as (guest reviewer, or their client account) comes from
      // the review, and the action that asked reads it as soon as this settles
      await queryClient.invalidateQueries({ queryKey: submissionReviewKey(token) });
      settleIdentity(true);
    } catch (error) {
      setValue('code', '');
      setError('code', { message: error?.message || "That code didn't work, try again" });
    }
  });

  const resend = async () => {
    setResending(true);
    setInfo(null);
    clearErrors();
    setValue('code', '');
    try {
      const { data } = await axiosInstance.post(endpoints.submissionReview.identify(token), details);
      onResent(data.resendAfter);
      setInfo('New code sent. Check your inbox.');
    } catch (error) {
      if (error?.retryAfter) onResent(error.retryAfter);
      setError('code', { message: error?.message || "Couldn't send a new code, try again" });
    } finally {
      setResending(false);
    }
  };

  let resendLink = (
    <Link component="button" type="button" onClick={resend} sx={{ color: ACCENT }}>
      Resend
    </Link>
  );
  if (resending) resendLink = 'Sending…';
  else if (secondsToResend > 0) resendLink = `Resend in ${secondsToResend}s`;

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Stack gap={1.75} sx={{ px: 2.25, pt: 2, pb: 2 }}>
        <Typography sx={{ fontSize: 13, color: '#3C3C44' }}>
          Enter the 6-digit code we sent to{' '}
          <Box component="span" sx={{ fontWeight: 600, wordBreak: 'break-all' }}>
            {details.email}
          </Box>
          .{' '}
          <Link
            component="button"
            type="button"
            onClick={onChangeEmail}
            sx={{ color: ACCENT, verticalAlign: 'baseline' }}
          >
            Change
          </Link>
        </Typography>

        {info && <Typography sx={{ fontSize: 12.5, color: '#067647' }}>{info}</Typography>}

        <RHFCode
          name="code"
          gap={1}
          validateChar={(char) => /^\d$/.test(char)}
          onComplete={() => onSubmit()}
          TextFieldsProps={{
            size: 'small',
            disabled: isSubmitting,
            placeholder: '–',
            inputProps: { inputMode: 'numeric', autoComplete: 'one-time-code' },
          }}
        />

        <CtaButton type="submit" variant="blue" fullWidth disabled={isSubmitting}>
          {isSubmitting ? 'Verifying…' : 'Verify'}
        </CtaButton>

        <Typography sx={{ fontSize: 12.5, color: '#6E6E76' }}>
          Didn&apos;t get it? Check your spam folder or {resendLink}
        </Typography>
      </Stack>
    </FormProvider>
  );
}

CodeStep.propTypes = {
  token: PropTypes.string.isRequired,
  details: PropTypes.shape({ name: PropTypes.string, email: PropTypes.string }).isRequired,
  resendAt: PropTypes.number.isRequired,
  notice: PropTypes.string,
  onResent: PropTypes.func.isRequired,
  onChangeEmail: PropTypes.func.isRequired,
};

// ----------------------------------------------------------------------

/**
 * "Let others know who you are": a card beside whatever the visitor pressed, asked only when
 * they first comment, reply, approve or request changes (viewing never asks). With nothing to
 * anchor to it sits in the bottom-right corner. Name + email, then a 6-digit code emailed to
 * them; verifying carries on with the action they started and covers every review link in this
 * browser for 7 days. A client whose account uses that email acts as their account.
 */
export default function IdentifyDialog({ token, signInHref }) {
  const open = useReviewIdentityStore((s) => s.open);
  const anchorEl = useReviewIdentityStore((s) => s.anchorEl);
  // The corner card fits inside the review panel on desktop, which can be as narrow as 320px
  const panelWidth = useCreatorSubmissionsStore((s) => s.panelWidth);

  // Kept across steps (and reopenings) so "Change" and resend don't make them retype
  const [details, setDetails] = useState({ name: '', email: '' });
  const [step, setStep] = useState('details');
  const [resendAt, setResendAt] = useState(0);
  const [notice, setNotice] = useState(null);

  // Each ask starts from their details; Continue goes straight back to a code still on its way
  useEffect(() => {
    if (open) setStep('details');
  }, [open]);

  const close = () => settleIdentity(false);

  const handleCodeSent = (sentTo, resendAfter, sentNotice = null) => {
    setDetails(sentTo);
    setResendAt(Date.now() + resendAfter * 1000);
    setNotice(sentNotice);
    setStep('code');
  };

  const paperProps = {
    role: 'dialog',
    'aria-labelledby': TITLE_ID,
    elevation: 0,
    // Esc closes the card only, not the viewer behind it
    onKeyDown: (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    },
  };
  const paperSx = {
    borderRadius: 1.5,
    border: '1px solid #E2E2E6',
    boxShadow: CARD_SHADOW,
    color: '#17171A',
  };

  const content = (
    <>
      <Stack direction="row" alignItems="center" sx={{ pl: 2.25, pr: 1, py: 1.25 }}>
        <Typography id={TITLE_ID} sx={{ fontSize: 14, fontWeight: 600, flex: 1 }}>
          {step === 'code' ? 'Check your email' : 'Let others know who you are'}
        </Typography>
        <IconButton size="small" aria-label="Close" onClick={close}>
          <Iconify icon="eva:close-fill" width={18} />
        </IconButton>
      </Stack>

      <Divider sx={{ borderColor: '#EDEDF0' }} />

      {step === 'code' ? (
        <CodeStep
          token={token}
          details={details}
          resendAt={resendAt}
          notice={notice}
          onResent={(resendAfter) => setResendAt(Date.now() + resendAfter * 1000)}
          onChangeEmail={() => setStep('details')}
        />
      ) : (
        <DetailsStep
          token={token}
          details={details}
          signInHref={signInHref}
          onCodeSent={handleCodeSent}
        />
      )}
    </>
  );

  if (anchorEl) {
    return (
      <Popper
        open={open}
        anchorEl={anchorEl}
        placement="top-end"
        modifiers={POPPER_MODIFIERS}
        transition
        sx={{
          zIndex: (theme) => theme.zIndex.modal,
          width: `min(${CARD_WIDTH}px, calc(100vw - ${EDGE * 2}px))`,
        }}
      >
        {({ TransitionProps, placement }) => (
          <Grow {...TransitionProps} style={{ transformOrigin: transformOrigin(placement) }}>
            <Paper {...paperProps} sx={paperSx}>
              {content}
            </Paper>
          </Grow>
        )}
      </Popper>
    );
  }

  return (
    <Grow in={open} style={{ transformOrigin: 'bottom right' }} mountOnEnter unmountOnExit>
      <Paper
        {...paperProps}
        sx={{
          ...paperSx,
          position: 'fixed',
          zIndex: (theme) => theme.zIndex.modal,
          bottom: EDGE,
          right: EDGE,
          left: { xs: EDGE, md: 'auto' },
          width: { md: Math.min(CARD_WIDTH, panelWidth - EDGE * 2) },
        }}
      >
        {content}
      </Paper>
    </Grow>
  );
}

IdentifyDialog.propTypes = {
  token: PropTypes.string.isRequired,
  signInHref: PropTypes.string,
};
