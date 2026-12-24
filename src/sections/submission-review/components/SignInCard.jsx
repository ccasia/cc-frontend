import PropTypes from 'prop-types';

import { Grow, Paper, Popper, ClickAwayListener } from '@mui/material';

import SignInForm from './SignInForm';
import { cardPaperSx, cardPopperSx, transformOrigin, POPPER_MODIFIERS } from './review-card';

const TITLE_ID = 'review-sign-in-title';

export default function SignInCard({ anchorEl, onClose }) {
  const handleClickAway = (event) => {
    if (anchorEl?.contains(event.target)) return;
    onClose();
  };

  return (
    <Popper
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      placement="bottom-end"
      modifiers={POPPER_MODIFIERS}
      transition
      sx={cardPopperSx}
    >
      {({ TransitionProps, placement }) => (
        <Grow {...TransitionProps} style={{ transformOrigin: transformOrigin(placement) }}>
          <Paper
            role="dialog"
            aria-labelledby={TITLE_ID}
            elevation={0}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.stopPropagation();
              onClose();
            }}
            sx={{ ...cardPaperSx, overflow: 'hidden' }}
          >
            <ClickAwayListener onClickAway={handleClickAway}>
              <div>
                <SignInForm titleId={TITLE_ID} onSignedIn={onClose} onClose={onClose} />
              </div>
            </ClickAwayListener>
          </Paper>
        </Grow>
      )}
    </Popper>
  );
}

SignInCard.propTypes = {
  anchorEl: PropTypes.object,
  onClose: PropTypes.func.isRequired,
};
