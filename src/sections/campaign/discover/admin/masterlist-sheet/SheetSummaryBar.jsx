import { useState } from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';

import { Box, Stack, Divider, Popover, ButtonBase, Typography } from '@mui/material';

import { useBlockSwipeBack } from 'src/hooks/use-block-swipe-back';

import { useMainContext } from 'src/layouts/dashboard/hooks/dsahboard-context';

import Iconify from 'src/components/iconify';

const BLUE = '#1340FF';
const MUTED = '#8e8e93';
const TEXT = '#221f20';

const BAR_SX = {
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  zIndex: 10,
  bgcolor: 'rgba(255, 255, 255, 0.95)',
  backdropFilter: 'blur(8px)',
  borderTop: '1px solid',
  borderColor: 'divider',
  py: { xs: 0.75, sm: 1 },
  px: { xs: 1.5, sm: 3 },
  boxShadow: '0 -1px 4px rgba(0,0,0,0.04)',
};

const POPOVER_PAPER_SX = {
  mb: 1,
  p: 1,
  maxHeight: '50vh',
  boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
  borderRadius: 1.5,
};

const SECTION_LABEL_SX = { fontSize: 12, fontWeight: 600, color: MUTED, px: 1, pt: 0.5, pb: 0.5 };

function Stat({ icon, label, children }) {
  return (
    <Stack direction="row" alignItems="center" spacing={0.75}>
      <Iconify icon={icon} width={18} sx={{ color: MUTED }} />
      <Typography variant="body2" sx={{ color: MUTED, fontWeight: 500 }}>
        {label}:
      </Typography>
      {children}
    </Stack>
  );
}

Stat.propTypes = {
  icon: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const Value = ({ children }) => (
  <Typography variant="body2" sx={{ color: TEXT, fontWeight: 700 }}>
    {children}
  </Typography>
);

Value.propTypes = { children: PropTypes.node };

function Of({ total }) {
  return (
    <Typography variant="body2" sx={{ color: MUTED, fontWeight: 500 }}>
      of {total}
    </Typography>
  );
}

Of.propTypes = { total: PropTypes.number.isRequired };

function CountRow({ label, count, selected, onClick }) {
  return (
    <ButtonBase
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={onClick ? selected : undefined}
      sx={{
        width: '100%',
        justifyContent: 'space-between',
        gap: 1.5,
        px: 1,
        py: 0.5,
        borderRadius: 1,
        bgcolor: selected ? 'rgba(19, 64, 255, 0.08)' : 'transparent',
        '&:hover': { bgcolor: selected ? 'rgba(19, 64, 255, 0.12)' : '#F4F4F4' },
        '&.Mui-disabled': { color: 'inherit' },
      }}
    >
      <Typography
        variant="body2"
        noWrap
        title={label}
        sx={{ color: selected ? BLUE : MUTED, fontWeight: 500, minWidth: 0 }}
      >
        {label}
      </Typography>
      <Typography variant="body2" sx={{ color: selected ? BLUE : TEXT, fontWeight: 700 }}>
        {count}
      </Typography>
    </ButtonBase>
  );
}

CountRow.propTypes = {
  label: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  selected: PropTypes.bool,
  onClick: PropTypes.func,
};

function PopoverStat({ icon, label, value, title, children }) {
  const [anchor, setAnchor] = useState(null);
  useBlockSwipeBack(Boolean(anchor));
  return (
    <>
      <ButtonBase
        aria-haspopup="true"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ px: 1, py: 0.5, borderRadius: 1, '&:hover': { bgcolor: '#F4F4F4' } }}
      >
        <Stat icon={icon} label={label}>
          {value}
          <Iconify icon="solar:alt-arrow-up-linear" width={16} sx={{ color: MUTED }} />
        </Stat>
      </ButtonBase>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{ paper: { sx: POPOVER_PAPER_SX } }}
      >
        {title && <Typography sx={SECTION_LABEL_SX}>{title}</Typography>}
        {children(() => setAnchor(null))}
      </Popover>
    </>
  );
}

PopoverStat.propTypes = {
  icon: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.node,
  title: PropTypes.string,
  children: PropTypes.func.isRequired,
};

export default function SheetSummaryBar({
  creators,
  countGroups,
  selectedCount,
  onSelectCount,
  tiers,
  barRef,
  inline = false,
}) {
  const mainRef = useMainContext()?.mainRef;
  const container = mainRef?.current?.parentElement;
  const filtered = creators.shown !== creators.total;

  const allCounts = countGroups.flatMap((g) => g.items);
  const current = allCounts.find((c) => c.key === selectedCount) ?? allCounts[0];
  const tiersTotal = tiers.reduce((sum, t) => sum + t.count, 0);

  const content = (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="center"
      spacing={{ xs: 1.5, sm: 3 }}
      useFlexGap
      flexWrap="wrap"
      divider={<Divider orientation="vertical" flexItem sx={{ my: 0.5 }} />}
      sx={{ maxWidth: 1400, mx: 'auto' }}
    >
      <Stat icon="solar:users-group-rounded-linear" label="Creators">
        <Value>{creators.shown}</Value>
        {filtered && <Of total={creators.total} />}
      </Stat>

      {current && (
        <PopoverStat
          icon="solar:check-circle-linear"
          label={current.label}
          value={<Value>{current.count}</Value>}
        >
          {(close) => (
            <Stack
              direction="row"
              spacing={1}
              divider={<Divider orientation="vertical" flexItem />}
              alignItems="flex-start"
            >
              {countGroups.map((group) => (
                <Box key={group.title} sx={{ width: 200, flexShrink: 0 }}>
                  <Typography sx={SECTION_LABEL_SX}>{group.title}</Typography>
                  {group.items.map((item) => (
                    <CountRow
                      key={item.key}
                      label={item.label}
                      count={item.count}
                      selected={item.key === current.key}
                      onClick={() => {
                        onSelectCount(item.key);
                        close();
                      }}
                    />
                  ))}
                </Box>
              ))}
            </Stack>
          )}
        </PopoverStat>
      )}

      {tiers.length > 0 && (
        <PopoverStat
          icon="solar:layers-linear"
          label="Tiers"
          value={<Value>{tiersTotal}</Value>}
          title="Approved agreements by tier"
        >
          {() => (
            <Box sx={{ width: 160 }}>
              {tiers.map((tier) => (
                <CountRow key={tier.value} label={tier.label} count={tier.count} />
              ))}
            </Box>
          )}
        </PopoverStat>
      )}
    </Stack>
  );

  if (inline || !container) return <Box sx={{ py: 0.5 }}>{content}</Box>;
  return createPortal(
    <Box ref={barRef} sx={BAR_SX}>
      {content}
    </Box>,
    container
  );
}

SheetSummaryBar.propTypes = {
  creators: PropTypes.shape({ shown: PropTypes.number, total: PropTypes.number }).isRequired,
  countGroups: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string,
      items: PropTypes.arrayOf(
        PropTypes.shape({ key: PropTypes.string, label: PropTypes.string, count: PropTypes.number })
      ),
    })
  ).isRequired,
  selectedCount: PropTypes.string,
  onSelectCount: PropTypes.func.isRequired,
  tiers: PropTypes.arrayOf(
    PropTypes.shape({ value: PropTypes.string, label: PropTypes.string, count: PropTypes.number })
  ).isRequired,
  barRef: PropTypes.object,
  inline: PropTypes.bool,
};
