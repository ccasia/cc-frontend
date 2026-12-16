import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useMemo, useState } from 'react';

import {
  Box,
  Stack,
  Dialog,
  Button,
  Tooltip,
  Divider,
  Popover,
  TextField,
  IconButton,
  ButtonBase,
  Typography,
  DialogContent,
  DialogActions,
} from '@mui/material';

import Iconify from 'src/components/iconify';
import { StatusChip } from 'src/components/status-chip';

import MultiSelectValue from './custom-columns/MultiSelectValue';
import { OPTION_COLORS, SUBMISSION_ITEM_META, SUBMISSION_TYPE_LABEL } from './config';
import {
  whiteFieldSx,
  modalPaperProps,
  primaryButtonSx,
  secondaryButtonSx,
  PlatformModalTitle,
} from './platform-modal';

const errorMessage = (error, fallback) => error?.response?.data?.message || fallback;

const footerLinkSx = {
  justifyContent: 'flex-start',
  px: 1.5,
  py: 0.5,
  fontSize: 12.5,
  color: '#636366',
  borderRadius: 1,
  '&:hover': { bgcolor: '#F5F5F5', color: '#231F20' },
};

export function SheetOptionCell({ label, values, options, limit, canEdit, onChange, onManage }) {
  const field = useMemo(
    () => ({
      name: label,
      options: { choices: options.map((o) => ({ id: o.id, label: o.label, color: o.color })) },
    }),
    [label, options]
  );

  return (
    <MultiSelectValue
      field={field}
      value={values.map((o) => o.id)}
      disabled={!canEdit}
      dense
      limit={limit}
      onSave={(ids) => onChange(ids || [])}
      addLabel={
        <StatusChip empty>
          {options.length ? 'Not set' : 'Add options'}
          <Iconify icon="solar:alt-arrow-down-linear" width={14} sx={{ flexShrink: 0 }} />
        </StatusChip>
      }
      footer={(close) => (
        <>
          <Divider sx={{ my: 0.25 }} />
          <ButtonBase
            sx={footerLinkSx}
            onClick={() => {
              close();
              onManage();
            }}
          >
            Manage options…
          </ButtonBase>
        </>
      )}
    />
  );
}

SheetOptionCell.propTypes = {
  label: PropTypes.string.isRequired,
  values: PropTypes.array.isRequired,
  options: PropTypes.array.isRequired,
  limit: PropTypes.number,
  canEdit: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  onManage: PropTypes.func.isRequired,
};

// ----------------------------------------------------------------------

function ColorPicker({ value, onChange }) {
  const [anchorEl, setAnchorEl] = useState(null);

  return (
    <>
      <ButtonBase
        aria-label="Change color"
        onClick={(e) => setAnchorEl(e.currentTarget)}
        sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: value, flexShrink: 0 }}
      />
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: { sx: { p: 1, display: 'flex', gap: 0.75, flexWrap: 'wrap', width: 168 } },
        }}
      >
        {OPTION_COLORS.map((color) => (
          <ButtonBase
            key={color}
            aria-label={color}
            onClick={() => {
              setAnchorEl(null);
              onChange(color);
            }}
            sx={{
              width: 22,
              height: 22,
              borderRadius: '50%',
              bgcolor: color,
              boxShadow: color === value ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${color}` : 'none',
            }}
          />
        ))}
      </Popover>
    </>
  );
}

ColorPicker.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired };

function OptionRow({ option, onUpdate, onDelete }) {
  const [label, setLabel] = useState(option.label);

  const saveLabel = () => {
    const next = label.trim();
    if (!next || next === option.label) {
      setLabel(option.label);
      return;
    }
    onUpdate(option.id, { label: next }).catch(() => setLabel(option.label));
  };

  return (
    <Stack direction="row" alignItems="center" spacing={1.25}>
      <ColorPicker value={option.color} onChange={(color) => onUpdate(option.id, { color })} />
      <TextField
        size="small"
        fullWidth
        value={label}
        inputProps={{ maxLength: 50 }}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={saveLabel}
        onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
        sx={whiteFieldSx}
      />
      <IconButton aria-label={`Delete ${option.label}`} onClick={() => onDelete(option)}>
        <Iconify icon="solar:trash-bin-trash-linear" width={18} />
      </IconButton>
    </Stack>
  );
}

OptionRow.propTypes = {
  option: PropTypes.object.isRequired,
  onUpdate: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

/** Add, rename, recolor or delete the options of one column for this campaign. */
export function ManageOptionsDialog({ column, options, onClose, onCreate, onUpdate, onDelete }) {
  const { enqueueSnackbar } = useSnackbar();
  const [label, setLabel] = useState('');
  const [color, setColor] = useState(OPTION_COLORS[options.length % OPTION_COLORS.length]);
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    const next = label.trim();
    if (!next) return;
    setSaving(true);
    try {
      await onCreate(column.sheetColumn, next, color);
      setLabel('');
      setColor(OPTION_COLORS[(options.length + 1) % OPTION_COLORS.length]);
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Failed to add option'), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (optionId, changes) => {
    try {
      await onUpdate(optionId, changes);
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Failed to update option'), { variant: 'error' });
      throw error;
    }
  };

  const handleDelete = async (option) => {
    try {
      await onDelete(option.id);
      enqueueSnackbar(`Deleted "${option.label}" and cleared it from creators`, {
        variant: 'success',
      });
    } catch (error) {
      enqueueSnackbar(errorMessage(error, 'Failed to delete option'), { variant: 'error' });
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" PaperProps={modalPaperProps}>
      <PlatformModalTitle onClose={onClose}>{column.label} Options</PlatformModalTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Typography sx={{ fontSize: 14, color: '#636366', mb: 2 }}>
          Options for this campaign only. Deleting one clears it from every creator.
        </Typography>

        <Stack spacing={1.25}>
          {options.map((option) => (
            <OptionRow
              key={option.id}
              option={option}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
          {!options.length && (
            <Typography sx={{ fontSize: 13, color: '#8E8E93' }}>No options yet.</Typography>
          )}
        </Stack>

        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 2.5 }}>
          <ColorPicker value={color} onChange={setColor} />
          <TextField
            size="small"
            fullWidth
            placeholder={`New ${column.label.toLowerCase()} option`}
            value={label}
            inputProps={{ maxLength: 50 }}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            sx={whiteFieldSx}
          />
          <Button
            variant="contained"
            onClick={handleAdd}
            disabled={!label.trim() || saving}
            sx={{ ...primaryButtonSx, height: 40, px: 2.5, flexShrink: 0 }}
          >
            Add
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, pt: 2 }}>
        <Button onClick={onClose} sx={secondaryButtonSx}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ManageOptionsDialog.propTypes = {
  column: PropTypes.object.isRequired,
  options: PropTypes.array.isRequired,
  onClose: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
  onUpdate: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

// ----------------------------------------------------------------------

/** Read-only derived status chip (submission / receipt). */
export function DerivedStatusChip({ meta }) {
  if (!meta) return <Typography sx={{ fontSize: 13, color: '#C7C7CC' }}>–</Typography>;
  return <StatusChip color={meta.color}>{meta.label}</StatusChip>;
}

DerivedStatusChip.propTypes = { meta: PropTypes.object };

export function labelSubmissionItems(items = []) {
  const totals = {};
  items.forEach((item) => {
    totals[item.type] = (totals[item.type] ?? 0) + 1;
  });
  const seen = {};
  return items.map((item) => {
    seen[item.type] = (seen[item.type] ?? 0) + 1;
    const name = SUBMISSION_TYPE_LABEL[item.type] ?? SUBMISSION_TYPE_LABEL.OTHER;
    const meta = SUBMISSION_ITEM_META[item.stage];
    return {
      name: totals[item.type] > 1 ? `${name} ${seen[item.type]}` : name,
      meta,
    };
  });
}

export function SubmissionChips({ submission }) {
  const items = labelSubmissionItems(submission?.items);
  if (!items.length) return <Typography sx={{ fontSize: 13, color: '#C7C7CC' }}>–</Typography>;
  return (
    <Stack direction="row" gap={0.5} sx={{ overflow: 'hidden' }}>
      {items.map((item, index) => (
        <Tooltip key={index} title={item.name} arrow>
          <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0 }}>
            <StatusChip color={item.meta?.color}>{item.meta?.label}</StatusChip>
          </Box>
        </Tooltip>
      ))}
    </Stack>
  );
}

SubmissionChips.propTypes = { submission: PropTypes.object };
