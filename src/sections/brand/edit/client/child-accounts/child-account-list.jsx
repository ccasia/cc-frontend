import PropTypes from 'prop-types';
import toast from 'react-hot-toast';
import { enqueueSnackbar } from 'notistack';
import React, { useState, useEffect, useCallback } from 'react';

import { LoadingButton } from '@mui/lab';
import {
  Box,
  Menu,
  Stack,
  Button,
  Dialog,
  Divider,
  TableRow,
  MenuItem,
  TableCell,
  TextField,
  Typography,
  IconButton,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { useRouter } from 'src/routes/hooks';

import axiosInstance from 'src/utils/axios';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';

import { UI, Pill, PersonCell } from '../client-detail-ui';

// axiosInstance rejects with the response body (or a string), not the axios error
const getErrorMessage = (error, fallback) =>
  error?.message || (typeof error === 'string' && error) || fallback;

const ChildAccountList = ({ company, inviteDialogOpen, onInviteDialogClose, onCountChange }) => {
  const router = useRouter();
  const { user, initialize } = useAuthContext();

  const [childAccounts, setChildAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [resendDialog, setResendDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    firstName: '',
    lastName: '',
  });
  const [isLoading, setIsLoading] = useState(false);

  // Get client ID from company - use the first active client
  // Note: company.clientId is just a reference (like A01), we need the actual client.id
  const clientId = company?.clients?.[0]?.id;

  const fetchChildAccounts = useCallback(async () => {
    if (!clientId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await axiosInstance.get(`/api/child-account/client/${clientId}`);
      setChildAccounts(response.data);
    } catch (error) {
      console.error('Error fetching child accounts:', error);
      enqueueSnackbar('Error fetching child accounts', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    if (clientId) {
      fetchChildAccounts();
    }
  }, [clientId, fetchChildAccounts]);

  useEffect(() => {
    onCountChange?.(childAccounts.length);
  }, [childAccounts.length, onCountChange]);

  // Refresh when page becomes visible (user comes back from activation)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchChildAccounts();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [fetchChildAccounts]);

  const handleCloseInviteDialog = () => {
    onInviteDialogClose();
    setFormData({ email: '', firstName: '', lastName: '' });
  };

  const handleInviteChildAccount = async () => {
    if (!clientId) {
      enqueueSnackbar('No client ID found. Cannot invite child account.', { variant: 'error' });
      return;
    }

    if (!formData.email || !formData.firstName || !formData.lastName) {
      enqueueSnackbar('Please fill in all fields', { variant: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await axiosInstance.post(`/api/child-account/client/${clientId}`, formData);
      enqueueSnackbar(response.data.message, { variant: 'success' });
      handleCloseInviteDialog();
      fetchChildAccounts();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error, 'Failed to send invitation'), { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async () => {
    if (!selectedAccount) {
      console.error('No account selected for resend');
      enqueueSnackbar('No account selected', { variant: 'error' });
      return;
    }

    try {
      console.log('Resending invitation for account:', selectedAccount);
      const response = await axiosInstance.post(`/api/child-account/${selectedAccount.id}/resend`);
      console.log('Resend response:', response.data);
      enqueueSnackbar(response.data.message, { variant: 'success' });
      setResendDialog(false);
      setMenuAnchorEl(null);
      setSelectedAccount(null);
      fetchChildAccounts();
    } catch (error) {
      console.error('Error resending invitation:', error);
      enqueueSnackbar(getErrorMessage(error, 'Error resending invitation'), { variant: 'error' });
    }
  };

  const handleDeleteChildAccount = async () => {
    if (!selectedAccount) {
      console.error('No account selected for delete');
      enqueueSnackbar('No account selected', { variant: 'error' });
      return;
    }

    try {
      console.log('Deleting account:', selectedAccount);
      const response = await axiosInstance.delete(`/api/child-account/${selectedAccount.id}`);
      console.log('Delete response:', response.data);
      enqueueSnackbar(response.data.message, { variant: 'success' });
      setDeleteDialog(false);
      setMenuAnchorEl(null);
      setSelectedAccount(null);
      fetchChildAccounts();
    } catch (error) {
      console.error('Error deleting child account:', error);
      enqueueSnackbar(getErrorMessage(error, 'Error deleting child account'), { variant: 'error' });
    }
  };

  const handleMenuOpen = (event, account) => {
    console.log('Opening menu for account:', account);
    setMenuAnchorEl(event.currentTarget);
    setSelectedAccount(account);
  };

  const handleMenuClose = () => {
    console.log('Closing menu');
    setMenuAnchorEl(null);
    // Don't clear selectedAccount here - it will be cleared when dialog closes
  };

  const getStatusChip = (account) => {
    if (account.isActive) return <Pill tone="success">Active</Pill>;
    if (account.tokenExpiresAt && new Date(account.tokenExpiresAt) < new Date()) {
      return <Pill tone="danger">Expired</Pill>;
    }
    return <Pill tone="warning">Invited</Pill>;
  };

  // Rows only: the People & accounts table in view.jsx owns the header, footer and empty state
  const renderRows = () =>
    childAccounts.map((account) => (
      <TableRow key={account.id}>
        <TableCell>
          <PersonCell
            name={`${account.firstName ?? ''} ${account.lastName ?? ''}`.trim()}
            secondary={account.email}
          />
        </TableCell>
        <TableCell>
          <Pill>Child account</Pill>
        </TableCell>
        <TableCell>
          {account.invitedAt ? `Invited ${new Date(account.invitedAt).toLocaleDateString()}` : '—'}
        </TableCell>
        <TableCell align="right">{getStatusChip(account)}</TableCell>
        <TableCell align="right" sx={{ width: 48, pl: 0 }}>
          <IconButton size="small" onClick={(e) => handleMenuOpen(e, account)}>
            <Iconify icon="eva:more-vertical-fill" width={18} sx={{ color: UI.muted }} />
          </IconButton>
        </TableCell>
      </TableRow>
    ));

  const impersonateClient = async (email) => {
    try {
      setIsLoading(true);
      await axiosInstance.post('/api/admin/impersonate-client', { email });
      await new Promise((resolve) => setTimeout(resolve, 3000));
      handleMenuClose();
      initialize();
      router.replace('/dashboard');
    } catch (error) {
      console.log(error);
      toast.error('Failed to impersonate');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {renderRows()}

      {/* Invite Child Account Dialog */}
      <Dialog open={inviteDialogOpen} onClose={handleCloseInviteDialog} maxWidth="sm" fullWidth>
        <Box sx={{ p: 3, pb: 2 }}>
          <Typography fontSize={32} fontFamily="Instrument Serif">
            Invite Team Member
          </Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            They&apos;ll get an email to set up their own login to this client&apos;s account
          </Typography>
        </Box>
        <Divider sx={{ mx: 2 }} />
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={2.5}>
            <TextField
              label="Email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              fullWidth
              required
              placeholder="Enter email address"
            />
            <TextField
              label="First Name"
              value={formData.firstName}
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              fullWidth
              required
              placeholder="Enter first name"
            />
            <TextField
              label="Last Name"
              value={formData.lastName}
              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              fullWidth
              required
              placeholder="Enter last name"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
          <Button
            onClick={handleCloseInviteDialog}
            disabled={submitting}
            sx={{
              border: '1px solid #E7E7E7',
              borderRadius: '8px',
              boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
              px: 3,
            }}
          >
            Cancel
          </Button>
          <LoadingButton
            onClick={handleInviteChildAccount}
            variant="contained"
            loading={submitting}
            disabled={!formData.email || !formData.firstName || !formData.lastName}
            sx={{
              bgcolor: '#1340FF',
              borderRadius: '8px',
              border: '1px solid #1a32c4',
              borderBottom: '3px solid #102387',
              px: 3,
              '&:hover': { bgcolor: '#1a32c4' },
              '&.Mui-disabled': {
                bgcolor: '#E7E7E7',
                color: '#8E8E93',
                border: '1px solid #E7E7E7',
                borderBottom: '3px solid #C4CDD5',
              },
            }}
          >
            Send Invitation
          </LoadingButton>
        </DialogActions>
      </Dialog>

      {/* Resend Invitation Dialog */}
      <Dialog
        open={resendDialog}
        onClose={() => {
          setResendDialog(false);
          setSelectedAccount(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <Box sx={{ width: '100%' }}>
          <Box sx={{ p: 3, pb: 2 }}>
            <Typography fontSize={32} fontFamily="Instrument Serif">
              Resend Invitation?
            </Typography>
          </Box>
          <Divider sx={{ mx: 2 }} />
          <DialogContent sx={{ pt: 3 }}>
            <Typography variant="body1" color="text.secondary">
              A new invitation email will be sent to:
            </Typography>
            <Typography variant="body1" fontWeight={600} mt={1}>
              {selectedAccount?.email}
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
            <Button
              onClick={() => {
                setResendDialog(false);
                setSelectedAccount(null);
              }}
              sx={{
                border: '1px solid #E7E7E7',
                borderRadius: '8px',
                boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
                px: 3,
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleResendInvitation}
              variant="contained"
              sx={{
                bgcolor: '#FFA902',
                borderRadius: '8px',
                border: '1px solid #E69500',
                borderBottom: '3px solid #CC8400',
                px: 3,
                '&:hover': { bgcolor: '#E69500' },
              }}
            >
              Resend
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Delete Child Account Dialog */}
      <Dialog
        open={deleteDialog}
        onClose={() => {
          setDeleteDialog(false);
          setSelectedAccount(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <Box sx={{ width: '100%' }}>
          <Box sx={{ p: 3, pb: 2 }}>
            <Typography fontSize={32} fontFamily="Instrument Serif">
              Delete Child Account?
            </Typography>
          </Box>
          <Divider sx={{ mx: 2 }} />
          <DialogContent sx={{ pt: 3 }}>
            <Typography variant="body1" color="text.secondary">
              Are you sure you want to delete the child account for:
            </Typography>
            <Typography variant="body1" fontWeight={600} mt={1}>
              {selectedAccount?.email}
            </Typography>
            <Typography variant="body2" color="error.main" mt={2}>
              This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, pt: 2 }}>
            <Button
              onClick={() => {
                setDeleteDialog(false);
                setSelectedAccount(null);
              }}
              sx={{
                border: '1px solid #E7E7E7',
                borderRadius: '8px',
                boxShadow: '0px -3px 0px 0px #E7E7E7 inset',
                px: 3,
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteChildAccount}
              variant="contained"
              sx={{
                bgcolor: '#D4321C',
                borderRadius: '8px',
                border: '1px solid #B82A17',
                borderBottom: '3px solid #8C1F11',
                px: 3,
                '&:hover': { bgcolor: '#B82A17' },
              }}
            >
              Delete
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Actions Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          sx: {
            minWidth: 180,
            borderRadius: '12px',
            boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.12)',
            border: '1px solid #EBEBEB',
            mt: 1,
          },
        }}
      >
        <MenuItem
          onClick={() => {
            console.log('Resend clicked for account:', selectedAccount);
            setResendDialog(true);
            handleMenuClose();
          }}
          sx={{
            py: 1.25,
            px: 2,
            fontSize: 14,
            '&:hover': { bgcolor: '#F5F5F5' },
          }}
        >
          <Iconify
            icon="eva:refresh-fill"
            sx={{ mr: 1.5, width: 20, height: 20, color: '#636366' }}
          />
          Resend Invitation
        </MenuItem>
        {user?.role === 'superadmin' && (
          <MenuItem
            onClick={() => {
              impersonateClient(selectedAccount.email);
            }}
            sx={{
              py: 1.25,
              px: 2,
              fontSize: 14,
              '&:hover': { bgcolor: '#F5F5F5' },
            }}
          >
            {isLoading ? (
              <Iconify
                icon="line-md:loading-loop"
                sx={{ mr: 1.5, width: 20, height: 20, color: '#636366' }}
              />
            ) : (
              <Iconify
                icon="boxicons:user-filled"
                sx={{ mr: 1.5, width: 20, height: 20, color: '#636366' }}
              />
            )}
            Impersonate
          </MenuItem>
        )}
        <Divider sx={{ my: 0.5 }} />
        <MenuItem
          onClick={() => {
            console.log('Delete clicked for account:', selectedAccount);
            setDeleteDialog(true);
            handleMenuClose();
          }}
          sx={{
            py: 1.25,
            px: 2,
            fontSize: 14,
            color: 'error.main',
            '&:hover': { bgcolor: '#FEF3F2' },
          }}
        >
          <Iconify icon="eva:trash-2-fill" sx={{ mr: 1.5, width: 20, height: 20 }} />
          Delete
        </MenuItem>
      </Menu>
    </>
  );
};

ChildAccountList.propTypes = {
  company: PropTypes.object,
  inviteDialogOpen: PropTypes.bool,
  onInviteDialogClose: PropTypes.func,
  onCountChange: PropTypes.func,
};

export default ChildAccountList;
