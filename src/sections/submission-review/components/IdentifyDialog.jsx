import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';

import { Box, Grow, Link, Paper, Stack, Popper, Divider, IconButton, Typography } from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFCode, RHFTextField } from 'src/components/hook-form';

import { useCreatorSubmissionsStore } from 'src/sections/campaign/discover/admin/creator-submissions/store/use-creator-submissions-store';

import SignInForm from './SignInForm';
import { submissionReviewKey } from '../hooks/use-submission-review';
import { settleIdentity, useReviewIdentityStore } from '../review-identity-store';
import {
  EDGE,
  ACCENT,
  CARD_WIDTH,
  cardPaperSx,
  cardPopperSx,
  transformOrigin,
  POPPER_MODIFIERS,
} from './review-card';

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

const TITLE_ID = 'review-identify-title';

const STEP_TITLES = {
  details: 'Let others know who you are',
  code: 'Check your email',
};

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
function DetailsStep({ token, details, onSignIn, onCodeSent }) {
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

        {onSignIn && (
          <Typography sx={{ fontSize: 12.5, color: '#6E6E76' }}>
            Have a Cult Creative account?{' '}
            <Link
              component="button"
              type="button"
              onClick={onSignIn}
              sx={{ color: ACCENT, verticalAlign: 'baseline' }}
            >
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
  onSignIn: PropTypes.func,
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
export default function IdentifyDialog({ token, canSignIn }) {
  const queryClient = useQueryClient();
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

  const cardSx = { ...cardPaperSx, overflow: 'hidden' };

  const handleSignedIn = async () => {
    await queryClient.invalidateQueries({ queryKey: submissionReviewKey(token) });
    settleIdentity(true);
  };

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
  let content = (
    <>
      <Stack direction="row" alignItems="center" sx={{ pl: 2.25, pr: 1, py: 1.25 }}>
        <Typography id={TITLE_ID} sx={{ fontSize: 14, fontWeight: 600, flex: 1 }}>
          {STEP_TITLES[step]}
        </Typography>
        <IconButton size="small" aria-label="Close" onClick={close}>
          <Iconify icon="eva:close-fill" width={18} />
        </IconButton>
      </Stack>

      <Divider sx={{ borderColor: '#EDEDF0' }} />

      {step === 'details' && (
        <DetailsStep
          token={token}
          details={details}
          onSignIn={canSignIn ? () => setStep('signin') : undefined}
          onCodeSent={handleCodeSent}
        />
      )}
      {step === 'code' && (
        <CodeStep
          token={token}
          details={details}
          resendAt={resendAt}
          notice={notice}
          onResent={(resendAfter) => setResendAt(Date.now() + resendAfter * 1000)}
          onChangeEmail={() => setStep('details')}
        />
      )}
    </>
  );

  if (step === 'signin') {
    content = (
      <SignInForm
        titleId={TITLE_ID}
        onSignedIn={handleSignedIn}
        onClose={close}
        onBack={() => setStep('details')}
      />
    );
  }

  if (anchorEl) {
    return (
      <Popper
        open={open}
        anchorEl={anchorEl}
        placement="top-end"
        modifiers={POPPER_MODIFIERS}
        transition
        sx={cardPopperSx}
      >
        {({ TransitionProps, placement }) => (
          <Grow {...TransitionProps} style={{ transformOrigin: transformOrigin(placement) }}>
            <Paper {...paperProps} sx={cardSx}>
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
          ...cardSx,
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
  canSignIn: PropTypes.bool,
};
