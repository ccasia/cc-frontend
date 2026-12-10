import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import ListSubheader from '@mui/material/ListSubheader';
import InputAdornment from '@mui/material/InputAdornment';

import Iconify from 'src/components/iconify';

const ITEM_SX = { fontSize: 13, minHeight: 32, py: 0.5, px: 1.25, gap: 1, borderRadius: 1, minWidth: 0 };

export const HEADER_SX = { ...ITEM_SX, fontWeight: 600, color: '#221F20' };

// Hairline above a row; a pseudo-element so the hover fill doesn't cover it
export const DIVIDER_ABOVE_SX = {
  position: 'relative',
  mt: 1,
  '&::before': {
    content: '""',
    position: 'absolute',
    top: -4,
    left: 4,
    right: 4,
    height: '1px',
    bgcolor: '#E5E5EA',
  },
};

export const SECTION_SX = { ...HEADER_SX, ...DIVIDER_ABOVE_SX };

export const CHILD_SX = { ...ITEM_SX, pl: 4, color: '#3A3A3C' };

export const ROW_SX = { ...ITEM_SX, color: '#3A3A3C' };

export const COUNT_SX = { ml: 'auto', fontSize: 11, fontWeight: 500, color: '#8E8E93' };

const VALUE_SX = { display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 };
const ELLIPSIS_SX = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };

// Menu row text that trims with "…" so the menu never outgrows its filter box
export function ItemText({ children }) {
  return (
    <Box component="span" sx={ELLIPSIS_SX}>
      {children}
    </Box>
  );
}

ItemText.propTypes = {
  children: PropTypes.node,
};

export function IconLabel({ icon, color, text }) {
  return (
    <Box sx={VALUE_SX}>
      <Iconify icon={icon} width={16} sx={{ color, flexShrink: 0 }} />
      <Box component="span" sx={ELLIPSIS_SX}>
        {text}
      </Box>
    </Box>
  );
}

IconLabel.propTypes = {
  icon: PropTypes.string,
  color: PropTypes.string,
  text: PropTypes.string,
};

export function PersonAvatar({ name, src, size = 20 }) {
  return (
    <Avatar
      src={src}
      alt={name}
      sx={{ width: size, height: size, fontSize: size / 2, fontWeight: 700, bgcolor: '#E5E5EA', color: '#636366', flexShrink: 0 }}
    >
      {name?.charAt(0)?.toUpperCase()}
    </Avatar>
  );
}

PersonAvatar.propTypes = {
  name: PropTypes.string,
  src: PropTypes.string,
  size: PropTypes.number,
};

// Sticky search row at the top of a menu. Select ignores clicks on a ListSubheader, and keys
// stop here so the menu's type-to-jump doesn't steal them (Escape still closes the menu).
function MenuSearch({ value, onChange, placeholder }) {
  return (
    <ListSubheader sx={{ px: 0.5, pt: 0.5, pb: 0.75, lineHeight: 'normal', bgcolor: '#FFFFFF' }}>
      <TextField
        autoFocus
        fullWidth
        size="small"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Iconify icon="eva:search-fill" width={16} sx={{ color: '#8E8E93' }} />
            </InputAdornment>
          ),
        }}
        sx={{
          '& .MuiOutlinedInput-root': { height: 34, fontSize: 13, borderRadius: 1, bgcolor: '#F7F7F8' },
          '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E7E7E9' },
        }}
      />
    </ListSubheader>
  );
}

MenuSearch.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
};

export function NoMatches() {
  return <Box sx={{ ...ITEM_SX, display: 'flex', alignItems: 'center', color: '#8E8E93' }}>No matches</Box>;
}

// Shared shell for the log filters: compact menu, blue outline when a filter is on.
// Pass onSearchChange to get a search box on top; it clears whenever the menu closes.
export default function FilterSelect({
  value,
  onChange,
  allLabel,
  allCount,
  renderValue,
  minWidth = 170,
  search,
  onSearchChange,
  searchPlaceholder = 'Search',
  children,
}) {
  const fieldRef = useRef(null);
  const [menuWidth, setMenuWidth] = useState();

  // Stop the press reaching the select so clearing doesn't also open the menu
  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const clear = (e) => {
    stop(e);
    onChange({ target: { value: '' } });
  };

  return (
    <TextField
      ref={fieldRef}
      select
      size="small"
      value={value}
      onChange={onChange}
      InputProps={{
        endAdornment: value ? (
          <InputAdornment position="end" sx={{ mr: 2.25 }}>
            <IconButton
              size="small"
              aria-label={`Clear filter, show ${allLabel.toLowerCase()}`}
              onMouseDown={stop}
              onClick={clear}
              sx={{
                p: 0.25,
                color: '#8E8E93',
                transition: 'color 150ms ease, background-color 150ms ease',
                '&:hover': { color: '#221F20', bgcolor: '#F2F2F4' },
              }}
            >
              <Iconify icon="mingcute:close-line" width={14} />
            </IconButton>
          </InputAdornment>
        ) : null,
      }}
      sx={{
        minWidth,
        '& .MuiOutlinedInput-root': {
          borderRadius: 1.5,
          bgcolor: '#FFFFFF',
          ...(value && { '& .MuiOutlinedInput-notchedOutline': { borderColor: '#1340FF' } }),
        },
      }}
      SelectProps={{
        displayEmpty: true,
        renderValue: (val) => (val ? renderValue(val) : allLabel),
        onOpen: () => setMenuWidth(fieldRef.current?.offsetWidth),
        onClose: () => onSearchChange?.(''),
        MenuProps: {
          autoFocus: !onSearchChange,
          PaperProps: {
            style: { width: menuWidth },
            sx: { maxHeight: 440, px: 0.5, '& .MuiMenu-list': { py: 0.5 } },
          },
        },
      }}
    >
      {onSearchChange && <MenuSearch value={search} onChange={onSearchChange} placeholder={searchPlaceholder} />}
      <MenuItem value="" sx={HEADER_SX}>
        {allLabel}
        {allCount != null && (
          <Box component="span" sx={COUNT_SX}>
            {allCount}
          </Box>
        )}
      </MenuItem>
      {children}
    </TextField>
  );
}

FilterSelect.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  allLabel: PropTypes.string.isRequired,
  allCount: PropTypes.number,
  renderValue: PropTypes.func.isRequired,
  minWidth: PropTypes.number,
  search: PropTypes.string,
  onSearchChange: PropTypes.func,
  searchPlaceholder: PropTypes.string,
  children: PropTypes.node,
};
