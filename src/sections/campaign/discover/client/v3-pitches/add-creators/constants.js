import { menuPaperSx } from 'src/sections/campaign/create/components/chip-select';
import { selectMenuProps } from 'src/sections/campaign/manage/details/components/select-menu-props';

export const FIELD_HEIGHT = 52;

export const ACTION_BUTTON_SX = {
  height: 44,
  minHeight: 44,
  width: { xs: '100%', sm: 'auto' },
  boxSizing: 'border-box',
  borderRadius: 1.15,
  borderStyle: 'solid',
  borderWidth: '1.5px',
  borderBottomWidth: '3px',
  whiteSpace: 'nowrap',
  flexShrink: 0,
  fontSize: '0.875rem',
  fontWeight: 600,
  px: 3,
  textTransform: 'none',
};

export const CHIP_HEIGHT = FIELD_HEIGHT - 18;

export const FIELD_SX = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#fff',
    height: FIELD_HEIGHT,
    minHeight: FIELD_HEIGHT,
    borderRadius: 1,
  },
  '& .MuiOutlinedInput-input': {
    height: '100%',
    boxSizing: 'border-box',
    paddingTop: 0,
    paddingBottom: 0,
  },
};

export const SCRAPE_FETCHING = ['VALIDATING', 'QUEUED', 'RUNNING', 'POLLING'];

export const SCRAPE_HINTS = {
  VALIDATING: 'Checking the link…',
  FAILED: 'Could not fetch. Enter the numbers by hand.',
};

export const OPTION_HEIGHT = 48;
export const OPTION_GAP = 4;
export const ITEM_SIZE = OPTION_HEIGHT + OPTION_GAP;

export const creatorPaperSx = {
  ...menuPaperSx,
  '& .MuiAutocomplete-listbox': { p: 0, maxHeight: 'none', overflow: 'visible' },
  '& .MuiAutocomplete-listbox .MuiAutocomplete-option': {
    ...menuPaperSx['& .MuiAutocomplete-listbox .MuiAutocomplete-option'],
    height: OPTION_HEIGHT,
    gap: 1.25,
  },
};

export const creatorAvatarSx = {
  width: 28,
  height: 28,
  flexShrink: 0,
  fontSize: 12,
  fontWeight: 600,
  bgcolor: '#EBEBEB',
  color: '#636366',
};

export const linkPaperSx = {
  ...menuPaperSx,
  '& .MuiAutocomplete-listbox .MuiAutocomplete-option': {
    ...menuPaperSx['& .MuiAutocomplete-listbox .MuiAutocomplete-option'],
    py: 0.75,
  },
  '& .MuiAutocomplete-listbox > li + li': { mt: 0.5 },
};

export const linkMenuSx = {
  ...selectMenuProps.PaperProps.sx,
  '& .MuiMenuItem-root': { ...selectMenuProps.PaperProps.sx['& .MuiMenuItem-root'], py: 0.75 },
};

export const ellipsisSx = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export const emailSx = {
  ...ellipsisSx,
  fontSize: 12,
  lineHeight: '16px',
  fontWeight: 400,
  color: '#8E8E93',
};

export const nonPlatformChipSx = {
  display: 'inline-block',
  mb: 1.5,
  px: 1,
  py: 0.25,
  borderRadius: 0.75,
  bgcolor: '#EBEBEB',
  color: '#636366',
  fontSize: 12,
  lineHeight: '16px',
  fontWeight: 600,
};

export const ROW_MOTION = {
  initial: { opacity: 0, height: 0, marginBottom: 0 },
  animate: {
    opacity: 1,
    height: 'auto',
    marginBottom: 16,
    transition: {
      height: { duration: 0.3, ease: 'easeOut' },
      opacity: { duration: 0.2, delay: 0.1 },
    },
  },
  exit: {
    opacity: 0,
    height: 0,
    marginBottom: 0,
    transition: {
      height: { duration: 0.25, ease: 'easeIn' },
      opacity: { duration: 0.15 },
    },
  },
};
