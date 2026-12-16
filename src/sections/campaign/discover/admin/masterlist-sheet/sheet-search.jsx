import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { Box, TextField, IconButton, InputAdornment } from '@mui/material';

import Iconify from 'src/components/iconify';

const BORDER = '#E7E7E7';
const MUTED = '#8E8E93';
const SEARCH_DELAY_MS = 200;

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const FIND_SHORTCUT = IS_MAC ? '⌘F' : 'Ctrl+F';

export function useFindShortcut(inputRef) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f')
        return;
      const input = inputRef.current;
      if (!input || document.activeElement === input || e.target.closest?.('.MuiModal-root'))
        return;
      e.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputRef]);
}

export default function SheetSearch({
  onSearch,
  inputRef,
  initialValue = '',
  placeholder = 'Search',
  ariaLabel,
}) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    const timer = setTimeout(() => onSearch(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value, onSearch]);

  return (
    <TextField
      size="small"
      placeholder={placeholder}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      inputRef={inputRef}
      inputProps={{ 'aria-label': ariaLabel || placeholder }}
      sx={{ width: { xs: '100%', sm: 300 }, bgcolor: '#FFFFFF' }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Iconify icon="solar:magnifer-linear" width={18} sx={{ color: MUTED }} />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <IconButton
              size="small"
              aria-label="Clear search"
              onClick={() => setValue('')}
              sx={{ p: 0.25 }}
            >
              <Iconify icon="solar:close-circle-linear" width={16} />
            </IconButton>
          </InputAdornment>
        ) : (
          <InputAdornment position="end">
            <Box
              component="kbd"
              sx={{
                px: 0.5,
                borderRadius: 0.5,
                border: `1px solid ${BORDER}`,
                fontFamily: 'inherit',
                fontSize: 11,
                color: MUTED,
                lineHeight: 1.6,
              }}
            >
              {FIND_SHORTCUT}
            </Box>
          </InputAdornment>
        ),
      }}
    />
  );
}

SheetSearch.propTypes = {
  onSearch: PropTypes.func.isRequired,
  inputRef: PropTypes.object,
  initialValue: PropTypes.string,
  placeholder: PropTypes.string,
  ariaLabel: PropTypes.string,
};
