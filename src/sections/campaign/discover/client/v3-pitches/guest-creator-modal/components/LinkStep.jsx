import PropTypes from 'prop-types';
import { useRef, useEffect } from 'react';

import { alpha } from '@mui/material/styles';
import {
  Box,
  Fade,
  Stack,
  Avatar,
  Collapse,
  TextField,
  Typography,
  Autocomplete,
  CircularProgress,
} from '@mui/material';

import Iconify from 'src/components/iconify';

import useLinkOptions from '../hooks/use-link-options';
import { fieldLabelSx, fieldInputSx, LINK_STEP_MS, LINK_STEP_EASING } from '../constants';
import {
  selectLinkCreator,
  useGuestCreatorModalStore,
} from '../store/use-guest-creator-modal-store';

export default function LinkStep({ campaign }) {
  const open = useGuestCreatorModalStore((s) => s.linkStepOpen);
  const { creatorsLoading, linkOptions, matchingCreators, matchingCreatorIds, selectedCreator } =
    useLinkOptions(campaign);

  const autoPicked = useRef(false);
  useEffect(() => {
    if (!open) {
      autoPicked.current = false;
      return;
    }
    if (autoPicked.current || creatorsLoading) return;
    autoPicked.current = true;
    if (!selectedCreator && matchingCreators.length === 1) {
      selectLinkCreator(matchingCreators[0].id);
    }
  }, [open, creatorsLoading, matchingCreators, selectedCreator]);

  return (
    <Collapse
      in={open}
      timeout={LINK_STEP_MS}
      easing={LINK_STEP_EASING}
      unmountOnExit
      onEntered={(node) => node.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
    >
      <Fade in={open} timeout={{ enter: LINK_STEP_MS + 100, exit: 150 }}>
        <Box sx={{ pt: 1 }}>
          <Typography sx={fieldLabelSx}>Select Platform Creator to Link</Typography>
          <Typography sx={{ mb: 1.5, color: '#8E8E93', fontSize: '13px' }}>
            Pick the Cult Creative account to move this creator onto. Their details and status move
            across, and their agreement can then be sent.
          </Typography>

          {creatorsLoading ? (
            <Box sx={{ textAlign: 'center', py: 2 }}>
              <CircularProgress thickness={6} size={28} />
            </Box>
          ) : (
            <Autocomplete
              value={selectedCreator}
              onChange={(_, val) => selectLinkCreator(val?.id ?? null)}
              options={linkOptions}
              getOptionLabel={(opt) => opt?.name || ''}
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              noOptionsText="No Cult Creative account found. The creator needs to sign up before they can be linked."
              filterOptions={(options, state) => {
                if (!state.inputValue) return options;

                const lowercaseInput = state.inputValue.toLowerCase();
                return options.filter(
                  (option) =>
                    option?.name?.toLowerCase().includes(lowercaseInput) ||
                    option?.email?.toLowerCase().includes(lowercaseInput) ||
                    option?.creator?.instagram?.toLowerCase().includes(lowercaseInput)
                );
              }}
              slotProps={{
                popper: {
                  placement: 'bottom-start',
                  modifiers: [
                    {
                      name: 'flip',
                      enabled: false,
                    },
                  ],
                  sx: {
                    zIndex: (theme) => theme.zIndex.modal + 1,
                  },
                },
              }}
              renderOption={(props, option) => (
                <Box
                  component="li"
                  {...props}
                  key={option.id}
                  sx={{ display: 'flex', gap: 1.5, py: 1 }}
                >
                  <Avatar src={option?.photoURL} sx={{ width: 32, height: 32, bgcolor: '#e0e0e0' }}>
                    {option?.name?.[0]?.toUpperCase()}
                  </Avatar>
                  <Box>
                    <Typography variant="body2" fontWeight={500}>
                      {option?.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#636366' }}>
                      {option?.email}
                    </Typography>
                    {option?.creator?.instagram && (
                      <Typography variant="caption" color="primary.main" sx={{ display: 'block' }}>
                        {option.creator.instagram}
                      </Typography>
                    )}
                  </Box>
                  {matchingCreatorIds.has(option.id) && (
                    <Box
                      component="span"
                      sx={{
                        ml: 'auto',
                        alignSelf: 'center',
                        flexShrink: 0,
                        px: 1,
                        py: 0.25,
                        borderRadius: 0.75,
                        bgcolor: 'rgba(26, 191, 102, 0.12)',
                        color: '#1ABF66',
                        fontSize: 12,
                        lineHeight: '16px',
                        fontWeight: 600,
                      }}
                    >
                      Matches profile link
                    </Box>
                  )}
                </Box>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="Search by name, email, or Instagram handle"
                  InputProps={{
                    ...params.InputProps,
                    startAdornment: (
                      <Box sx={{ pl: 1, display: 'flex', alignItems: 'center' }}>
                        <Iconify icon="eva:search-fill" width={16} sx={{ color: '#8E8E93' }} />
                      </Box>
                    ),
                  }}
                  sx={fieldInputSx}
                />
              )}
            />
          )}

          {selectedCreator && (
            <Box
              sx={{
                mt: 2,
                p: 2,
                borderRadius: 2,
                bgcolor: (theme) => alpha(theme.palette.success.main, 0.08),
                border: '1px solid',
                borderColor: (theme) => alpha(theme.palette.success.main, 0.24),
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar
                  src={selectedCreator?.photoURL}
                  sx={{ width: 48, height: 48, borderRadius: 2 }}
                >
                  {selectedCreator?.name?.[0]?.toUpperCase()}
                </Avatar>
                <Box flex={1}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    {selectedCreator?.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {selectedCreator?.email}
                  </Typography>
                </Box>
                <Iconify
                  icon="eva:checkmark-circle-2-fill"
                  width={24}
                  sx={{ color: 'success.main' }}
                />
              </Stack>
            </Box>
          )}
        </Box>
      </Fade>
    </Collapse>
  );
}

LinkStep.propTypes = {
  campaign: PropTypes.object,
};
