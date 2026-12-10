import PropTypes from 'prop-types';
import { VariableSizeList } from 'react-window';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Typography from '@mui/material/Typography';

import { groupLogsByDate } from './campaign-log-utils';
import CampaignLogTimelineItem from './campaign-log-timeline-item';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const HEADER_HEIGHT = 36;
const ITEM_HEIGHT = 54; // 48px card + 6px gap
const BOTTOM_SPACER = 24;

// ---------------------------------------------------------------------------
// Date header component
// ---------------------------------------------------------------------------

function DateHeader({ label }) {
  return (
    <Typography
      variant="overline"
      sx={{
        fontSize: 12,
        fontWeight: 700,
        color: '#8e8e93',
        letterSpacing: 1,
        display: 'flex',
        alignItems: 'flex-end',
        height: '100%',
        pb: 0.5,
      }}
    >
      {label}
    </Typography>
  );
}

DateHeader.propTypes = { label: PropTypes.string.isRequired };

// ---------------------------------------------------------------------------

export default function CampaignLogTimeline({ logs, photoMap, selectedLogId, onSelectLog, onScroll }) {
  const groups = useMemo(() => groupLogsByDate(logs), [logs]);

  // Flatten groups into a renderable list: [{type:'header', label}, {type:'item', entry}]
  const flatItems = useMemo(() => {
    const items = [];
    groups.forEach((group) => {
      items.push({ type: 'header', label: group.label });
      group.items.forEach((entry) => items.push({ type: 'item', entry }));
    });
    items.push({ type: 'spacer' });
    return items;
  }, [groups]);

  const listRef = useRef(null);

  const getItemSize = useCallback(
    (index) => {
      const { type } = flatItems[index];
      if (type === 'header') return HEADER_HEIGHT;
      if (type === 'spacer') return BOTTOM_SPACER;
      return ITEM_HEIGHT;
    },
    [flatItems]
  );

  // Reset sizes when list content changes (e.g. filtering)
  useEffect(() => {
    listRef.current?.resetAfterIndex(0);
  }, [flatItems]);

  // The list fills its panel, so it grows when the header above it shrinks
  const wrapRef = useRef(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Bring the selected log into view (e.g. picked from the detail Timeline); no-op if it's visible
  const selectedIndex = useMemo(
    () => flatItems.findIndex((item) => item.entry?.id === selectedLogId),
    [flatItems, selectedLogId]
  );
  const isReady = height > 0;
  useEffect(() => {
    if (isReady && selectedIndex > -1) listRef.current?.scrollToItem(selectedIndex, 'smart');
  }, [selectedIndex, isReady]);

  return (
    <div ref={wrapRef} style={{ height: '100%' }}>
      {isReady && (
    <VariableSizeList
      ref={listRef}
      height={height}
      width="100%"
      onScroll={onScroll}
      itemCount={flatItems.length}
      itemSize={getItemSize}
      overscanCount={10}
    >
      {({ index, style }) => {
        const item = flatItems[index];
        return (
          <div style={{ ...style, paddingLeft: 20, paddingRight: 20 }}>
            {item.type === 'header' && <DateHeader label={item.label} />}
            {item.type === 'item' && (
              <CampaignLogTimelineItem
                entry={item.entry}
                photoMap={photoMap}
                isSelected={selectedLogId === item.entry.id}
                onSelect={() => onSelectLog(item.entry.id)}
              />
            )}
          </div>
        );
      }}
    </VariableSizeList>
      )}
    </div>
  );
}

CampaignLogTimeline.propTypes = {
  logs: PropTypes.array.isRequired,
  photoMap: PropTypes.instanceOf(Map),
  selectedLogId: PropTypes.string,
  onSelectLog: PropTypes.func,
  onScroll: PropTypes.func,
};
