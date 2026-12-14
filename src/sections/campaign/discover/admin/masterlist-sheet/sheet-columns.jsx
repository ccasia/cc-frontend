import PropTypes from 'prop-types';
import { useRef, useState } from 'react';

import { Box } from '@mui/material';

import Iconify from 'src/components/iconify';

const BLUE = '#1340FF';
const BORDER = '#E7E7E7';

export const HEAD_HOVER = '#EDEDED';

export const SHEET_HEAD_SX = {
  height: 36,
  px: 1,
  bgcolor: '#F4F4F4',
  fontWeight: 600,
  fontSize: 12,
  color: '#636366',
  borderRight: `1px solid ${BORDER}`,
  borderBottom: `1px solid ${BORDER}`,
  boxSizing: 'border-box',
  verticalAlign: 'middle',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

export function SortArrow({ dir }) {
  return (
    <Iconify
      icon={dir === 'asc' ? 'eva:arrow-upward-fill' : 'eva:arrow-downward-fill'}
      width={14}
      sx={{ color: BLUE, flexShrink: 0 }}
    />
  );
}

SortArrow.propTypes = { dir: PropTypes.oneOf(['asc', 'desc']).isRequired };

export function moveKey(order, from, to) {
  if (from === to) return order;
  const next = order.filter((k) => k !== from);
  next.splice(order.indexOf(to), 0, from);
  return next;
}

export const MIN_COL_W = 60;
export const MAX_COL_W = 800;
const KEY_STEP_W = 10;
const clampWidth = (w) => Math.round(Math.min(MAX_COL_W, Math.max(MIN_COL_W, w)));

export function loadWidths(storageKey) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(([, w]) => typeof w === 'number' && Number.isFinite(w))
    );
  } catch {
    return {};
  }
}

const resizeHandleSx = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  width: 8,
  cursor: 'col-resize',
  zIndex: 1,
  outline: 'none',
  '&::after': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 2,
    bgcolor: 'transparent',
    transition: 'background-color 0.15s',
  },
  '&:hover::after, &:focus-visible::after, &[data-resizing="true"]::after': { bgcolor: BLUE },
};

export function useColumnResize({ widthOf, defaultWidthOf, setWidths }) {
  const tableRef = useRef(null);
  const resizeRef = useRef(null);

  const startResize = (e, c) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const table = tableRef.current;
    const col = table?.querySelector(`col[data-col="${CSS.escape(c.key)}"]`);
    if (!table || !col) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.dataset.resizing = 'true';
    const startWidth = e.currentTarget.parentElement?.offsetWidth || widthOf(c);
    resizeRef.current = {
      key: c.key,
      startX: e.clientX,
      startWidth,
      width: startWidth,
      startTableWidth: table.offsetWidth,
      startColWidth: col.style.width,
      col,
      table,
    };
    document.body.style.cursor = 'col-resize';
  };

  const moveResize = (e) => {
    const drag = resizeRef.current;
    if (!drag) return;
    drag.width = clampWidth(drag.startWidth + e.clientX - drag.startX);
    drag.col.style.width = `${drag.width}px`;
    drag.table.style.width = `${drag.startTableWidth + drag.width - drag.startWidth}px`;
  };

  const endResize = (e) => {
    const drag = resizeRef.current;
    if (!drag) return;
    resizeRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    delete e.currentTarget.dataset.resizing;
    document.body.style.cursor = '';
    drag.table.style.width = '';
    drag.col.style.width = drag.startColWidth;
    if (drag.width !== drag.startWidth) {
      setWidths((prev) => ({ ...prev, [drag.key]: drag.width }));
    }
  };

  const resetWidth = (key) =>
    setWidths((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));

  const nudgeWidth = (e, c) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const step = e.key === 'ArrowRight' ? KEY_STEP_W : -KEY_STEP_W;
    setWidths((prev) => ({
      ...prev,
      [c.key]: clampWidth((prev[c.key] ?? defaultWidthOf(c)) + step),
    }));
  };

  const resizeHandle = (c) => (
    <Box
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${c.label}`}
      aria-valuenow={widthOf(c)}
      aria-valuemin={MIN_COL_W}
      aria-valuemax={MAX_COL_W}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      draggable={false}
      onPointerDown={(e) => startResize(e, c)}
      onPointerMove={moveResize}
      onPointerUp={endResize}
      onPointerCancel={endResize}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        resetWidth(c.key);
      }}
      onDragStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onKeyDown={(e) => nudgeWidth(e, c)}
      sx={resizeHandleSx}
    />
  );

  return { tableRef, resizeRef, resizeHandle };
}

export function useColumnDrag({ order, onMove, resizeRef, vertical = false }) {
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);

  const endDrag = () => {
    setDragKey(null);
    setOverKey(null);
  };

  const headerDragProps = (key) => ({
    draggable: true,
    onDragStart: (e) => {
      if (resizeRef?.current) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', key);
      setDragKey(key);
    },
    onDragOver: (e) => {
      if (!dragKey) return;
      e.preventDefault();
      if (overKey !== key) setOverKey(key);
    },
    onDrop: (e) => {
      e.preventDefault();
      if (dragKey) onMove(dragKey, key);
      endDrag();
    },
    onDragEnd: endDrag,
  });

  const dropIndicator = (key) => {
    if (!dragKey || overKey !== key || dragKey === key) return {};
    const movingForward = order.indexOf(dragKey) < order.indexOf(key);
    if (vertical) {
      return { boxShadow: `inset 0 ${movingForward ? -3 : 3}px 0 ${BLUE}` };
    }
    return movingForward
      ? { boxShadow: `inset -3px 0 0 ${BLUE}` }
      : { boxShadow: `inset 3px 0 0 ${BLUE}` };
  };

  return { dragKey, headerDragProps, dropIndicator };
}
