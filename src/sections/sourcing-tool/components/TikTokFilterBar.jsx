import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import {
  Box,
  Stack,
  Select,
  MenuItem,
  TextField,
  InputLabel,
  FormControl,
  Autocomplete,
  InputAdornment,
} from '@mui/material';

import { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import {
  ONYX,
  INPUT_SX,
  BORDER_GREY,
  TT_SORT_OPTIONS,
  FOLLOWER_BUCKETS,
  PLACEHOLDER_GREY,
  TT_CREATOR_FLAGS,
  TT_FOLLOWER_AGES,
  TT_GENDER_RATIOS,
  TT_COUNTRY_OPTIONS,
} from '../constants';

const DEBOUNCE_MS = 600;

const selectSx = { ...INPUT_SX, '& .MuiSelect-select': { fontSize: 14, color: ONYX } };

const autocompleteSx = {
  '& .MuiOutlinedInput-root': {
    minHeight: 48,
    bgcolor: '#FFFFFF',
    borderRadius: '8px',
    fontSize: 14,
    '& fieldset': { borderColor: BORDER_GREY },
    '&:hover fieldset': { borderColor: BORDER_GREY },
    '&.Mui-focused fieldset': { borderColor: ONYX, borderWidth: 1 },
  },
  '& .MuiInputBase-input::placeholder': { color: PLACEHOLDER_GREY, opacity: 1 },
};

const numberFieldProps = { sx: INPUT_SX, inputProps: { min: 0 } };

// Typed fields only commit after the admin stops typing: every committed
// change is a new search, and each search spends TikTok quota.
const useDebounced = (value, onCommit) => {
  useEffect(() => {
    const handle = setTimeout(() => onCommit(value), DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
};

const SimpleSelect = ({ label, value, options, onChange, anyLabel = 'Any' }) => (
  <FormControl size="small">
    <InputLabel>{label}</InputLabel>
    <Select
      label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      sx={selectSx}
    >
      {anyLabel && <MenuItem value="">{anyLabel}</MenuItem>}
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </Select>
  </FormControl>
);

SimpleSelect.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  options: PropTypes.array.isRequired,
  onChange: PropTypes.func.isRequired,
  anyLabel: PropTypes.string,
};

/**
 * Filters for TikTok One's Discover API. A handle lookup is exclusive with the
 * rest (it hits the public profile endpoint instead), like Instagram's username mode.
 */
export default function TikTokFilterBar({ filters, onChange }) {
  const [draft, setDraft] = useState({
    keyword: filters.keyword,
    handle: filters.handle,
    minEngagementRate: filters.minEngagementRate,
    minMedianViews: filters.minMedianViews,
    maxCreatorPrice: filters.maxCreatorPrice,
  });

  const { data: labels } = useSWR(endpoints.sourcing.tiktokLabels, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const contentLabels = labels?.contentLabels || [];

  // onChange is a state setter: updaters keep a select picked mid-debounce.
  useDebounced(draft, (next) =>
    onChange((prev) =>
      Object.keys(next).some((key) => (prev[key] ?? '') !== (next[key] ?? ''))
        ? { ...prev, ...next }
        : prev
    )
  );

  const setDraftKey = (key) => (event) =>
    setDraft((prev) => ({ ...prev, [key]: event.target.value }));
  const set = (key) => (value) => onChange((prev) => ({ ...prev, [key]: value }));

  const handleMode = Boolean(draft.handle.trim());
  const selectedRegion = TT_COUNTRY_OPTIONS.find((o) =>
    filters.countries.includes(o.value)
  )?.region;

  return (
    <Stack spacing="12px">
      <Stack direction={{ xs: 'column', md: 'row' }} spacing="12px">
        <TextField
          fullWidth
          placeholder="Search keywords: skincare, food, gaming..."
          value={draft.keyword}
          disabled={handleMode}
          onChange={setDraftKey('keyword')}
          InputProps={{
            sx: INPUT_SX,
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="eva:search-fill" sx={{ color: PLACEHOLDER_GREY }} />
              </InputAdornment>
            ),
          }}
        />
        <TextField
          fullWidth
          placeholder="Exact TikTok handle"
          value={draft.handle}
          onChange={setDraftKey('handle')}
          InputProps={{
            sx: INPUT_SX,
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="mdi:at" sx={{ color: PLACEHOLDER_GREY }} />
              </InputAdornment>
            ),
          }}
          helperText={
            handleMode
              ? 'Handle lookup ignores other filters and uses 2 calls (profile + videos)'
              : undefined
          }
        />
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gap: '12px',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(6, 1fr)' },
          opacity: handleMode ? 0.5 : 1,
          pointerEvents: handleMode ? 'none' : 'auto',
        }}
      >
        <Autocomplete
          multiple
          size="small"
          disableClearable
          options={TT_COUNTRY_OPTIONS}
          getOptionLabel={(option) => option.label}
          getOptionDisabled={(option) =>
            Boolean(selectedRegion) && option.region !== selectedRegion
          }
          value={TT_COUNTRY_OPTIONS.filter((o) => filters.countries.includes(o.value))}
          onChange={(_, selected) => {
            if (selected.length) set('countries')(selected.map((o) => o.value));
          }}
          renderInput={(params) => <TextField {...params} placeholder="Creator country" />}
          sx={{ ...autocompleteSx, gridColumn: 'span 2' }}
        />

        <SimpleSelect
          label="Min followers"
          value={filters.minFollowers}
          options={FOLLOWER_BUCKETS.slice(1, -1)}
          onChange={set('minFollowers')}
        />
        <SimpleSelect
          label="Max followers"
          value={filters.maxFollowers}
          options={FOLLOWER_BUCKETS.slice(1)}
          onChange={set('maxFollowers')}
        />

        <TextField
          size="small"
          type="number"
          label="Min engagement %"
          value={draft.minEngagementRate}
          onChange={setDraftKey('minEngagementRate')}
          InputProps={numberFieldProps}
        />
        <TextField
          size="small"
          type="number"
          label="Min median views"
          value={draft.minMedianViews}
          onChange={setDraftKey('minMedianViews')}
          InputProps={numberFieldProps}
        />

        <Autocomplete
          multiple
          size="small"
          options={contentLabels}
          getOptionLabel={(option) => option.label_name}
          isOptionEqualToValue={(option, value) => option.label_id === value.label_id}
          value={contentLabels.filter((o) => filters.contentLabelIds.includes(o.label_id))}
          onChange={(_, selected) => set('contentLabelIds')(selected.map((o) => o.label_id))}
          renderInput={(params) => <TextField {...params} placeholder="Content categories" />}
          sx={{ ...autocompleteSx, gridColumn: 'span 2' }}
        />

        <TextField
          size="small"
          type="number"
          label="Max price (USD)"
          value={draft.maxCreatorPrice}
          onChange={setDraftKey('maxCreatorPrice')}
          InputProps={numberFieldProps}
        />
        <SimpleSelect
          label="Audience age"
          value={filters.followerAge}
          options={TT_FOLLOWER_AGES}
          onChange={set('followerAge')}
        />
        <SimpleSelect
          label="Audience gender"
          value={filters.followerGenderRatio}
          options={TT_GENDER_RATIOS}
          onChange={set('followerGenderRatio')}
        />
        <SimpleSelect
          label="Sort by"
          value={filters.sortField}
          options={TT_SORT_OPTIONS}
          onChange={set('sortField')}
          anyLabel=""
        />

        <Autocomplete
          multiple
          size="small"
          options={TT_CREATOR_FLAGS}
          getOptionLabel={(option) => option.label}
          value={TT_CREATOR_FLAGS.filter((o) => filters.flags.includes(o.value))}
          onChange={(_, selected) => set('flags')(selected.map((o) => o.value))}
          renderInput={(params) => <TextField {...params} placeholder="Commercial readiness" />}
          sx={{ ...autocompleteSx, gridColumn: { xs: 'span 2', md: 'span 6' } }}
        />
      </Box>
    </Stack>
  );
}

TikTokFilterBar.propTypes = {
  filters: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};
