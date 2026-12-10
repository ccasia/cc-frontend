import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';

import { Box, Stack, Divider, Tooltip, ButtonBase, Typography } from '@mui/material';

import { useMainContext } from 'src/layouts/dashboard/hooks/dsahboard-context';

import Iconify from 'src/components/iconify';

const BLUE = '#1340FF';
const MUTED = '#8e8e93';
const TEXT = '#221f20';

// Why this differs from the Agreements tab's Credits, which counts agreements already sent.
const CREDITS_INFO = (
  <>
    <strong>Planned credits</strong> of confirmed creators (approved, agreement pending or
    submitted): videos × credits per video for each.
    <br />
    <br />
    The Agreements tab counts credits from <strong>agreements already sent</strong>, so the two can
    differ until every confirmed creator&apos;s agreement has gone out.
  </>
);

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
  const hint = active ? 'Click to stop filtering by it.' : `Click to show only ${label}.`;
  return (
    <Tooltip
      title={`${tier.total} on the list · ${tier.confirmed} confirmed. ${hint}`}
      placement="top"
      enterDelay={300}
    >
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
    </Tooltip>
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
}) {
  const mainRef = useMainContext()?.mainRef;
  const container = mainRef?.current?.parentElement;
  const { total, confirmed, credits, creditsTotal } = summary;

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
        <Stat icon="mdi:star-four-points-outline" label="Credits">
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
        <Tooltip title={CREDITS_INFO} placement="top" arrow>
          <Box
            component="span"
            role="img"
            tabIndex={0}
            aria-label="How these credits differ from the Agreements tab"
            sx={{
              display: 'inline-flex',
              color: MUTED,
              cursor: 'help',
              outline: 'none',
              '&:hover, &:focus-visible': { color: TEXT },
            }}
          >
            <Iconify icon="eva:info-outline" width={16} />
          </Box>
        </Tooltip>
      </Stack>

      {tiers.length > 0 && (
        <Stack direction="row" alignItems="center" spacing={0.75} useFlexGap flexWrap="wrap">
          <Tooltip title="Rejected and withdrawn creators aren't counted" placement="top">
            <Box>
              <Stat icon="mdi:layers-triple-outline" label="Tiers" />
            </Box>
          </Tooltip>
          {tiers.map((tier) => (
            <TierButton
              key={tier.value}
              tier={tier}
              label={tier.value === noTierValue ? 'No tier' : tier.value}
              active={activeTiers.includes(tier.value)}
              onClick={() => onToggleTier(tier.value)}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );

  if (!container) return <Box sx={{ py: 0.5 }}>{content}</Box>;
  return createPortal(<Box sx={BAR_SX}>{content}</Box>, container);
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
};
