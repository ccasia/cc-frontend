import PropTypes from 'prop-types';

import { Box, Menu, Checkbox, MenuItem, ListItemText } from '@mui/material';

import { StatusChip } from 'src/components/status-chip';

import SquareCheckIcon from './square-check-icon';

const BLUE = '#1340FF';
const BORDER = '#E7E7E7';
const NOT_SET = 'NOT_SET';

export default function SheetFilterMenu({
  anchorEl,
  choices,
  chips,
  selected,
  onToggle,
  onClear,
  onClose,
}) {
  return (
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={onClose}
      slotProps={{ paper: { sx: { maxHeight: 420, minWidth: 200 } } }}
    >
      {[
        ...choices.map((choice) => (
          <MenuItem key={choice.value} dense onClick={() => onToggle(choice.value)}>
            <Checkbox
              size="small"
              checked={selected.includes(choice.value)}
              icon={<SquareCheckIcon />}
              checkedIcon={<SquareCheckIcon checked />}
              sx={{ p: 0.5, mr: 1 }}
            />
            {chips ? (
              <StatusChip color={choice.color} empty={choice.value === NOT_SET}>
                {choice.label}
              </StatusChip>
            ) : (
              <>
                <Box
                  component="span"
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: choice.color,
                    mr: 1,
                    flexShrink: 0,
                  }}
                />
                <ListItemText primary={choice.label} primaryTypographyProps={{ fontSize: 13 }} />
              </>
            )}
          </MenuItem>
        )),
        <MenuItem
          key="clear"
          dense
          disabled={!selected.length}
          onClick={onClear}
          sx={{ borderTop: `1px solid ${BORDER}`, mt: 0.5, pt: 1, fontSize: 13, color: BLUE }}
        >
          Clear
        </MenuItem>,
      ]}
    </Menu>
  );
}

SheetFilterMenu.propTypes = {
  anchorEl: PropTypes.object,
  choices: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      color: PropTypes.string,
    })
  ).isRequired,
  chips: PropTypes.bool,
  selected: PropTypes.array.isRequired,
  onToggle: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
