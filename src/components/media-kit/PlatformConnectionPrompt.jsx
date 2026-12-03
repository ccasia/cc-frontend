import PropTypes from 'prop-types';

import { keyframes } from '@mui/material/styles';
import { Box, Stack, Button, Typography } from '@mui/material';

import Iconify from 'src/components/iconify';

import TopContentPreview from './TopContentPreview';

const FONT = 'InterDisplay, sans-serif';
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const PLATFORM_ICONS = {
  Instagram: 'skill-icons:instagram',
  TikTok: 'logos:tiktok-icon',
};

const BENEFITS = [
  { icon: 'tabler:rosette-discount-check', label: 'Verified stats brands can trust' },
  { icon: 'tabler:search', label: 'Get found for future campaigns' },
  { icon: 'tabler:photo-off', label: 'No more sending screenshots' },
];

const TYPE = {
  display: {
    fontFamily: 'Instrument Serif',
    fontWeight: 400,
    fontSize: { xs: 26, sm: 28, md: 30, lg: 34 },
    lineHeight: 1.1,
    letterSpacing: '-0.01em',
    color: '#231F20',
  },
  lead: { fontFamily: FONT, fontSize: { xs: 14, md: 15 }, lineHeight: 1.5, color: '#636366' },
  body: {
    fontFamily: FONT,
    fontSize: { xs: 14, md: 15 },
    fontWeight: 500,
    lineHeight: 1.4,
    color: '#231F20',
  },
  caption: { fontFamily: FONT, fontSize: 12, lineHeight: 1.4, color: '#6E6E73' },
};

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`;

const PlatformConnectionPrompt = ({
  platform = 'Instagram',
  icon,
  onConnect,
  description,
  containerStyle = {},
}) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
      width: '100%',
      mb: 4,
      overflow: 'hidden',
      bgcolor: '#FFFFFF',
      border: '1px solid #e7e7e7',
      borderBottom: '3px solid #e7e7e7',
      borderRadius: 2,
      animation: `${rise} 300ms ${EASE_OUT} both`,
      [REDUCED]: { animation: 'none' },
      ...containerStyle,
    }}
  >
    <Stack
      justifyContent="center"
      sx={{ p: { xs: 2.5, sm: 3.5, md: 4, lg: 5 }, order: { xs: 1, md: 0 } }}
    >
      <Stack direction="row" alignItems="center" spacing={{ xs: 1, md: 1.25 }}>
        <Iconify
          icon={icon || PLATFORM_ICONS[platform] || PLATFORM_ICONS.Instagram}
          sx={{
            flexShrink: 0,
            width: { xs: 24, md: 26, lg: 28 },
            height: { xs: 24, md: 26, lg: 28 },
          }}
        />
        <Typography component="h3" sx={TYPE.display}>
          Connect your {platform}
        </Typography>
      </Stack>

      <Typography sx={{ ...TYPE.lead, mt: 1, maxWidth: 420 }}>
        {description || `Show brands your real numbers, straight from ${platform}.`}
      </Typography>

      <Stack
        component="ul"
        spacing={{ xs: 1, md: 1.25 }}
        sx={{ mt: { xs: 2, md: 2.5 }, mb: 0, p: 0, listStyle: 'none' }}
      >
        {BENEFITS.map(({ icon: benefitIcon, label }) => (
          <Stack component="li" key={label} direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: { xs: 28, md: 30 },
                height: { xs: 28, md: 30 },
                borderRadius: 1,
                bgcolor: '#EEF1FF',
                boxShadow: 'inset 0 0 0 1px rgba(19, 64, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Iconify icon={benefitIcon} width={17} sx={{ color: '#1340FF' }} />
            </Box>
            <Typography sx={TYPE.body}>{label}</Typography>
          </Stack>
        ))}
      </Stack>

      <Stack
        alignItems={{ xs: 'stretch', sm: 'flex-start' }}
        spacing={1.25}
        sx={{ mt: { xs: 2.5, md: 3 } }}
      >
        <Button
          onClick={onConnect}
          disableRipple
          startIcon={<Iconify icon="mingcute:link-line" width={18} />}
          sx={{
            height: { xs: 44, md: 46 },
            px: 3,
            borderRadius: 1.25,
            bgcolor: '#1340FF',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: 15,
            whiteSpace: 'nowrap',
            flexShrink: 0,
            borderBottom: '3px solid #10248c',
            transition: `transform 160ms ${EASE_OUT}, background-color 150ms ease`,
            '&:hover': { bgcolor: '#1340FF' },
            '&:active': { transform: 'scale(0.97)' },
            '&.Mui-focusVisible': { outline: '2px solid #1340FF', outlineOffset: 2 },
            '@media (hover: hover) and (pointer: fine)': { '&:hover': { bgcolor: '#0F35D6' } },
            [REDUCED]: { '&:active': { transform: 'none' } },
          }}
        >
          Connect {platform}
        </Button>

        <Stack
          direction="row"
          spacing={0.5}
          alignItems="center"
          justifyContent={{ xs: 'center', sm: 'flex-start' }}
          sx={{ color: '#8E8E93' }}
        >
          <Iconify icon="solar:lock-keyhole-minimalistic-bold" width={13} />
          <Typography sx={TYPE.caption}>Read-only. We never see your password or DMs.</Typography>
        </Stack>
      </Stack>
    </Stack>

    <Stack
      justifyContent="center"
      sx={{
        p: { xs: 2.5, sm: 3.5, md: 4, lg: 5 },
        bgcolor: '#F7F7F8',
        borderLeft: { md: '1px solid #EFEFF1' },
        borderBottom: { xs: '1px solid #EFEFF1', md: 'none' },
      }}
    >
      <TopContentPreview />
    </Stack>
  </Box>
);

PlatformConnectionPrompt.propTypes = {
  platform: PropTypes.string,
  icon: PropTypes.string,
  onConnect: PropTypes.func.isRequired,
  description: PropTypes.string,
  containerStyle: PropTypes.object,
};

export default PlatformConnectionPrompt;
