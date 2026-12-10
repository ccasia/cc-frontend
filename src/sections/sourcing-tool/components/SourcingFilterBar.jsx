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

import Iconify from 'src/components/iconify';

import {
  ONYX,
  GENDERS,
  INPUT_SX,
  AGE_BUCKETS,
  COUNTRY_OPTIONS,
  FOLLOWER_BUCKETS,
  PLACEHOLDER_GREY,
  INTEREST_CATEGORIES,
  POST_ACTIVITY_OPTIONS,
} from '../constants';

const DEBOUNCE_MS = 500;

// Shared look for the Select/Autocomplete controls: 48px white field with the
// grey hairline border, same as the discovery filter bar.
const selectSx = {
  ...INPUT_SX,
  '& .MuiSelect-select': { fontSize: 14, color: ONYX },
};

const autocompleteSx = {
  '& .MuiOutlinedInput-root': {
    minHeight: 48,
    bgcolor: '#FFFFFF',
    borderRadius: '8px',
    fontSize: 14,
    '& fieldset': { borderColor: '#EBEBEB' },
    '&:hover fieldset': { borderColor: '#EBEBEB' },
    '&.Mui-focused fieldset': { borderColor: ONYX, borderWidth: 1 },
  },
  '& .MuiInputBase-input::placeholder': { color: PLACEHOLDER_GREY, opacity: 1 },
};

/**
 * Filters for Meta's Creator Discovery API. Username lookup is exclusive with
 * the other filters (Meta rejects the combination), so when a username is
 * typed the rest of the bar is disabled.
 */
export default function SourcingFilterBar({ filters, onChange }) {
  const [keyword, setKeyword] = useState(filters.query || '');
  const [username, setUsername] = useState(filters.username || '');

  useEffect(() => {
    const handle = setTimeout(() => {
      if ((filters.query || '') !== keyword) onChange({ ...filters, query: keyword });
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if ((filters.username || '') !== username) onChange({ ...filters, username });
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  const usernameMode = Boolean(username.trim());

  const set = (key) => (event) => onChange({ ...filters, [key]: event.target.value });

  return (
    <Stack spacing="12px">
      <Stack direction={{ xs: 'column', md: 'row' }} spacing="12px">
        <TextField
          fullWidth
          placeholder="Search keywords: travel, beauty, food..."
          value={keyword}
          disabled={usernameMode}
          onChange={(event) => setKeyword(event.target.value)}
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
          placeholder="Exact Instagram username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          InputProps={{
            sx: INPUT_SX,
            startAdornment: (
              <InputAdornment position="start">
                <Iconify icon="mdi:at" sx={{ color: PLACEHOLDER_GREY }} />
              </InputAdornment>
            ),
          }}
          helperText={usernameMode ? 'Username lookup ignores all other filters' : undefined}
        />
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gap: '12px',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(6, 1fr)' },
          opacity: usernameMode ? 0.5 : 1,
          pointerEvents: usernameMode ? 'none' : 'auto',
        }}
      >
        <Autocomplete
          multiple
          size="small"
          options={COUNTRY_OPTIONS}
          getOptionLabel={(option) => option.label}
          value={COUNTRY_OPTIONS.filter((option) => (filters.countries || []).includes(option.value))}
          onChange={(_, selected) =>
            onChange({ ...filters, countries: selected.map((option) => option.value) })
          }
          renderInput={(params) => <TextField {...params} placeholder="Country" />}
          sx={{ ...autocompleteSx, gridColumn: { xs: 'span 2', md: 'span 2' } }}
        />

        <FormControl size="small">
          <InputLabel>Min followers</InputLabel>
          <Select label="Min followers" value={filters.minFollowers ?? ''} onChange={set('minFollowers')} sx={selectSx}>
            <MenuItem value="">Any</MenuItem>
            {FOLLOWER_BUCKETS.slice(0, -1).map((bucket) => (
              <MenuItem key={bucket.value} value={bucket.value}>
                {bucket.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small">
          <InputLabel>Max followers</InputLabel>
          <Select label="Max followers" value={filters.maxFollowers ?? ''} onChange={set('maxFollowers')} sx={selectSx}>
            <MenuItem value="">Any</MenuItem>
            {FOLLOWER_BUCKETS.slice(1).map((bucket) => (
              <MenuItem key={bucket.value} value={bucket.value}>
                {bucket.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small">
          <InputLabel>Age</InputLabel>
          <Select label="Age" value={filters.ageBucket || ''} onChange={set('ageBucket')} sx={selectSx}>
            <MenuItem value="">Any</MenuItem>
            {AGE_BUCKETS.map((bucket) => (
              <MenuItem key={bucket.value} value={bucket.value}>
                {bucket.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small">
          <InputLabel>Gender</InputLabel>
          <Select label="Gender" value={filters.gender || ''} onChange={set('gender')} sx={selectSx}>
            <MenuItem value="">Any</MenuItem>
            {GENDERS.map((gender) => (
              <MenuItem key={gender.value} value={gender.value}>
                {gender.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Autocomplete
          multiple
          size="small"
          options={INTEREST_CATEGORIES}
          getOptionLabel={(option) => option.label}
          value={INTEREST_CATEGORIES.filter((option) =>
            (filters.interests || []).includes(option.value)
          )}
          onChange={(_, selected) =>
            onChange({ ...filters, interests: selected.map((option) => option.value) })
          }
          renderInput={(params) => <TextField {...params} placeholder="Interests" />}
          sx={{ ...autocompleteSx, gridColumn: { xs: 'span 2', md: 'span 3' } }}
        />

        <FormControl size="small" sx={{ gridColumn: { xs: 'span 2', md: 'span 2' } }}>
          <InputLabel>Recent activity</InputLabel>
          <Select
            label="Recent activity"
            value={filters.latestPostActivity || ''}
            onChange={set('latestPostActivity')}
            sx={selectSx}
          >
            <MenuItem value="">Any</MenuItem>
            {POST_ACTIVITY_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
    </Stack>
  );
}

SourcingFilterBar.propTypes = {
  filters: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};
