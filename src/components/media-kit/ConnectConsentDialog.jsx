import PropTypes from 'prop-types';
import { m, useDragControls, useReducedMotion } from 'framer-motion';

import { keyframes } from '@mui/material/styles';
import {
  Box,
  Stack,
  Button,
  Dialog,
  Divider,
  IconButton,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { useResponsive } from 'src/hooks/use-responsive';

import Iconify from 'src/components/iconify';

const FONT = 'InterDisplay, sans-serif';
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const HOVER = '@media (hover: hover) and (pointer: fine)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const Strong = ({ children }) => (
  <Box component="span" sx={{ fontWeight: 600, color: '#48484A' }}>
    {children}
  </Box>
);

Strong.propTypes = {
  children: PropTypes.node,
};

const PLATFORMS = {
  Instagram: {
    icon: 'skill-icons:instagram',
    canSee: [
      { icon: 'tabler:user-circle', label: 'Profile and posts' },
      { icon: 'tabler:chart-bar', label: 'Post stats like views, reach and saves' },
      { icon: 'tabler:users', label: 'Audience age, gender and location' },
    ],
    tips: [
      {
        icon: 'tabler:briefcase',
        label: (
          <>
            Needs a <Strong>Business or Creator</Strong> account.
          </>
        ),
      },
      {
        icon: 'tabler:browser',
        label: (
          <>
            If Instagram asks to open the app, <Strong>stay in your browser</Strong>.
          </>
        ),
      },
    ],
  },
  TikTok: {
    icon: 'logos:tiktok-icon',
    canSee: [
      { icon: 'tabler:user-circle', label: 'Profile and public videos' },
      { icon: 'tabler:chart-bar', label: 'Follower, like and view counts' },
    ],
  },
};

const CANT_DO = [
  { icon: 'tabler:lock', label: 'See your password' },
  { icon: 'tabler:message-circle', label: 'Read your DMs' },
  { icon: 'tabler:pencil', label: 'Post or change anything' },
];

const TONES = {
  yes: {
    color: '#1340FF',
    mark: 'mingcute:check-fill',
    markColor: '#22C55E',
  },
  no: {
    color: '#636366',
    mark: 'mingcute:close-fill',
    markColor: '#FF5630',
  },
};

const MODAL_VARIANTS = {
  hidden: { transform: 'translateY(8px) scale(0.97)' },
  visible: { transform: 'translateY(0px) scale(1)' },
};

const SHEET_VARIANTS = {
  hidden: { y: '100%' },
  visible: { y: 0 },
};

const DISMISS_DISTANCE = 100;
const DISMISS_VELOCITY = 300;

const PX = { xs: 2.5, sm: 3 };

const rise = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
`;

const stagger = (step) => ({
  animation: `${rise} 280ms ${EASE_OUT} ${80 + step * 45}ms both`,
  [REDUCED]: { animation: 'none' },
});

const pressable = {
  transition: `transform 160ms ${EASE_OUT}, background-color 150ms ease`,
  '&:active': { transform: 'scale(0.97)' },
  '&.Mui-focusVisible': { outline: '2px solid #1340FF', outlineOffset: 2 },
  [REDUCED]: { '&:active': { transform: 'none' } },
};

const buttonSx = {
  ...pressable,
  height: 46,
  m: '0 !important',
  borderRadius: 1.25,
  fontWeight: 600,
  fontSize: 15,
  whiteSpace: 'nowrap',
};

const ICON_COL = 18;

const Item = ({ icon, tone, children }) => (
  <Stack component="li" direction="row" spacing={1.25} alignItems="center">
    <Iconify
      icon={icon}
      width={ICON_COL}
      sx={{ display: 'block', flexShrink: 0, color: TONES[tone].color }}
    />
    <Typography
      sx={{ fontFamily: FONT, fontSize: 14, fontWeight: 500, lineHeight: 1.4, color: '#231F20' }}
    >
      {children}
    </Typography>
  </Stack>
);

Item.propTypes = {
  icon: PropTypes.string,
  tone: PropTypes.oneOf(['yes', 'no']),
  children: PropTypes.node,
};

const ListCard = ({ title, tone, items, sx }) => (
  <Box
    sx={{
      px: 2,
      py: 1.5,
      bgcolor: '#FFFFFF',
      border: '1px solid #e7e7e7',
      borderBottom: '3px solid #e7e7e7',
      borderRadius: 1.5,
      ...sx,
    }}
  >
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
      <Box sx={{ width: ICON_COL, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
        <Iconify
          icon={TONES[tone].mark}
          width={14}
          sx={{ display: 'block', color: TONES[tone].markColor }}
        />
      </Box>
      <Typography
        component="h3"
        sx={{
          fontFamily: FONT,
          fontSize: 12,
          fontWeight: 600,
          lineHeight: '16px',
          color: '#6E6E73',
        }}
      >
        {title}
      </Typography>
    </Stack>
    <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {items.map(({ icon, label }) => (
        <Item key={label} icon={icon} tone={tone}>
          {label}
        </Item>
      ))}
    </Stack>
  </Box>
);

ListCard.propTypes = {
  title: PropTypes.string,
  tone: PropTypes.oneOf(['yes', 'no']),
  items: PropTypes.arrayOf(PropTypes.shape({ icon: PropTypes.string, label: PropTypes.string })),
  sx: PropTypes.object,
};

const InfoRow = ({ icon, muted, children }) => (
  <Stack direction="row" spacing={1.25} alignItems="flex-start">
    <Iconify
      icon={icon}
      width={muted ? 15 : 16}
      sx={{ color: muted ? '#AEAEB2' : '#8E8E93', flexShrink: 0, mt: muted ? '1px' : '2px' }}
    />
    <Typography
      sx={{
        fontFamily: FONT,
        fontSize: muted ? 12 : 13,
        lineHeight: 1.5,
        color: muted ? '#6E6E73' : '#636366',
        textWrap: 'pretty',
      }}
    >
      {children}
    </Typography>
  </Stack>
);

InfoRow.propTypes = {
  icon: PropTypes.string,
  muted: PropTypes.bool,
  children: PropTypes.node,
};

const ConnectConsentDialog = ({ open, platform = 'Instagram', onClose, onContinue }) => {
  const config = PLATFORMS[platform] || PLATFORMS.Instagram;
  const reduceMotion = useReducedMotion();
  const smUp = useResponsive('up', 'sm');
  const dragControls = useDragControls();

  const startDrag = (event) => {
    if (smUp || event.target.closest('button')) return;
    dragControls.start(event);
  };

  const sheetDragProps = smUp
    ? {}
    : {
        drag: 'y',
        dragControls,
        dragListener: false,
        dragConstraints: { top: 0, bottom: 0 },
        dragElastic: { top: 0.04, bottom: 1 },
        dragTransition: { bounceStiffness: 500, bounceDamping: 40 },
        onDragEnd: (_, { offset, velocity }) => {
          if (offset.y > DISMISS_DISTANCE || (velocity.y > DISMISS_VELOCITY && offset.y > 10)) {
            onClose?.();
          }
        },
      };

  const motionProps = smUp
    ? { variants: MODAL_VARIANTS, duration: open ? 0.24 : 0.16, ease: [0.23, 1, 0.32, 1] }
    : { variants: SHEET_VARIANTS, duration: open ? 0.32 : 0.2, ease: [0.32, 0.72, 0, 1] };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      transitionDuration={{ enter: 240, exit: smUp ? 160 : 200 }}
      sx={{ '& .MuiDialog-container': { alignItems: { xs: 'flex-end', sm: 'center' } } }}
      PaperProps={{
        component: m.div,
        variants: reduceMotion ? undefined : motionProps.variants,
        initial: 'hidden',
        animate: open ? 'visible' : 'hidden',
        transition: { duration: motionProps.duration, ease: motionProps.ease },
        ...sheetDragProps,
        sx: {
          bgcolor: '#F5F5F5',
          borderRadius: { xs: '20px 20px 0 0', sm: '20px' },
          m: { xs: 0, sm: 4 },
          width: { xs: '100%', sm: 'calc(100% - 64px)' },
          maxWidth: { xs: '100%', sm: 460 },
          maxHeight: { xs: 'calc(100% - 40px)', sm: 'calc(100% - 64px)' },
        },
      }}
    >
      <Box
        onPointerDown={startDrag}
        sx={{ touchAction: { xs: 'none', sm: 'auto' }, cursor: { xs: 'grab', sm: 'auto' } }}
      >
        <Box
          sx={{
            display: { xs: 'block', sm: 'none' },
            width: 36,
            height: 4,
            borderRadius: 2,
            bgcolor: '#D1D1D6',
            mx: 'auto',
            mt: 1,
          }}
        />
        <Stack direction="row" alignItems="flex-start" sx={{ px: PX, pt: { xs: 1.5, sm: 2.5 } }}>
          <DialogTitle sx={{ p: 0, flex: 1 }}>
            <Stack component="span" direction="row" alignItems="center" spacing={1}>
              <Iconify
                icon={config.icon}
                sx={{ flexShrink: 0, width: { xs: 24, sm: 26 }, height: { xs: 24, sm: 26 } }}
              />
              <Typography
                component="span"
                sx={{
                  fontFamily: 'Instrument Serif',
                  fontWeight: 400,
                  fontSize: { xs: 26, sm: 28 },
                  lineHeight: 1.1,
                  letterSpacing: '-0.01em',
                  color: '#231F20',
                }}
              >
                Connect your {platform}
              </Typography>
            </Stack>
            <Typography
              component="span"
              sx={{
                display: 'block',
                fontFamily: FONT,
                fontSize: 14,
                lineHeight: 1.5,
                color: '#636366',
                mt: 0.75,
              }}
            >
              Read-only. Here&apos;s what that means.
            </Typography>
          </DialogTitle>
          <IconButton
            aria-label="Close"
            onClick={onClose}
            disableRipple
            sx={{
              ...pressable,
              color: '#221f20',
              mt: -0.5,
              mr: -1,
              [HOVER]: { '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)' } },
            }}
          >
            <Iconify icon="eva:close-fill" width={22} />
          </IconButton>
        </Stack>
      </Box>

      <Divider sx={{ borderColor: '#E3E3E3', mt: 2, mx: PX }} />

      <DialogContent sx={{ px: PX, pt: 2, pb: 0 }}>
        <Stack spacing={1.25}>
          <ListCard title="We can see" tone="yes" items={config.canSee} sx={stagger(0)} />
          <ListCard title="We can't" tone="no" items={CANT_DO} sx={stagger(1)} />

          <Box
            sx={{
              px: 2,
              py: 1.5,
              borderRadius: 1.5,
              bgcolor: 'rgba(0, 0, 0, 0.03)',
              ...stagger(2),
            }}
          >
            <Stack spacing={1}>
              <InfoRow icon="tabler:shield-check">{`You log in on ${platform}, not Cult.`}</InfoRow>
              <InfoRow icon="tabler:eye">Your stats show on your media kit for brands.</InfoRow>
              <InfoRow icon="tabler:link-off">
                Disconnect anytime in{' '}
                <Box
                  component="span"
                  sx={{ fontWeight: 600, color: '#231F20', whiteSpace: 'nowrap' }}
                >
                  Settings
                  <Iconify
                    icon="tabler:chevron-right"
                    width={12}
                    sx={{ mx: 0.25, verticalAlign: '-1px', color: '#8E8E93' }}
                  />
                  Socials
                </Box>
                .
              </InfoRow>
            </Stack>

            {config.tips && (
              <>
                <Divider sx={{ borderColor: 'rgba(0, 0, 0, 0.06)', my: 1.5 }} />
                <Stack spacing={1}>
                  {config.tips.map(({ icon, label }) => (
                    <InfoRow key={icon} icon={icon} muted>
                      {label}
                    </InfoRow>
                  ))}
                </Stack>
              </>
            )}
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions
        sx={{
          px: PX,
          pt: 2,
          pb: { xs: 'calc(20px + env(safe-area-inset-bottom))', sm: 2.5 },
          gap: { xs: 1, sm: 1.5 },
          flexDirection: { xs: 'column-reverse', sm: 'row' },
        }}
      >
        <Button
          fullWidth
          disableRipple
          onClick={onClose}
          sx={{
            ...buttonSx,
            bgcolor: '#FFFFFF',
            color: '#231F20',
            border: '1px solid #e7e7e7',
            borderBottom: '3px solid #e7e7e7',
            '&:hover': { bgcolor: '#FFFFFF' },
            [HOVER]: { '&:hover': { bgcolor: '#F7F7F7' } },
          }}
        >
          Not now
        </Button>
        <Button
          fullWidth
          disableRipple
          onClick={onContinue}
          startIcon={<Iconify icon="mingcute:link-line" width={18} />}
          sx={{
            ...buttonSx,
            bgcolor: '#1340FF',
            color: '#FFFFFF',
            borderBottom: '3px solid #10248c',
            '&:hover': { bgcolor: '#1340FF' },
            [HOVER]: { '&:hover': { bgcolor: '#0F35D6' } },
          }}
        >
          Connect {platform}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

ConnectConsentDialog.propTypes = {
  open: PropTypes.bool,
  platform: PropTypes.oneOf(['Instagram', 'TikTok']),
  onClose: PropTypes.func,
  onContinue: PropTypes.func.isRequired,
};

export default ConnectConsentDialog;
