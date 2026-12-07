import dayjs from 'dayjs';
import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import Typography from '@mui/material/Typography';

import Iconify from 'src/components/iconify';

import { renderActionParts } from './campaign-log-render-utils';

const VALUE_SX = { fontSize: 13, fontWeight: 500, color: '#221F20' };
const MUTED_SX = { fontSize: 12, color: '#6E6E73' };
const CHIP_SX = { px: 0.75, py: '2px', borderRadius: 0.75, fontSize: 10, fontWeight: 700, lineHeight: 1.3 };
const REFERENCE_PATTERN = /\b(INV-\d+|RB-[A-Z0-9]{4}-\d+)\b/g;

const utcOffset = (d) => {
  const hours = d.utcOffset() / 60;
  return `GMT${hours >= 0 ? '+' : ''}${hours}`;
};

function buildDetailRows({ log, photoMap, badge, meta }) {
  const d = dayjs(log.createdAt);
  const references = [...new Set(log.action?.match(REFERENCE_PATTERN) || [])];
  const { count, backfilled } = log.metadata || {};

  return [
    {
      icon: 'solar:user-linear',
      label: 'Performed by',
      value: (
        <>
          <Avatar
            src={photoMap?.get(log.performedBy)}
            alt={log.performedBy}
            sx={{ width: 20, height: 20, fontSize: 9, fontWeight: 700, bgcolor: '#E5E5EA', color: '#636366' }}
          >
            {log.performedBy?.charAt(0)?.toUpperCase()}
          </Avatar>
          <Typography sx={VALUE_SX} noWrap>
            {log.performedBy}
          </Typography>
          {badge && (
            <Box component="span" sx={{ ...CHIP_SX, bgcolor: badge.bg, color: badge.color }}>
              {badge.label}
            </Box>
          )}
        </>
      ),
    },
    {
      icon: 'solar:tag-linear',
      label: 'Action',
      value: (
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            px: 0.75,
            py: '2px',
            borderRadius: 0.75,
            bgcolor: meta.bg,
          }}
        >
          <Iconify icon={meta.icon} width={13} sx={{ color: meta.color }} />
          <Typography sx={{ fontSize: 12, fontWeight: 500, color: '#221F20' }}>{log.category}</Typography>
        </Box>
      ),
    },
    {
      icon: 'solar:calendar-linear',
      label: 'Date',
      value: <Typography sx={VALUE_SX}>{d.format('ddd, MMM D, YYYY')}</Typography>,
    },
    {
      icon: 'solar:clock-circle-linear',
      label: 'Time',
      value: (
        <>
          <Typography sx={VALUE_SX}>{d.format('h:mm:ss A')}</Typography>
          <Typography sx={MUTED_SX}>{utcOffset(d)}</Typography>
        </>
      ),
    },
    references.length > 0 && {
      icon: 'solar:hashtag-linear',
      label: references.length > 1 ? 'References' : 'Reference',
      value: references.map((reference) => (
        <Box key={reference} component="span" sx={{ ...VALUE_SX, px: 0.75, py: '1px', borderRadius: 0.75, bgcolor: '#F4F4F5' }}>
          {reference}
        </Box>
      )),
    },
    count && {
      icon: 'solar:bill-list-linear',
      label: 'Receipts',
      value: <Typography sx={VALUE_SX}>{count}</Typography>,
    },
    backfilled && {
      icon: 'solar:history-linear',
      label: 'Source',
      value: <Typography sx={VALUE_SX}>Added from past records</Typography>,
    },
  ].filter(Boolean);
}

function DetailRow({ icon, label, value }) {
  return (
    <Box
      sx={{
        py: 0.875,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        '& + &': { borderTop: '1px solid #F0F0F0' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
        <Iconify icon={icon} width={15} sx={{ color: '#AEAEB2' }} />
        <Typography sx={MUTED_SX}>{label}</Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 0.75, minWidth: 0 }}>
        {value}
      </Box>
    </Box>
  );
}

DetailRow.propTypes = {
  icon: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.node,
};

// Relative time for the card header, e.g. "19 minutes ago"
export function LogAge({ createdAt }) {
  return (
    <Typography sx={{ fontSize: 11, fontWeight: 500, color: '#636366' }}>
      {dayjs(createdAt).fromNow()}
    </Typography>
  );
}

LogAge.propTypes = {
  createdAt: PropTypes.string,
};

export default function LogMetaRows({ log, photoMap, badge, meta }) {
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '5px',
          fontSize: 15,
          fontWeight: 500,
          color: '#221F20',
          lineHeight: 1.8,
          pb: 1,
          mb: 0.25,
          borderBottom: '1px solid #F0F0F0',
        }}
      >
        {renderActionParts(log.formattedSummary, photoMap, 28)}
      </Box>

      {buildDetailRows({ log, photoMap, badge, meta }).map((row) => (
        <DetailRow key={row.label} {...row} />
      ))}
    </>
  );
}

LogMetaRows.propTypes = {
  log: PropTypes.object.isRequired,
  photoMap: PropTypes.instanceOf(Map),
  badge: PropTypes.object,
  meta: PropTypes.object.isRequired,
};
