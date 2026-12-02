import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import {
  List,
  Stack,
  Alert,
  Button,
  Dialog,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  ListItemIcon,
  ListItemText,
  DialogContent,
  DialogActions,
  ListItemButton,
} from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import { ONYX, BLUE, MUTED_GREY, ACTION_BUTTON_SX, PLACEHOLDER_GREY } from '../constants';

/**
 * Pick which shortlists a creator belongs to. Checking/unchecking applies
 * immediately; the dialog also supports creating a new list inline.
 */
export default function ShortlistDialog({ creator, lists, open, onClose, onChanged }) {
  const [newListName, setNewListName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  // Local membership so checkboxes update immediately; seeded from the creator
  // when the dialog opens.
  const [memberListIds, setMemberListIds] = useState(new Set());

  useEffect(() => {
    if (open) {
      setMemberListIds(new Set(creator?.shortlistedInListIds || []));
      setError('');
    }
  }, [open, creator]);

  const sourcedCreatorId = creator?.sourcedCreatorId;

  const toggleList = async (listId, isMember) => {
    if (!sourcedCreatorId) return;
    setError('');
    try {
      if (isMember) {
        await axiosInstance.delete(
          `${endpoints.sourcing.listCreatorEntries(listId)}?sourcedCreatorId=${sourcedCreatorId}`
        );
      } else {
        await axiosInstance.post(endpoints.sourcing.listCreatorEntries(listId), {
          sourcedCreatorId,
        });
      }
      setMemberListIds((previous) => {
        const next = new Set(previous);
        if (isMember) next.delete(listId);
        else next.add(listId);
        return next;
      });
      onChanged?.(listId, !isMember);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Failed to update list');
    }
  };

  const handleCreateList = async () => {
    const name = newListName.trim();
    if (!name) return;
    setCreating(true);
    setError('');
    try {
      const response = await axiosInstance.post(endpoints.sourcing.lists, { name });
      const listId = response?.data?.list?.id;
      setNewListName('');
      if (listId && sourcedCreatorId) {
        await axiosInstance.post(endpoints.sourcing.listCreatorEntries(listId), {
          sourcedCreatorId,
        });
        setMemberListIds((previous) => new Set(previous).add(listId));
        onChanged?.(listId, true);
      } else {
        onChanged?.(null, false);
      }
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Failed to create list');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      PaperProps={{ sx: { borderRadius: '20px' } }}
    >
      <DialogTitle sx={{ color: ONYX, fontSize: 18, fontWeight: 600 }}>
        Save @{creator?.username} to shortlist
      </DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        )}

        {lists.length === 0 && (
          <Typography sx={{ color: MUTED_GREY, fontSize: 13, lineHeight: '18px', py: 1 }}>
            No shortlists yet. Create your first one below.
          </Typography>
        )}

        <List dense disablePadding>
          {lists.map((list) => {
            const isMember = memberListIds.has(list.id);
            return (
              <ListItemButton
                key={list.id}
                onClick={() => toggleList(list.id, isMember)}
                sx={{ borderRadius: '8px' }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <Checkbox
                    edge="start"
                    checked={isMember}
                    disableRipple
                    tabIndex={-1}
                    sx={{ '&.Mui-checked': { color: BLUE } }}
                    inputProps={{ 'aria-label': `Toggle list ${list.name}` }}
                  />
                </ListItemIcon>
                <ListItemText
                  primary={list.name}
                  secondary={`${list.creatorCount} creator${list.creatorCount === 1 ? '' : 's'}`}
                  primaryTypographyProps={{ sx: { color: ONYX, fontSize: 14, fontWeight: 500 } }}
                  secondaryTypographyProps={{ sx: { color: MUTED_GREY, fontSize: 12 } }}
                />
              </ListItemButton>
            );
          })}
        </List>

        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="New list name"
            value={newListName}
            onChange={(event) => setNewListName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleCreateList();
            }}
            inputProps={{ 'aria-label': 'New list name' }}
            sx={{
              '& .MuiOutlinedInput-root': { borderRadius: '8px', fontSize: 14, color: ONYX },
              '& .MuiInputBase-input::placeholder': { color: PLACEHOLDER_GREY, opacity: 1 },
            }}
          />
          <Button
            type="button"
            onClick={handleCreateList}
            disabled={!newListName.trim() || creating}
            startIcon={<Iconify icon="mingcute:add-line" width={16} />}
            sx={{ ...ACTION_BUTTON_SX, height: 40, flex: '0 0 auto' }}
          >
            Create
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} sx={{ color: ONYX, fontWeight: 600, textTransform: 'none' }}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ShortlistDialog.propTypes = {
  creator: PropTypes.object,
  lists: PropTypes.array.isRequired,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onChanged: PropTypes.func,
};
