import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';

import { Box, Stack, Tooltip, Popover, ButtonBase, Typography } from '@mui/material';

import { useBlockSwipeBack } from 'src/hooks/use-block-swipe-back';

import Iconify from 'src/components/iconify';
import { StatusChip } from 'src/components/status-chip';

import { EmptyValue, CHIP_ROW_HEIGHT } from 'src/sections/campaign/discover/master-list-row-kit';

const POPOVER_PAPER_SX = {
  mt: 0.5,
  p: 1.25,
  minWidth: 220,
  bgcolor: 'white',
  boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
  borderRadius: 1.5,
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
};

// How many chips a one-line cell shows before "+N".
const DENSE_LIMIT = 2;

function Chips({ picked, dense, limit = DENSE_LIMIT }) {
  const shown = dense ? picked.slice(0, limit) : picked;
  const more = picked.length - shown.length;

  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.5}
      useFlexGap
      flexWrap={dense ? 'nowrap' : 'wrap'}
      sx={{ minWidth: 0, rowGap: 0.5 }}
    >
      {shown.map((choice) => (
        <StatusChip key={choice.id} color={choice.color} sx={{ flexShrink: 0 }}>
          {choice.label}
        </StatusChip>
      ))}
      {more > 0 && (
        <Tooltip
          title={picked
            .slice(limit)
            .map((c) => c.label)
            .join(', ')}
          arrow
        >
          <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#636366', flexShrink: 0 }}>
            +{more}
          </Typography>
        </Tooltip>
      )}
    </Stack>
  );
}

Chips.propTypes = {
  picked: PropTypes.array.isRequired,
  dense: PropTypes.bool,
  limit: PropTypes.number,
};

/**
 * A multi-select cell: the picked options as chips, and a popover to tick several. Each tick
 * saves straight away, like the single-select chip does.
 */
export default function MultiSelectValue({
  field,
  value,
  disabled,
  dense,
  onSave,
  addLabel,
  footer,
  limit,
}) {
  const { enqueueSnackbar } = useSnackbar();
  const [anchorEl, setAnchorEl] = useState(null);
  useBlockSwipeBack(Boolean(anchorEl));
  // What's ticked while a save is in flight, so the popover doesn't flicker back.
  const [pending, setPending] = useState(null);

  const choices = field.options?.choices || [];
  const current = pending ?? (Array.isArray(value) ? value : []);
  const picked = choices.filter((choice) => current.includes(choice.id));

  const save = async (next) => {
    setPending(next);
    try {
      await onSave(next.length ? next : null);
    } catch (error) {
      enqueueSnackbar(error.message, { variant: 'error' });
    } finally {
      setPending(null);
    }
  };

  const toggle = (id) =>
    save(
      // Kept in the options' order, as the server stores it.
      choices
        .map((choice) => choice.id)
        .filter((choiceId) =>
          choiceId === id ? !current.includes(id) : current.includes(choiceId)
        )
    );

  if (disabled)
    return picked.length ? <Chips picked={picked} dense={dense} limit={limit} /> : <EmptyValue />;

  return (
    <>
      <ButtonBase
        onClick={(event) => {
          event.stopPropagation();
          setAnchorEl(event.currentTarget);
        }}
        aria-label={`Edit ${field.name}`}
        aria-haspopup="listbox"
        sx={{
          justifyContent: 'flex-start',
          maxWidth: '100%',
          minHeight: CHIP_ROW_HEIGHT,
          mx: -0.75,
          px: 0.75,
          borderRadius: '6px',
          '&:hover': { bgcolor: '#F5F5F5' },
          '&.Mui-focusVisible': { boxShadow: 'inset 0 0 0 2px #1340FF' },
        }}
      >
        {picked.length ? <Chips picked={picked} dense={dense} limit={limit} /> : addLabel}
      </ButtonBase>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        // Portalled, but React still bubbles its clicks up to the table row.
        onClick={(e) => e.stopPropagation()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: POPOVER_PAPER_SX } }}
      >
        <Typography sx={{ fontSize: 12, fontWeight: 600, color: '#636366' }}>
          {field.name} · pick any
        </Typography>
        <Box
          role="listbox"
          aria-multiselectable
          aria-label={field.name}
          sx={{ display: 'contents' }}
        >
          {choices.map((choice) => {
            const on = current.includes(choice.id);
            return (
              <StatusChip
                key={choice.id}
                role="option"
                aria-selected={on}
                color={choice.color}
                onClick={() => toggle(choice.id)}
                sx={{
                  display: 'flex',
                  px: 1.5,
                  cursor: 'pointer',
                  transition: 'background-color 0.15s',
                  ...(on && { boxShadow: `0 0 0 2px ${choice.color}20` }),
                  '&:hover': { bgcolor: '#F5F5F5' },
                }}
              >
                <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
                  {choice.label}
                </Box>
                {on && (
                  <Iconify icon="eva:checkmark-fill" width={14} sx={{ ml: 1, flexShrink: 0 }} />
                )}
              </StatusChip>
            );
          })}
        </Box>
        {current.length > 0 && (
          <ButtonBase
            onClick={() => save([])}
            sx={{
              alignSelf: 'flex-start',
              fontSize: 12,
              fontWeight: 600,
              color: '#D4321C',
              px: 0.5,
              borderRadius: 1,
            }}
          >
            Clear all
          </ButtonBase>
        )}
        {footer?.(() => setAnchorEl(null))}
      </Popover>
    </>
  );
}

MultiSelectValue.propTypes = {
  field: PropTypes.object.isRequired,
  value: PropTypes.array,
  disabled: PropTypes.bool,
  dense: PropTypes.bool,
  /** (ids | null) => Promise; rejects with an Error. */
  onSave: PropTypes.func.isRequired,
  /** What an empty, editable cell shows. */
  addLabel: PropTypes.node,
  footer: PropTypes.func,
  limit: PropTypes.number,
};
