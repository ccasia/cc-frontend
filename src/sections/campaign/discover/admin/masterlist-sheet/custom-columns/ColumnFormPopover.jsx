import PropTypes from 'prop-types';

import { Popover, Typography } from '@mui/material';

import ColumnForm from './ColumnForm';

const WIDTH = 340;
const GAP = 8;

/** Opens on whichever side of `anchorEl` has room for the form. */
const sideOf = (anchorEl) => {
  if (!anchorEl) return 'right';
  const rect = anchorEl.getBoundingClientRect();
  return window.innerWidth - rect.right >= WIDTH + GAP * 2 ? 'right' : 'left';
};

/**
 * The column form beside the sheet's Columns menu (`anchorEl` is the menu), so the column list
 * stays in view: creating a custom column, or editing one (`field` set).
 */
export default function ColumnFormPopover({
  anchorEl,
  field,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  clientToggle,
}) {
  const open = Boolean(anchorEl);
  const side = sideOf(anchorEl);
  const toRight = side === 'right';

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'top', horizontal: toRight ? 'right' : 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: toRight ? 'left' : 'right' }}
      // Clicks inside are portalled but still bubble through React to the sheet.
      onClick={(e) => e.stopPropagation()}
      slotProps={{
        paper: {
          sx: {
            width: WIDTH,
            maxHeight: `calc(100vh - ${GAP * 4}px)`,
            overflowY: 'auto',
            p: 2.25,
            ...(toRight ? { ml: `${GAP}px` } : { ml: `-${GAP}px` }),
            borderRadius: 1.5,
            boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.14)',
          },
        },
      }}
    >
      <Typography sx={{ fontSize: 15, fontWeight: 600, color: '#231F20', mb: 2 }}>
        {field ? 'Edit column' : 'Add a column'}
      </Typography>
      {/* Remounted per open, so the form starts from the column being edited. */}
      {open && (
        <ColumnForm
          key={field?.id ?? 'new'}
          field={field}
          onCreate={onCreate}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onDone={onClose}
          clientToggle={clientToggle}
        />
      )}
    </Popover>
  );
}

ColumnFormPopover.propTypes = {
  /** What it opens beside (the Columns menu); null closes it. */
  anchorEl: PropTypes.object,
  /** Set to edit an existing column. */
  field: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
  onUpdate: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  /** Show "Show this column to the client" when creating. */
  clientToggle: PropTypes.bool,
};
