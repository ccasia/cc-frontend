import PropTypes from 'prop-types';

import { Box, Stack, Avatar, TableRow, TableCell, Typography } from '@mui/material';

// ----------------------------------------------------------------------
// Shared look for the client detail page: quiet white cards on a light grey page, small
// uppercase section labels, soft status pills.

export const UI = {
  page: '#F7F7F5',
  card: '#FFFFFF',
  border: '#EBEBEB',
  ink: '#221F20',
  text: '#3D3952',
  muted: '#8E8E93',
  brand: '#1340FF',
  brandDark: '#102387',
  warn: '#B7791F',
  warnBg: '#FDF3E7',
  warnBorder: '#F3DEC4',
};

export const PILL_TONES = {
  success: { color: '#1F7A4A', bgcolor: '#E8F5EC' },
  warning: { color: '#9A6212', bgcolor: '#FBF0DF' },
  danger: { color: '#B42318', bgcolor: '#FDECEA' },
  info: { color: '#1340FF', bgcolor: '#EEF2FF' },
  default: { color: '#636366', bgcolor: '#F2F2F4' },
};

/** Table cell text. */
export const rowTextSx = { fontSize: 14, fontWeight: 400, color: '#3A3A3C' };

/** The one thing per row that should stand out (package name, person name). */
export const primaryTextSx = { fontSize: 14, fontWeight: 600, color: '#221F20' };

export function Pill({ tone = 'default', dot = false, children, sx }) {
  const colors = PILL_TONES[tone] || PILL_TONES.default;
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.25,
        borderRadius: 10,
        fontSize: 12.5,
        fontWeight: 500,
        lineHeight: '20px',
        whiteSpace: 'nowrap',
        ...colors,
        ...sx,
      }}
    >
      {dot && (
        <Box
          component="span"
          sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor' }}
        />
      )}
      {children}
    </Box>
  );
}

Pill.propTypes = {
  tone: PropTypes.oneOf(Object.keys(PILL_TONES)),
  dot: PropTypes.bool,
  children: PropTypes.node,
  sx: PropTypes.object,
};

export const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';

export function InitialsAvatar({ name, src, size = 32 }) {
  return (
    <Avatar
      src={src || undefined}
      alt={name}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        fontWeight: 500,
        color: '#636366',
        bgcolor: '#F2F2F4',
        border: `1px solid ${UI.border}`,
      }}
    >
      {initialsOf(name)}
    </Avatar>
  );
}

InitialsAvatar.propTypes = {
  name: PropTypes.string,
  src: PropTypes.string,
  size: PropTypes.number,
};

/** Avatar, name and a muted second line. */
export function PersonCell({ name, secondary, src }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ minWidth: 0 }}>
      <InitialsAvatar name={name} src={src} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={primaryTextSx} noWrap>
          {name || '—'}
        </Typography>
        {secondary && (
          <Typography variant="caption" sx={{ color: UI.muted, display: 'block' }} noWrap>
            {secondary}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

PersonCell.propTypes = {
  name: PropTypes.string,
  secondary: PropTypes.node,
  src: PropTypes.string,
};

export const SectionLabel = ({ children, sx }) => (
  <Typography
    sx={{
      fontSize: 12,
      fontWeight: 500,
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      color: UI.muted,
      ...sx,
    }}
  >
    {children}
  </Typography>
);

SectionLabel.propTypes = {
  children: PropTypes.node,
  sx: PropTypes.object,
};

// Card look shared with the campaign overview's Credits Tracking card
export const PANEL_BORDER = '#e0e0e0';

export const panelSx = {
  bgcolor: UI.card,
  border: `1px solid ${PANEL_BORDER}`,
  borderRadius: 2,
  overflow: 'hidden',
};

/** Inset body of a panel: rows and their dividers stop short of the card edges. */
export const panelBodySx = { px: 3 };

/** Card header: uppercase title on the left, actions on the right, full-width rule below. */
export function PanelHeader({ title, children }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={1.5}
      sx={{ px: 2.5, py: 1.25, minHeight: 56, borderBottom: `1px solid ${PANEL_BORDER}` }}
    >
      <Typography sx={{ color: UI.ink, fontWeight: 600, fontSize: '0.8rem' }}>
        {String(title).toUpperCase()}
      </Typography>
      {children && (
        <Stack direction="row" spacing={1} alignItems="center">
          {children}
        </Stack>
      )}
    </Stack>
  );
}

PanelHeader.propTypes = {
  title: PropTypes.node,
  children: PropTypes.node,
};

/** Label/value row inside a panel body, like "Campaign Credits ... 15 UGC Credits". */
export function PanelRow({ label, children, last = false }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={2}
      sx={{ py: 1.75, ...(!last && { borderBottom: `1px solid ${UI.border}` }) }}
    >
      <Typography sx={{ fontSize: 14, fontWeight: 500, color: '#636366', flexShrink: 0 }}>
        {label}
      </Typography>
      <Box sx={{ ...primaryTextSx, textAlign: 'right', minWidth: 0 }}>{children}</Box>
    </Stack>
  );
}

PanelRow.propTypes = {
  label: PropTypes.node,
  children: PropTypes.node,
  last: PropTypes.bool,
};

/** Table look for a table placed inside panelBodySx: inset rows, no rule under the last one. */
export const tableSx = {
  '& .MuiTableCell-root:first-of-type': { pl: 0 },
  '& .MuiTableCell-root:last-of-type': { pr: 0 },
  '& .MuiTableCell-head': {
    fontSize: 11.5,
    fontWeight: 600,
    textTransform: 'uppercase',
    color: UI.muted,
    bgcolor: UI.card,
    pt: 2,
    pb: 1.25,
    borderBottom: `1px solid ${UI.border}`,
    whiteSpace: 'nowrap',
  },
  '& .MuiTableCell-body': {
    py: 1.5,
    borderBottom: `1px solid ${UI.border}`,
    ...rowTextSx,
  },
  '& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-body': {
    borderBottom: 'none',
  },
};

/** One full-width row for empty states inside a table. */
export function EmptyRow({ colSpan, children }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} sx={{ py: 5, textAlign: 'center' }}>
        <Typography variant="body2" sx={{ color: UI.muted }}>
          {children}
        </Typography>
      </TableCell>
    </TableRow>
  );
}

EmptyRow.propTypes = {
  colSpan: PropTypes.number,
  children: PropTypes.node,
};

/** Footer strip under a list: summary on the left, actions on the right. */
export function PanelFooter({ summary, children }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={2}
      sx={{ px: 3, py: 1.5, minHeight: 52, borderTop: `1px solid ${UI.border}` }}
    >
      <Typography variant="body2" sx={{ color: UI.muted }}>
        {summary}
      </Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        {children}
      </Stack>
    </Stack>
  );
}

PanelFooter.propTypes = {
  summary: PropTypes.node,
  children: PropTypes.node,
};

export const linkButtonSx = {
  p: 0,
  minWidth: 0,
  fontSize: 14,
  fontWeight: 500,
  color: UI.brand,
  textTransform: 'none',
  '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' },
};

// White 3D button used across the app ("Edit Details"): light border, thicker bottom edge,
// presses down on click.
/** Page header size. */
export const outlineButtonSx = {
  height: 36,
  px: 1.75,
  py: 0,
  fontSize: 14,
  fontWeight: 600,
  color: UI.ink,
  bgcolor: '#fff',
  // A real bottom border (not an inset shadow) so the label centres on the button face
  border: '1px solid #E7E7E7',
  borderBottom: '3px solid #E7E7E7',
  borderRadius: '8px',
  boxShadow: 'none',
  textTransform: 'none',
  whiteSpace: 'nowrap',
  transition: 'transform 0.1s ease, background-color 0.15s ease',
  '& .MuiButton-startIcon': { mr: 0.75 },
  '&:hover': {
    bgcolor: '#FAFAFA',
    boxShadow: 'none',
    border: '1px solid #E7E7E7',
    borderBottom: '3px solid #E7E7E7',
  },
  '&:active': { transform: 'translateY(1px)' },
  '&.Mui-disabled': {
    color: '#B0B0B5',
    bgcolor: '#fff',
    border: '1px solid #E7E7E7',
    borderBottom: '3px solid #E7E7E7',
  },
};

/** Same button, smaller: for buttons inside cards (card headers, table rows, the save bar). */
export const smallButtonSx = {
  ...outlineButtonSx,
  height: 32,
  px: 1.5,
  fontSize: 13,
  '& .MuiButton-startIcon': { mr: 0.5, '& svg': { width: 14, height: 14 } },
};
