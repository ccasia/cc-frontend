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

// Same look as the Agreements tab's summary bar (campaign-agreements.jsx).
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

// Same thresholds as the Agreements bar: green, amber at half used up, red when none are left.
const remainingColor = (remaining, total) => {
  const pct = total > 0 ? remaining / total : 0;
  if (pct <= 0) return '#FF5630';
  if (pct <= 0.5) return '#FFAB00';
  return '#1ABF66';
};

/** "Label: value", as the Agreements bar shows its totals. */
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

function TierButton({ tier, label, active, onClick }) {
  return (
    <ButtonBase
      aria-pressed={active}
      onClick={onClick}
      sx={{
        gap: 0.75,
        px: 1,
        py: 0.5,
        borderRadius: 1,
        border: '1px solid',
        borderColor: active ? BLUE : 'transparent',
        bgcolor: active ? 'rgba(19, 64, 255, 0.08)' : 'transparent',
        '&:hover': { bgcolor: active ? 'rgba(19, 64, 255, 0.12)' : '#F4F4F4' },
      }}
    >
      <Typography variant="body2" sx={{ color: active ? BLUE : MUTED, fontWeight: 500 }}>
        {label}
      </Typography>
      <Typography variant="body2" sx={{ color: active ? BLUE : TEXT, fontWeight: 700 }}>
        {tier.total}
      </Typography>
    </ButtonBase>
  );
}

TierButton.propTypes = {
  tier: PropTypes.shape({ total: PropTypes.number, confirmed: PropTypes.number }).isRequired,
  label: PropTypes.string.isRequired,
  active: PropTypes.bool,
  onClick: PropTypes.func.isRequired,
};

/**
 * The sheet's totals and tier counters, pinned to the bottom of the page like the Agreements
 * summary bar. Clicking a tier filters the sheet to it. Outside the dashboard layout (the public
 * approval link) it sits under the sheet instead.
 */
export default function SheetSummaryBar({
  summary,
  tiers,
  activeTiers,
  noTierValue,
  onToggleTier,
  barRef,
}) {
  const mainRef = useMainContext()?.mainRef;
  const container = mainRef?.current?.parentElement;
  const { total, confirmed, credits, creditsTotal } = summary;
  const [moreAnchor, setMoreAnchor] = useState(null);
  useBlockSwipeBack(Boolean(moreAnchor));

  const tierLabel = (tier) => (tier.value === noTierValue ? 'No tier' : tier.value);
  const activeLabels = tiers.filter((tier) => activeTiers.includes(tier.value)).map(tierLabel);
  let tiersSummary = null;
  if (activeLabels.length === 1) [tiersSummary] = activeLabels;
  else if (activeLabels.length > 1) tiersSummary = `${activeLabels.length} selected`;
  const renderTier = (tier) => (
    <TierButton
      key={tier.value}
      tier={tier}
      label={tierLabel(tier)}
      active={activeTiers.includes(tier.value)}
      onClick={() => onToggleTier(tier.value)}
    />
  );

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
      <Stat icon="mdi:account-multiple-outline" label="Creators">
        <Value>{total}</Value>
      </Stat>

      <Stat icon="mdi:check-circle-outline" label="Confirmed">
        <Value>{confirmed}</Value>
      </Stat>

      <Stack direction="row" alignItems="center" spacing={0.5}>
        <Stat icon="mdi:star-four-points-outline" label="Approved Credits">
          <Value>{creditsTotal != null ? `${credits}/${creditsTotal}` : credits}</Value>
          {creditsTotal != null && (
            <Typography
              variant="body2"
              sx={{
                color: remainingColor(creditsTotal - credits, creditsTotal),
                fontWeight: 500,
              }}
            >
              ({creditsTotal - credits} left)
            </Typography>
          )}
        </Stat>
      </Stack>

      {tiers.length > 0 && (
        <Stack direction="row" alignItems="center" spacing={0.75} useFlexGap flexWrap="wrap">
          <ButtonBase
            aria-haspopup="true"
            aria-expanded={Boolean(moreAnchor)}
            onClick={(e) => setMoreAnchor(e.currentTarget)}
            sx={{
              px: 1,
              py: 0.5,
              borderRadius: 1,
              border: '1px solid',
              borderColor: tiersSummary ? BLUE : 'transparent',
              bgcolor: tiersSummary ? 'rgba(19, 64, 255, 0.08)' : 'transparent',
              '&:hover': { bgcolor: tiersSummary ? 'rgba(19, 64, 255, 0.12)' : '#F4F4F4' },
            }}
          >
            <Stat icon="mdi:layers-triple-outline" label="Tiers">
              <Typography
                variant="body2"
                sx={{ color: tiersSummary ? BLUE : TEXT, fontWeight: 700 }}
              >
                {tiersSummary ?? 'All'}
              </Typography>
              <Iconify
                icon="eva:chevron-up-fill"
                width={16}
                sx={{ color: tiersSummary ? BLUE : MUTED }}
              />
            </Stat>
          </ButtonBase>
          <Popover
            open={Boolean(moreAnchor)}
            anchorEl={moreAnchor}
            onClose={() => setMoreAnchor(null)}
            anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            slotProps={{
              paper: {
                sx: {
                  mb: 1,
                  p: 1,
                  maxHeight: '50vh',
                  boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.12)',
                  borderRadius: 1.5,
                },
              },
            }}
          >
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: MUTED, px: 1, pb: 0.5 }}>
              Tiers
            </Typography>
            <Stack
              sx={{
                minWidth: 120,
                '& > *': { justifyContent: 'space-between', width: '100%', gap: 3 },
              }}
            >
              {tiers.map(renderTier)}
            </Stack>
          </Popover>
        </Stack>
      )}
    </Stack>
  );

  if (!container) return <Box sx={{ py: 0.5 }}>{content}</Box>;
  return createPortal(
    <Box ref={barRef} sx={BAR_SX}>
      {content}
    </Box>,
    container
  );
}

SheetSummaryBar.propTypes = {
  /** { total, confirmed, credits, creditsTotal } (creditsTotal null when the campaign has none). */
  summary: PropTypes.shape({
    total: PropTypes.number,
    confirmed: PropTypes.number,
    credits: PropTypes.number,
    creditsTotal: PropTypes.number,
  }).isRequired,
  /** [{ value, total, confirmed }], smallest tier first; empty hides the tier counters. */
  tiers: PropTypes.array.isRequired,
  /** Tier values currently filtered on. */
  activeTiers: PropTypes.array.isRequired,
  /** The value standing for "no tier". */
  noTierValue: PropTypes.string.isRequired,
  onToggleTier: PropTypes.func.isRequired,
  barRef: PropTypes.object,
};
