import PropTypes from 'prop-types';

import { keyframes } from '@mui/material/styles';
import { Box, Stack, Typography } from '@mui/material';

import Iconify from 'src/components/iconify';

const FONT = 'InterDisplay, sans-serif';
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
`;

const enter = (delay) => ({
  animation: `${rise} 400ms ${EASE_OUT} ${delay}ms both`,
  [REDUCED]: { animation: 'none' },
});

const STATS = [
  { label: 'Followers', width: '72%' },
  { label: 'Avg Likes', width: '56%' },
  { label: 'Avg Comments', width: '48%' },
  { label: 'Engagement', width: '64%' },
];

const TILES = [
  { bg: 'linear-gradient(165deg, #D6DEFF 0%, #9DB0FF 100%)', caption: ['94%', '78%', '40%'] },
  { bg: 'linear-gradient(165deg, #EDE7DF 0%, #C9BFB2 100%)', caption: ['88%', '62%'] },
  { bg: 'linear-gradient(165deg, #E8DEFF 0%, #B9A2FF 100%)', caption: ['92%', '70%', '34%'] },
];

const Bar = ({ width, height = 6, color = '#E3E3E8' }) => (
  <Box sx={{ width, height, borderRadius: 1, bgcolor: color }} />
);

Bar.propTypes = {
  width: PropTypes.oneOfType([PropTypes.number, PropTypes.string, PropTypes.object]),
  height: PropTypes.oneOfType([PropTypes.number, PropTypes.object]),
  color: PropTypes.string,
};

const Stat = ({ icon }) => (
  <Stack direction="row" alignItems="center" spacing={0.5}>
    <Iconify icon={icon} width={16} sx={{ color: '#FFFFFF' }} />
    <Bar width={{ xs: 12, md: 20 }} color="rgba(255, 255, 255, 0.85)" />
  </Stack>
);

Stat.propTypes = {
  icon: PropTypes.string,
};

const StatsColumn = () => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'repeat(4, 1fr)', sm: '1fr' },
      gap: { xs: 1.5, sm: 0 },
      ...enter(120),
    }}
  >
    {STATS.map(({ label, width }, index) => (
      <Box
        key={label}
        sx={{
          py: { sm: 1.75 },
          borderTop: { sm: index === 0 ? 'none' : '1px solid #E5E5EA' },
        }}
      >
        <Bar width={width} height={{ xs: 16, md: 22 }} color="#DCE3FF" />
        <Typography
          sx={{
            mt: 0.75,
            fontFamily: FONT,
            fontSize: { xs: 11, md: 12 },
            fontWeight: 600,
            color: '#1340FF',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {label}
        </Typography>
      </Box>
    ))}
  </Box>
);

const Tile = ({ bg, caption, index }) => (
  <Box sx={enter(180 + index * 70)}>
    <Box
      sx={{
        position: 'relative',
        aspectRatio: '3 / 5',
        background: bg,
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06), 0 8px 20px -12px rgba(15, 23, 42, 0.2)',
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(0, 0, 0, 0) 50%, rgba(0, 0, 0, 0.45) 100%)',
        }}
      />

      <Stack
        direction="row"
        spacing={{ xs: 1, md: 1.5 }}
        sx={{ position: 'absolute', left: { xs: 8, md: 12 }, bottom: { xs: 8, md: 12 } }}
      >
        <Stat icon="material-symbols:favorite-outline" />
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <Stat icon="iconamoon:comment" />
        </Box>
      </Stack>
    </Box>

    <Stack spacing={0.75} sx={{ mt: 1.5, px: 0.25 }}>
      {caption.map((width, i) => (
        <Bar key={i} width={width} />
      ))}
    </Stack>
  </Box>
);

Tile.propTypes = {
  bg: PropTypes.string,
  caption: PropTypes.arrayOf(PropTypes.string),
  index: PropTypes.number,
};

const TopContentPreview = () => (
  <Box
    aria-hidden
    sx={{ width: '100%', maxWidth: 680, mx: 'auto', display: 'flex', flexDirection: 'column' }}
  >
    <Stack
      direction="row"
      alignItems="center"
      justifyContent={{ xs: 'center', sm: 'flex-start' }}
      spacing={1}
      sx={{ order: { xs: 1, sm: 0 }, mt: { xs: 2, sm: 0 }, mb: { xs: 0, sm: 2.5 } }}
    >
      <Iconify icon="tabler:eye" width={16} sx={{ color: '#1340FF', flexShrink: 0 }} />
      <Typography
        sx={{ fontFamily: FONT, fontSize: { xs: 12, md: 13 }, fontWeight: 600, color: '#48484A' }}
      >
        Your stats and top posts will show here
      </Typography>
    </Stack>

    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 3fr' },
        alignItems: 'center',
        gap: { xs: 2, sm: 2.5, md: 3 },
      }}
    >
      <StatsColumn />

      <Box
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: { xs: 1.25, md: 2 } }}
      >
        {TILES.map((tile, index) => (
          <Tile key={index} index={index} {...tile} />
        ))}
      </Box>
    </Box>
  </Box>
);

export default TopContentPreview;
