import dayjs from 'dayjs';
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';

import { DateCalendar } from '@mui/x-date-pickers/DateCalendar';
import {
  Box,
  Link,
  Stack,
  Popover,
  Tooltip,
  Checkbox,
  TextField,
  ButtonBase,
  Typography,
  InputAdornment,
} from '@mui/material';

import { getCurrencyPrefix } from 'src/utils/currency';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import { StatusSelect } from 'src/components/status-chip';

import {
  VALUE_SX,
  EmptyValue,
  SMALL_SIZE,
  SMALL_HEIGHT,
  VALUE_PLAIN_SX,
  VALUE_MUTED_SX,
  CHIP_ROW_HEIGHT,
} from 'src/sections/campaign/discover/master-list-row-kit';

import MultiSelectValue from './MultiSelectValue';
import { countWords, isEmptyValue, choicesAsOptions, formatFieldValue } from './utils';

const CLEAR = '__clear__';

const POPOVER_PAPER_SX = {
  mt: 0.5,
  p: 1.5,
  bgcolor: 'white',
  boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
  borderRadius: 1.5,
};

// The value is the button: one click target that reads as the value at rest and as editable on
// hover or focus. Empty cells show a faint "Add" that turns blue on row hover, the same way the
// manual metrics pencil does, so it stays visible to keyboard and touch users.
const VALUE_BUTTON_SX = {
  justifyContent: 'flex-start',
  textAlign: 'left',
  maxWidth: '100%',
  minHeight: CHIP_ROW_HEIGHT,
  mx: -0.75,
  px: 0.75,
  borderRadius: '6px',
  transition: 'background-color 120ms ease',
  '&:hover': { bgcolor: '#F5F5F5' },
  '&.Mui-focusVisible': { boxShadow: 'inset 0 0 0 2px #1340FF' },
};

const ADD_SX = {
  gap: 0.25,
  fontSize: SMALL_SIZE,
  fontWeight: 600,
  lineHeight: `${SMALL_HEIGHT}px`,
  color: '#C7C7CC',
  '.MuiTableRow-hover:hover &': { color: '#1340FF' },
};

const ELLIPSIS_SX = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

function AddLabel() {
  return (
    <Stack direction="row" alignItems="center" sx={ADD_SX}>
      <Iconify icon="mingcute:add-line" width={12} />
      Add
    </Stack>
  );
}

// ----------------------------------------------------------------------

/** Popover editor for the text-like types. Enter saves (Cmd/Ctrl + Enter for long text). */
function TextValueEditor({ anchorEl, field, value, onClose, onSave }) {
  const isLong = field.type === 'LONG_TEXT';
  const isAmount = field.type === 'NUMBER' || field.type === 'CURRENCY';
  const [draft, setDraft] = useState(value === null || value === undefined ? '' : String(value));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (next) => {
    setSaving(true);
    setError('');
    try {
      await onSave(next);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') onClose();
    if (event.key !== 'Enter') return;
    if (isLong && !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    save(draft);
  };

  const currencyPrefix =
    field.type === 'CURRENCY'
      ? getCurrencyPrefix(field.options?.currency) || field.options?.currency
      : null;

  let helper = error;
  if (!helper && isLong) helper = `${countWords(draft)} words · Ctrl/⌘ + Enter to save`;
  if (!helper && field.type === 'URL') helper = 'Paste a link';

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      onClick={(e) => e.stopPropagation()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { sx: { ...POPOVER_PAPER_SX, width: isLong ? 460 : 300 } } }}
    >
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#636366', mb: 1 }}>
        {field.name}
      </Typography>
      <TextField
        autoFocus
        fullWidth
        size="small"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={(e) => !isLong && e.target.select()}
        multiline={isLong}
        minRows={isLong ? 8 : undefined}
        maxRows={isLong ? 18 : undefined}
        error={!!error}
        helperText={helper}
        inputProps={{ inputMode: isAmount ? 'decimal' : undefined }}
        InputProps={{
          startAdornment: currencyPrefix ? (
            <InputAdornment position="start">{currencyPrefix}</InputAdornment>
          ) : undefined,
        }}
        sx={{ '& .MuiInputBase-input': { fontSize: 14, lineHeight: 1.5 } }}
      />
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1.5 }}>
        {value !== null && value !== undefined && value !== '' && (
          <ButtonBase
            onClick={() => save(null)}
            disabled={saving}
            sx={{ fontSize: 12, fontWeight: 600, color: '#D4321C', borderRadius: 1, px: 0.5 }}
          >
            Clear
          </ButtonBase>
        )}
        <Box sx={{ flex: 1 }} />
        <CtaButton variant="white" size="small" onClick={onClose} disabled={saving}>
          Cancel
        </CtaButton>
        <CtaButton variant="blue" size="small" onClick={() => save(draft)} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </CtaButton>
      </Stack>
    </Popover>
  );
}

TextValueEditor.propTypes = {
  anchorEl: PropTypes.object,
  field: PropTypes.object.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};

/** Calendar popover. Picking a day saves; Clear empties the cell. */
function DateValueEditor({ anchorEl, value, onClose, onSave }) {
  const [error, setError] = useState('');

  const save = async (next) => {
    try {
      await onSave(next);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Popover
      open
      anchorEl={anchorEl}
      onClose={onClose}
      onClick={(e) => e.stopPropagation()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{ paper: { sx: { ...POPOVER_PAPER_SX, p: 0.5 } } }}
    >
      <DateCalendar
        value={value ? dayjs(value).toDate() : null}
        onChange={(date) => date && save(dayjs(date).format('YYYY-MM-DD'))}
      />
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.5, pb: 1 }}>
        {error && <Typography sx={{ fontSize: 12, color: '#D4321C' }}>{error}</Typography>}
        <Box sx={{ flex: 1 }} />
        {value && (
          <ButtonBase
            onClick={() => save(null)}
            sx={{ fontSize: 12, fontWeight: 600, color: '#D4321C', borderRadius: 1, px: 0.5 }}
          >
            Clear
          </ButtonBase>
        )}
        <ButtonBase
          onClick={() => save(dayjs().format('YYYY-MM-DD'))}
          sx={{ fontSize: 12, fontWeight: 600, color: '#1340FF', borderRadius: 1, px: 0.5 }}
        >
          Today
        </ButtonBase>
      </Stack>
    </Popover>
  );
}

DateValueEditor.propTypes = {
  anchorEl: PropTypes.object,
  value: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
};

// ----------------------------------------------------------------------

function ValueDisplay({ field, value, dense, full }) {
  const text = formatFieldValue(field, value);
  if (!text) return null;

  if (field.type === 'LONG_TEXT' && full) {
    return (
      <Typography sx={{ ...VALUE_PLAIN_SX, whiteSpace: 'pre-line', wordBreak: 'break-word' }}>
        {value}
      </Typography>
    );
  }

  if (field.type === 'LONG_TEXT' && dense) {
    const firstLine =
      String(value)
        .split('\n')
        .find((line) => line.trim()) || '';
    return (
      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0 }}>
        <Iconify
          icon="solar:document-text-linear"
          width={14}
          sx={{ color: '#8E8E93', flexShrink: 0 }}
        />
        <Typography sx={{ ...VALUE_PLAIN_SX, ...ELLIPSIS_SX }}>{firstLine}</Typography>
        <Typography sx={{ ...VALUE_MUTED_SX, flexShrink: 0 }}>· {countWords(value)}w</Typography>
      </Stack>
    );
  }

  if (field.type === 'LONG_TEXT') {
    const firstLine =
      String(value)
        .split('\n')
        .find((line) => line.trim()) || '';
    return (
      <Stack spacing={0} sx={{ minWidth: 0 }}>
        <Typography sx={{ ...VALUE_PLAIN_SX, ...ELLIPSIS_SX }}>{firstLine}</Typography>
        <Typography sx={VALUE_MUTED_SX}>{countWords(value)} words</Typography>
      </Stack>
    );
  }

  return (
    <Typography
      sx={{
        ...(field.type === 'TEXT' || field.type === 'URL' ? VALUE_PLAIN_SX : VALUE_SX),
        ...ELLIPSIS_SX,
      }}
    >
      {text}
    </Typography>
  );
}

ValueDisplay.propTypes = {
  dense: PropTypes.bool,
  full: PropTypes.bool,
  field: PropTypes.object.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.bool, PropTypes.array]),
};

/**
 * A custom-column value with the editor that suits its type. Clicks stop here, so they don't
 * open the row. `dense` keeps it to one line (table rows); `full` shows long text in full (side
 * panel). `onOpenLongText`, when set, replaces the long-text editor (the row opens the panel).
 */
export default function FieldValue({
  field,
  value,
  disabled,
  onSave,
  dense = false,
  full = false,
  onOpenLongText,
}) {
  const { enqueueSnackbar } = useSnackbar();
  const [anchorEl, setAnchorEl] = useState(null);
  const isEmpty = isEmptyValue(value);
  const text = formatFieldValue(field, value);

  // Chips and checkboxes save on click with no editor to show an error in.
  const saveWithToast = (next) =>
    onSave(next).catch((error) => {
      enqueueSnackbar(error.message, { variant: 'error' });
      throw error;
    });

  const open = (event) => {
    event.stopPropagation();
    if (field.type === 'LONG_TEXT' && onOpenLongText) {
      onOpenLongText();
      return;
    }
    if (!disabled) setAnchorEl(event.currentTarget);
  };
  const close = () => setAnchorEl(null);

  let body;
  if (field.type === 'MULTI_SELECT') {
    body = (
      <MultiSelectValue
        field={field}
        value={Array.isArray(value) ? value : []}
        disabled={disabled}
        dense={dense && !full}
        onSave={onSave}
        addLabel={<AddLabel />}
      />
    );
  } else if (field.type === 'SELECT') {
    const options = choicesAsOptions(field);
    body = (
      <StatusSelect
        value={value ?? null}
        options={
          isEmpty ? options : [...options, { value: CLEAR, label: 'Clear', color: '#8E8E93' }]
        }
        onChange={(next) => saveWithToast(next === CLEAR ? null : next)}
        disabled={disabled}
        placeholder={disabled ? '—' : 'Not set'}
      />
    );
  } else if (field.type === 'CHECKBOX') {
    body = (
      <Checkbox
        size="small"
        checked={!!value}
        disabled={disabled}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => saveWithToast(e.target.checked).catch(() => {})}
        inputProps={{ 'aria-label': field.name }}
        sx={{ p: 0.25, ml: -0.25, '&.Mui-checked': { color: '#1340FF' } }}
      />
    );
  } else if (disabled && field.type === 'LONG_TEXT' && !isEmpty && !full) {
    // Read-only long text (the client's list): the preview opens the full text.
    body = (
      <ButtonBase
        onClick={(event) => {
          event.stopPropagation();
          setAnchorEl(event.currentTarget);
        }}
        aria-label={`Read ${field.name}`}
        sx={VALUE_BUTTON_SX}
      >
        <ValueDisplay field={field} value={value} dense={dense} />
      </ButtonBase>
    );
  } else if (disabled && field.type === 'URL' && !isEmpty) {
    body = (
      <Link
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        underline="hover"
        onClick={(e) => e.stopPropagation()}
        sx={{ ...VALUE_PLAIN_SX, ...ELLIPSIS_SX, display: 'block', color: '#1340FF' }}
      >
        {text}
      </Link>
    );
  } else if (disabled) {
    body = isEmpty ? (
      <EmptyValue />
    ) : (
      <ValueDisplay field={field} value={value} dense={dense} full={full} />
    );
  } else {
    body = (
      <Stack
        direction="row"
        alignItems="center"
        spacing={0.5}
        sx={{ minWidth: 0, maxWidth: '100%' }}
      >
        <Tooltip
          title={field.type === 'LONG_TEXT' || isEmpty ? '' : text}
          arrow
          placement="top"
          enterDelay={500}
        >
          <ButtonBase onClick={open} aria-label={`Edit ${field.name}`} sx={VALUE_BUTTON_SX}>
            {isEmpty ? (
              <AddLabel />
            ) : (
              <ValueDisplay field={field} value={value} dense={dense} full={full} />
            )}
          </ButtonBase>
        </Tooltip>
        {field.type === 'URL' && !isEmpty && (
          <Tooltip title="Open link" arrow placement="top">
            <Link
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              sx={{ display: 'inline-flex', color: '#8E8E93', '&:hover': { color: '#1340FF' } }}
            >
              <Iconify icon="solar:square-arrow-right-up-linear" width={14} />
            </Link>
          </Tooltip>
        )}
      </Stack>
    );
  }

  return (
    <>
      {body}
      {anchorEl && !disabled && field.type === 'DATE' && (
        <DateValueEditor anchorEl={anchorEl} value={value} onClose={close} onSave={onSave} />
      )}
      {anchorEl && disabled && (
        <Popover
          open
          anchorEl={anchorEl}
          onClose={close}
          onClick={(e) => e.stopPropagation()}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          transformOrigin={{ vertical: 'top', horizontal: 'left' }}
          slotProps={{ paper: { sx: { ...POPOVER_PAPER_SX, width: 440, maxHeight: '60vh' } } }}
        >
          <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#636366', mb: 1 }}>
            {field.name}
          </Typography>
          <ValueDisplay field={field} value={value} full />
        </Popover>
      )}
      {anchorEl && !disabled && field.type !== 'DATE' && (
        <TextValueEditor
          anchorEl={anchorEl}
          field={field}
          value={value}
          onClose={close}
          onSave={onSave}
        />
      )}
    </>
  );
}

FieldValue.propTypes = {
  field: PropTypes.object.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number, PropTypes.bool, PropTypes.array]),
  disabled: PropTypes.bool,
  /** (value) => Promise; rejects with an Error whose message is shown in the editor. */
  onSave: PropTypes.func.isRequired,
  dense: PropTypes.bool,
  full: PropTypes.bool,
  onOpenLongText: PropTypes.func,
};
