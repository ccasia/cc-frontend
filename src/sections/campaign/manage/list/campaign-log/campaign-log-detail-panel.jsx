import PropTypes from 'prop-types';
import { useRef, useEffect } from 'react';

import Box from '@mui/material/Box';

import CampaignLogDetailEmpty from './campaign-log-detail-empty';
import CampaignLogDetailContent from './campaign-log-detail-content';

const ENTER_FRAMES = [
  { opacity: 0, transform: 'translateY(4px)' },
  { opacity: 1, transform: 'none' },
];
const FADE_FRAMES = [{ opacity: 0 }, { opacity: 1 }];

// Fades the panel up slightly whenever a new log is picked, without remounting it
function useEnterOnChange(ref, key) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !key) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.animate(reduce ? FADE_FRAMES : ENTER_FRAMES, {
      duration: reduce ? 150 : 180,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  }, [ref, key]);
}

// ---------------------------------------------------------------------------

export default function CampaignLogDetailPanel({ log, allLogs, onSelectLog, campaign, photoMap, invoices, invoicesLoading, logistics, logisticsLoading }) {
  const ref = useRef(null);
  useEnterOnChange(ref, log?.id);

  if (!log) return <CampaignLogDetailEmpty />;

  return (
    <Box ref={ref}>
      <CampaignLogDetailContent
        log={log}
        allLogs={allLogs}
        onSelectLog={onSelectLog}
        campaign={campaign}
        photoMap={photoMap}
        invoices={invoices}
        invoicesLoading={invoicesLoading}
        logistics={logistics}
        logisticsLoading={logisticsLoading}
      />
    </Box>
  );
}

CampaignLogDetailPanel.propTypes = {
  log: PropTypes.object,
  allLogs: PropTypes.array,
  onSelectLog: PropTypes.func,
  campaign: PropTypes.object,
  photoMap: PropTypes.instanceOf(Map),
  invoices: PropTypes.array,
  invoicesLoading: PropTypes.bool,
  logistics: PropTypes.array,
  logisticsLoading: PropTypes.bool,
};
