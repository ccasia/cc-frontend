import { useRef, useState, useLayoutEffect } from 'react';

import { Box } from '@mui/material';

import { StatusChip } from 'src/components/status-chip';

const NO_WIDTHS = new Map();

export default function useChipWidths(labels) {
  const sizerRef = useRef(null);
  const [widths, setWidths] = useState(NO_WIDTHS);
  const unique = [...new Set(labels)];
  const labelsKey = unique.join('\u0000');

  useLayoutEffect(() => {
    const chips = Array.from(sizerRef.current?.children || []);
    if (!chips.length) {
      setWidths(NO_WIDTHS);
      return undefined;
    }
    const measure = () =>
      setWidths(
        new Map(chips.map((chip) => [chip.dataset.label, chip.getBoundingClientRect().width]))
      );
    measure();
    const observer = new ResizeObserver(measure);
    chips.forEach((chip) => observer.observe(chip));
    return () => observer.disconnect();
  }, [labelsKey]);

  const sizer = (
    <Box
      ref={sizerRef}
      aria-hidden
      sx={{
        position: 'absolute',
        height: 0,
        overflow: 'hidden',
        visibility: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {unique.map((label) => (
        <StatusChip key={label} data-label={label} sx={{ width: 'max-content' }}>
          {label}
        </StatusChip>
      ))}
    </Box>
  );

  return [widths, sizer];
}
