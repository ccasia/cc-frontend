import PropTypes from 'prop-types';
import { useParams } from 'react-router';
import { enqueueSnackbar } from 'notistack';
import { useMemo, useState, useEffect, createContext } from 'react';

import { LoadingButton } from '@mui/lab';
import { Stack, Button, Container, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import axiosInstance, { endpoints } from 'src/utils/axios';

import { LoadingScreen } from 'src/components/loading-screen';

export const adminContext = createContext();

const InviteProblem = ({ expired, inviteToken }) => {
  const [sending, setSending] = useState(false);

  const resend = async () => {
    setSending(true);
    try {
      const res = await axiosInstance.post(endpoints.auth.resendToken, { token: inviteToken });
      enqueueSnackbar(res.data.message);
    } catch (error) {
      enqueueSnackbar(error?.message || 'Could not send a new link', { variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Container maxWidth="xs">
      <Stack spacing={2} alignItems="center" textAlign="center" sx={{ py: 10 }}>
        <Typography variant="h4">
          {expired ? 'Your invite link has expired' : 'This invite link is not valid'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {expired
            ? "We'll email you a fresh link to finish setting up your account."
            : 'It may have been used already. Try logging in, or ask your admin for a new invite.'}
        </Typography>
        {expired ? (
          <LoadingButton variant="contained" loading={sending} onClick={resend}>
            Send me a new link
          </LoadingButton>
        ) : (
          <Button variant="contained" component={RouterLink} href={paths.auth.jwt.login}>
            Go to login
          </Button>
        )}
      </Stack>
    </Container>
  );
};

InviteProblem.propTypes = {
  expired: PropTypes.bool,
  inviteToken: PropTypes.string,
};

const AdminGuardProvider = ({ children }) => {
  const { id } = useParams();
  const inviteToken = id?.split('=')[1];

  const [user, setUser] = useState();
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    if (!inviteToken) {
      setStatus('invalid');
      return;
    }

    axiosInstance
      .get(endpoints.auth.verifyAdmin, { params: { inviteToken } })
      .then((res) => {
        setUser(res.data.user);
        setStatus('ready');
      })
      .catch((error) => {
        setStatus(error?.message?.includes('expired') ? 'expired' : 'invalid');
      });
  }, [inviteToken]);

  const memoizedValue = useMemo(() => ({ user, inviteToken }), [user, inviteToken]);

  if (status === 'loading') return <LoadingScreen />;

  if (status !== 'ready') {
    return <InviteProblem expired={status === 'expired'} inviteToken={inviteToken} />;
  }

  return <adminContext.Provider value={memoizedValue}>{children}</adminContext.Provider>;
};

export default AdminGuardProvider;

AdminGuardProvider.propTypes = {
  children: PropTypes.node,
};
