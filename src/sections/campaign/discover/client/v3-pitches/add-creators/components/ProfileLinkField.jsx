import PropTypes from 'prop-types';

import {
  Box,
  Stack,
  Tooltip,
  MenuItem,
  TextField,
  Typography,
  Autocomplete,
  InputAdornment,
} from '@mui/material';

import { PLATFORM_LIST } from 'src/utils/platform-metric';

import Iconify from 'src/components/iconify';

import { selectMenuProps } from 'src/sections/campaign/manage/details/components/select-menu-props';

import FieldLabel from './FieldLabel';
import { FIELD_SX, linkMenuSx, linkPaperSx, FIELD_HEIGHT } from '../constants';
import { getSourceFeedback, getStoredProfileLink, hasMediaKitForPlatform } from '../utils';

function ProfileSourceOption({ creator, option }) {
  const storedLink = getStoredProfileLink(creator, option.value);
  const connected = hasMediaKitForPlatform(creator, option.value);

  return (
    <Stack direction="row" spacing={1} alignItems="center" minWidth={0}>
      <Iconify icon={option.icon} width={18} sx={{ color: option.color, flexShrink: 0 }} />
      <Box minWidth={0}>
        <Typography
          component="span"
          title={storedLink || undefined}
          sx={{
            display: 'inline-block',
            maxWidth: 'min(360px, calc(100vw - 180px))',
            fontSize: 14,
            color: storedLink ? '#1340FF' : 'text.disabled',
            verticalAlign: 'bottom',
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          }}
        >
          {storedLink || 'Enter profile link'}
        </Typography>
        {connected && (
          <Typography component="span" sx={{ ml: 0.75, fontSize: 11, color: '#636366' }}>
            (media kit)
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

ProfileSourceOption.propTypes = {
  creator: PropTypes.object,
  option: PropTypes.object.isRequired,
};

export default function ProfileLinkField({ row, onSourceChange, onManualLinkInput }) {
  return (
    <Box sx={{ flexShrink: 0, width: { xs: '100%', md: 240 } }}>
      <FieldLabel text="Profile Link" />
      {row.sourceMode === 'manual' ? (
        <Autocomplete
          freeSolo
          disableClearable
          forcePopupIcon
          options={PLATFORM_LIST}
          value={PLATFORM_LIST.find((option) => option.value === row.selectedPlatform) || null}
          inputValue={row.profileLink}
          filterOptions={(options) => options}
          isOptionEqualToValue={(option, value) => option.value === value.value}
          getOptionLabel={(option) => (typeof option === 'string' ? option : option.label)}
          onChange={(_, option) => {
            if (option?.value) onSourceChange(row.id, option.value);
          }}
          onInputChange={(_, value, reason) => {
            if (reason === 'input') onManualLinkInput(row.id, value);
          }}
          popupIcon={<Iconify icon="eva:arrow-ios-downward-fill" width={18} />}
          renderOption={({ key, ...optionProps }, option) => {
            const storedLink = getStoredProfileLink(row.creator, option.value);
            return (
              <Box
                key={key}
                component="li"
                {...optionProps}
                aria-label={`${option.label} ${storedLink || 'Enter profile link'}`}
              >
                <ProfileSourceOption creator={row.creator} option={option} />
              </Box>
            );
          }}
          renderInput={(params) => {
            const selected = PLATFORM_LIST.find((option) => option.value === row.selectedPlatform);
            return (
              <TextField
                {...params}
                placeholder="Enter profile link"
                error={Boolean(row.linkError || row.error || row.saveError)}
                helperText={row.linkError?.message || getSourceFeedback(row) || undefined}
                inputProps={{
                  ...params.inputProps,
                  'aria-label': `${row.creator.name} ${selected?.label} Profile Link`,
                  'aria-invalid': Boolean(row.linkError || row.error || row.saveError),
                }}
                InputProps={{
                  ...params.InputProps,
                  startAdornment: selected ? (
                    <InputAdornment position="start">
                      <Iconify icon={selected.icon} width={16} sx={{ color: selected.color }} />
                    </InputAdornment>
                  ) : null,
                }}
              />
            );
          }}
          ListboxProps={{ sx: { maxWidth: 'calc(100vw - 32px)' } }}
          componentsProps={{
            popper: {
              placement: 'bottom-start',
              sx: {
                width: 'min(420px, calc(100vw - 32px)) !important',
              },
            },
            paper: { sx: { ...linkPaperSx, width: '100%' } },
          }}
          sx={{
            '&&& .MuiOutlinedInput-root': {
              bgcolor: '#fff',
              height: FIELD_HEIGHT,
              minHeight: FIELD_HEIGHT,
              py: '0 !important',
              pr: '36px !important',
              borderRadius: 1,
            },
            '&&& .MuiOutlinedInput-input': {
              py: '0 !important',
              color: row.linkError ? '#231F20' : '#1340FF',
            },
            '& .MuiFormHelperText-root': { ml: 0, mt: '4px' },
          }}
        />
      ) : (
        <TextField
          select
          fullWidth
          value={row.selectedPlatform}
          onChange={(event) => onSourceChange(row.id, event.target.value)}
          error={Boolean(row.error || row.saveError)}
          helperText={getSourceFeedback(row) || undefined}
          SelectProps={{
            displayEmpty: true,
            'aria-invalid': Boolean(row.error || row.saveError),
            inputProps: {
              'aria-label': `${row.creator.name} Profile Link source`,
            },
            SelectDisplayProps: {
              'aria-invalid': Boolean(row.error),
            },
            renderValue: (value) => {
              const selected = PLATFORM_LIST.find((option) => option.value === value);
              if (!selected) return 'Select Profile Link';
              const currentLink =
                row.profileLink || getStoredProfileLink(row.creator, selected.value);
              return (
                <Stack direction="row" spacing={0.75} alignItems="center" minWidth={0}>
                  <Iconify
                    icon={selected.icon}
                    width={16}
                    sx={{ color: selected.color, flexShrink: 0 }}
                  />
                  <Tooltip title={currentLink || ''} arrow>
                    <Typography
                      component="span"
                      noWrap
                      sx={{
                        minWidth: 0,
                        fontSize: 14,
                        color: currentLink ? '#1340FF' : 'text.disabled',
                      }}
                    >
                      {currentLink || 'Enter profile link'}
                    </Typography>
                  </Tooltip>
                </Stack>
              );
            },
            MenuProps: {
              ...selectMenuProps,
              anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
              transformOrigin: { vertical: 'top', horizontal: 'left' },
              PaperProps: {
                sx: {
                  ...linkMenuSx,
                  width: 'max-content',
                  minWidth: 240,
                  maxWidth: 'calc(100vw - 32px)',
                },
              },
              MenuListProps: { sx: { maxWidth: 'calc(100vw - 32px)' } },
            },
          }}
          sx={{
            ...FIELD_SX,
            '& .MuiFormHelperText-root': { ml: 0, mt: '4px' },
          }}
        >
          {PLATFORM_LIST.map((option) => {
            const storedLink = getStoredProfileLink(row.creator, option.value);
            return (
              <MenuItem
                key={option.value}
                value={option.value}
                aria-label={`${option.label} ${storedLink || 'Enter profile link'}`}
              >
                <ProfileSourceOption creator={row.creator} option={option} />
              </MenuItem>
            );
          })}
        </TextField>
      )}
    </Box>
  );
}

ProfileLinkField.propTypes = {
  row: PropTypes.object.isRequired,
  onSourceChange: PropTypes.func.isRequired,
  onManualLinkInput: PropTypes.func.isRequired,
};
