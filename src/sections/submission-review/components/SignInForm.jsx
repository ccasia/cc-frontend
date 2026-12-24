import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { enqueueSnackbar } from 'notistack';
import { yupResolver } from '@hookform/resolvers/yup';

import { Box, Link, Stack, IconButton, Typography, InputAdornment } from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useBoolean } from 'src/hooks/use-boolean';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFTextField } from 'src/components/hook-form';

import { ACCENT } from './review-card';

export const SIGN_IN_BG = '#F4F4F4';

const TERMS_URL = 'https://cultcreativeasia.com/my/terms-and-conditions';
const PRIVACY_URL = 'https://cultcreativeasia.com/my/privacy-policy';

const schema = Yup.object({
  email: Yup.string()
    .trim()
    .required('Please enter your email')
    .email('Please enter a valid email'),
  password: Yup.string().required('Please enter your password'),
});

const fieldSx = {
  '& .MuiInputBase-root': { bgcolor: 'common.white', borderRadius: 1 },
  '& .MuiInputBase-input': { fontSize: 14 },
  '& .MuiInputBase-input::placeholder': { color: '#B0B0B0', opacity: 1 },
  '& .MuiFormHelperText-root': { mx: 0.5 },
};

const termsLinkSx = { color: '#231F20', textDecorationColor: 'inherit' };

function FieldLabel({ children }) {
  return (
    <Typography sx={{ fontSize: 13, fontWeight: 500, color: '#636366', mb: 0.5 }}>
      {children}{' '}
      <Box component="span" sx={{ color: 'error.main' }}>
        *
      </Box>
    </Typography>
  );
}

FieldLabel.propTypes = {
  children: PropTypes.node,
};

export default function SignInForm({ titleId, onSignedIn, onClose, onBack }) {
  const { login } = useAuthContext();
  const showPassword = useBoolean();

  const methods = useForm({
    resolver: yupResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const {
    setError,
    handleSubmit,
    formState: { isSubmitting },
  } = methods;

  const onSubmit = handleSubmit(async ({ email, password }) => {
    try {
      await login(email.trim(), password);
    } catch (error) {
      if (error?.message === 'User not registered.') {
        setError('email', { message: "There's no account with this email" });
      } else if (error?.message === 'Account pending.') {
        setError('email', { message: 'Check your email to verify your account first' });
      } else {
        setError('password', { message: 'Incorrect password, try again' });
      }
      return;
    }
    enqueueSnackbar('Signed in');
    await onSignedIn?.();
  });

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Box sx={{ p: 2.5, bgcolor: SIGN_IN_BG }}>
        <Stack direction="row" alignItems="flex-start">
          <Typography
            id={titleId}
            sx={{
              flex: 1,
              fontFamily: (theme) => theme.typography.fontSecondaryFamily,
              fontWeight: 400,
              fontSize: 30,
              lineHeight: 1.1,
            }}
          >
            Login 👾
          </Typography>
          {onClose && (
            <IconButton size="small" aria-label="Close" onClick={onClose} sx={{ mt: -0.5, mr: -1 }}>
              <Iconify icon="eva:close-fill" width={18} />
            </IconButton>
          )}
        </Stack>

        <Typography variant="body2" sx={{ mt: 1 }}>
          New user?{' '}
          <Link
            component={RouterLink}
            href={paths.auth.jwt.register}
            sx={{ color: ACCENT, fontWeight: 600 }}
          >
            Create an account
          </Link>
        </Typography>

        <Stack gap={1.5} sx={{ mt: 2 }}>
          <Box>
            <FieldLabel>Email</FieldLabel>
            <RHFTextField
              name="email"
              size="small"
              type="email"
              placeholder="Email"
              autoFocus
              autoComplete="email"
              inputProps={{ 'aria-label': 'Email' }}
              sx={fieldSx}
            />
          </Box>

          <Box>
            <FieldLabel>Password</FieldLabel>
            <RHFTextField
              name="password"
              size="small"
              type={showPassword.value ? 'text' : 'password'}
              placeholder="Password"
              autoComplete="current-password"
              inputProps={{ 'aria-label': 'Password' }}
              sx={fieldSx}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      edge="end"
                      aria-label={showPassword.value ? 'Hide password' : 'Show password'}
                      onClick={showPassword.onToggle}
                    >
                      <Box
                        component="img"
                        alt=""
                        src={`/assets/icons/components/${
                          showPassword.value
                            ? 'ic_open_passwordeye.svg'
                            : 'ic_closed_passwordeye.svg'
                        }`}
                        sx={{ width: 20, height: 20 }}
                      />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          <Link
            href={paths.auth.jwt.forgetPassword}
            target="_blank"
            rel="noopener"
            underline="always"
            sx={{
              alignSelf: 'flex-start',
              fontSize: 13,
              fontWeight: 500,
              color: '#636366',
              textDecorationColor: 'inherit',
            }}
          >
            Forgot your password?
          </Link>

          <CtaButton type="submit" variant="blue" fullWidth disabled={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Login'}
          </CtaButton>

          {onBack && (
            <Link
              component="button"
              type="button"
              onClick={onBack}
              sx={{ alignSelf: 'center', fontSize: 13, color: ACCENT }}
            >
              Review as a guest instead
            </Link>
          )}
        </Stack>

        <Typography sx={{ mt: 2, fontSize: 12, color: '#8E8E93', textAlign: 'center' }}>
          By signing in, I agree to{' '}
          <Link href={TERMS_URL} target="_blank" rel="noopener" underline="always" sx={termsLinkSx}>
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            href={PRIVACY_URL}
            target="_blank"
            rel="noopener"
            underline="always"
            sx={termsLinkSx}
          >
            Privacy Policy
          </Link>
          .
        </Typography>
      </Box>
    </FormProvider>
  );
}

SignInForm.propTypes = {
  titleId: PropTypes.string,
  onSignedIn: PropTypes.func,
  onClose: PropTypes.func,
  onBack: PropTypes.func,
};
