export const EDGE = 12;
export const CARD_WIDTH = 360;
export const ACCENT = '#1340FF';

export const CARD_SHADOW =
  '0 24px 56px -8px rgba(17, 17, 19, 0.36), 0 8px 20px -4px rgba(17, 17, 19, 0.18), 0 0 0 1px rgba(17, 17, 19, 0.04)';

export const cardPaperSx = {
  borderRadius: 1.5,
  border: '1px solid #E2E2E6',
  boxShadow: CARD_SHADOW,
  color: '#17171A',
};

export const cardPopperSx = {
  zIndex: (theme) => theme.zIndex.modal,
  width: `min(${CARD_WIDTH}px, calc(100vw - ${EDGE * 2}px))`,
};

export const POPPER_MODIFIERS = [
  { name: 'offset', options: { offset: [0, 10] } },
  { name: 'flip', options: { fallbackPlacements: ['bottom-end', 'top-start', 'bottom-start'] } },
  { name: 'preventOverflow', options: { padding: EDGE } },
];

export const transformOrigin = (placement = 'top-end') =>
  `${placement.startsWith('top') ? 'bottom' : 'top'} ${placement.endsWith('start') ? 'left' : 'right'}`;
