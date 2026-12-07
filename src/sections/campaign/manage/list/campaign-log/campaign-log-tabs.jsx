import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import Iconify from 'src/components/iconify';

export const LOG_TABS = [
  { value: 'all', label: 'All', icon: 'solar:layers-minimalistic-linear' },
  { value: 'admin', label: 'Admin', icon: 'solar:shield-user-linear' },
  { value: 'creator', label: 'Creator', icon: 'solar:user-rounded-linear' },
  { value: 'client', label: 'Client', icon: 'solar:case-minimalistic-linear' },
  { value: 'invoice', label: 'Invoice', icon: 'solar:bill-list-linear' },
  { value: 'logistics', label: 'Logistics', icon: 'solar:box-linear' },
];

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

const countSx = (active) => ({
  ml: 0.625,
  px: 0.625,
  minWidth: 18,
  borderRadius: 10,
  fontSize: 11,
  fontWeight: 600,
  lineHeight: '16px',
  textAlign: 'center',
  bgcolor: active ? '#F2F2F4' : 'transparent',
  color: active ? '#221F20' : '#8E8E93',
  transition: `background-color 200ms ${EASE}, color 200ms ${EASE}`,
});

// Segmented pill tabs: a grey track with a white pill that slides to the active tab
export default function CampaignLogTabs({ value, counts, onChange }) {
  return (
    <Tabs
      value={value}
      onChange={(e, next) => onChange(next)}
      sx={{
        mb: 1.5,
        minHeight: 0,
        width: 'fit-content',
        maxWidth: 1,
        borderRadius: 1.25,
        bgcolor: '#E9E9EC',
        '& .MuiTabs-flexContainer': { p: '3px', gap: '2px' },
        '& .MuiTabs-indicator': {
          top: 3,
          bottom: 3,
          height: 'auto',
          borderRadius: 1,
          bgcolor: '#FFFFFF',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
          transition: `left 200ms ${EASE}, width 200ms ${EASE}`,
        },
        '& .MuiTab-root': {
          zIndex: 1,
          minHeight: 28,
          minWidth: 0,
          py: 0,
          px: 1.25,
          borderRadius: 1,
          fontSize: 13,
          fontWeight: 600,
          color: '#636366',
          transition: `color 200ms ${EASE}`,
          '&:hover': { color: '#221F20' },
          '&.Mui-selected': { color: '#221F20' },
        },
        '& .MuiTab-root:not(:last-of-type)': { mr: 0 },
      }}
    >
      {LOG_TABS.map((tab) => (
        <Tab
          key={tab.value}
          value={tab.value}
          disableRipple
          iconPosition="start"
          icon={<Iconify icon={tab.icon} width={15} sx={{ mr: '6px !important' }} />}
          label={
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              {tab.label}
              <Box component="span" sx={countSx(value === tab.value)}>
                {counts[tab.value] ?? 0}
              </Box>
            </Box>
          }
        />
      ))}
    </Tabs>
  );
}

CampaignLogTabs.propTypes = {
  value: PropTypes.string.isRequired,
  counts: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};
