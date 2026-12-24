import { useState } from 'react';
import { m } from 'framer-motion';
import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Drawer from '@mui/material/Drawer';
import Typography from '@mui/material/Typography';
import { useTheme, IconButton } from '@mui/material';

import { useResponsive } from 'src/hooks/use-responsive';

import { paper } from 'src/theme/css';
import { useAuthContext } from 'src/auth/hooks';

import Scrollbar from 'src/components/scrollbar';
import { useSettingsContext } from 'src/components/settings';
import { NavSectionMini, NavSectionVertical } from 'src/components/nav-section';

import { NAV } from '../config-layout';
import { useNavData } from './config-navigation';

const MotionBox = m(Box);

export default function NavUnified({ openNav, onCloseNav }) {
  const { user } = useAuthContext();
  const settings = useSettingsContext();
  const lgUp = useResponsive('up', 'lg');
  const navData = useNavData();
  const theme = useTheme();

  const [open, setOpen] = useState(false);

  const isMini = !open;

  const logo = (
    <Box
      component="div"
      sx={{
        position: 'relative',
        borderRadius: 1,
        width: 36,
        height: 36,
      }}
    >
      <Box
        component="img"
        src="/assets/icons/navbar/ic_navlogo.svg"
        alt="Cult Creative Logo"
        sx={{ display: 'block', width: 1, height: 1, borderRadius: 'inherit' }}
      />
    </Box>
  );

  const renderContent = (
    <Scrollbar
      sx={{
        height: 1,
        '& .simplebar-content': {
          height: 1,
          display: 'flex',
          flexDirection: 'column',
        },
        '& .simplebar-content-wrapper': {
          overscrollBehavior: 'none',
        },
        '& .simplebar-scrollbar::before': {
          width: 4,
          borderRadius: 2,
        },
        '& .simplebar-track.simplebar-vertical': {
          width: 6,
        },
        ...(isMini && {
          '& .simplebar-scrollbar': {
            display: 'none !important',
          },
          '& .simplebar-track': {
            display: 'none !important',
          },
        }),
      }}
    >
      <Stack
        sx={{
          p: 2,
          width: NAV.W_VERTICAL - 10,
        }}
        direction="row"
        alignItems="center"
        spacing={1.5}
        mb={1}
      >
        {logo}
        {!isMini && (
          <Stack flexGrow={1}>
            <Typography fontSize="13px" fontWeight={700} letterSpacing="0.04em">
              CULT CREATIVE
            </Typography>
            <Typography fontSize="11px" color="#8E8E93" fontWeight={500}>
              {user?.role
                ?.split('_')
                .map((word) => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`)
                .join(' ')}
            </Typography>
          </Stack>
        )}
      </Stack>

      {isMini ? (
        <Box sx={{ width: NAV.W_MINI }}>
          <NavSectionMini
            data={navData}
            slotProps={{
              currentRole: user?.role,
              onItemClick: onCloseNav,
            }}
          />
        </Box>
      ) : (
        <NavSectionVertical
          data={navData}
          slotProps={{
            currentRole: user?.role,
            onItemClick: onCloseNav,
            gutter: `${(NAV.W_MINI - 48) / 2}px`,
          }}
        />
      )}

      <Box sx={{ flexGrow: 1 }} />
    </Scrollbar>
  );

  const renderDrawer = (
    <Scrollbar
      sx={{
        height: 1,
        overscrollBehavior: 'none',
        '& .simplebar-content': {
          height: 1,
          display: 'flex',
          flexDirection: 'column',
        },
        '& .simplebar-content-wrapper': {
          overscrollBehavior: 'none',
        },
        '& .simplebar-scrollbar::before': {
          width: 4,
          borderRadius: 2,
        },
        '& .simplebar-track.simplebar-vertical': {
          width: 6,
        },
      }}
    >
      <Stack
        sx={{
          p: 2,
        }}
        direction="row"
        alignItems="center"
        spacing={1.5}
      >
        {logo}
        <Stack flexGrow={1}>
          <Typography fontSize="13px" fontWeight={700} letterSpacing="0.04em">
            CULT CREATIVE
          </Typography>
          <Typography fontSize="11px" color="#8E8E93" fontWeight={500}>
            {`${user?.role.slice(0, 1).toUpperCase()}${user?.role.slice(1)}`}
          </Typography>
        </Stack>
        <IconButton
          sx={{
            borderRadius: 1.2,
            border: '1.8px solid',
            borderBottom: '4px solid',
            borderColor: '#e7e7e7',
            bgcolor: 'white',
            width: '40px',
            height: '32px',
          }}
          onClick={() => {
            onCloseNav();
            settings.onUpdate(
              'themeLayout',
              settings.themeLayout === 'vertical' ? 'mini' : 'vertical'
            );
          }}
        >
          <img
            src="/assets/icons/navbar/ic_nav_collapse.svg"
            alt="CollapseButton"
            style={{ width: '16px', height: '16px', color: 'black' }}
          />
        </IconButton>
      </Stack>

      <NavSectionVertical
        data={navData}
        slotProps={{
          currentRole: user?.role,
          onItemClick: onCloseNav,
        }}
      />
      <Box sx={{ flexGrow: 1 }} />
    </Scrollbar>
  );

  if (!lgUp) {
    return (
      <Drawer
        open={openNav}
        onClose={onCloseNav}
        PaperProps={{
          sx: {
            width: NAV.W_VERTICAL,
          },
        }}
      >
        {renderDrawer}
      </Drawer>
    );
  }

  return (
    <Box
      sx={{
        flexShrink: { lg: 0 },
        width: { lg: NAV.W_MINI + 12 },
      }}
    >
      <MotionBox
        initial={false}
        animate={{
          width: isMini ? NAV.W_MINI : NAV.W_VERTICAL,
        }}
        onHoverStart={() => setOpen(true)}
        onHoverEnd={() => setOpen(false)}
        transition={{
          duration: 0.2,
          ease: 'easeInOut',
        }}
        sx={{
          top: 12,
          left: 12,
          height: 'calc(100% - 24px)',
          display: 'flex',
          position: 'fixed',
          overflow: 'hidden',
          flexDirection: 'column',
          bgcolor: '#F7F7F5',
          borderRadius: '16px',
          border: '1px solid #E8E8E6',
          zIndex: theme.zIndex.appBar + 2,
          boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)',
          ...(!isMini && {
            boxShadow: '0 4px 24px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.04)',
          }),
          ...paper({ theme }),
        }}
      >
        {renderContent}
      </MotionBox>
    </Box>
  );
}

NavUnified.propTypes = {
  openNav: PropTypes.bool,
  onCloseNav: PropTypes.func,
};


