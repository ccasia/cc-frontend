import { useState } from 'react';
import PropTypes from 'prop-types';

import { Box, Chip, Stack, Avatar, Tooltip, Typography } from '@mui/material';

import { useAuthContext } from 'src/auth/hooks';

import CtaButton from 'src/components/cta-button';

import SignInCard from './SignInCard';

// Matches the viewer's media side so the page reads as one dark surface
const BAR_BG = '#111113';
const BAR_BORDER = '#2E2E34';

const darkChipSx = {
  color: 'common.white',
  borderColor: 'rgba(255, 255, 255, 0.24)',
};

// As the platform's account menu shows it: a client's company logo, else their photo
const accountAvatarSrc = (user) => {
  if (user?.role === 'client') {
    try {
      const logo = localStorage.getItem('client_company_logo');
      if (logo) return logo;
    } catch {
      // Storage blocked: fall back to the photo
    }
  }
  return user?.photoURL;
};

/** The signed-in account, laid out like the platform's account menu. */
function AccountIdentity({ user, photo }) {
  return (
    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
      <Avatar src={photo || accountAvatarSrc(user)} alt={user.name ?? ''} sx={{ width: 36, height: 36 }}>
        {user.name?.charAt(0).toUpperCase()}
      </Avatar>
      <Box sx={{ minWidth: 0, maxWidth: 240, display: { xs: 'none', sm: 'block' } }}>
        <Typography variant="subtitle2" noWrap>
          {user.name}
        </Typography>
        <Typography variant="body2" noWrap sx={{ color: 'rgba(255, 255, 255, 0.64)' }}>
          {user.email}
        </Typography>
      </Box>
    </Stack>
  );
}

AccountIdentity.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string,
    email: PropTypes.string,
    role: PropTypes.string,
    photoURL: PropTypes.string,
  }).isRequired,
  photo: PropTypes.string,
};

/**
 * Branded bar above the viewer: client's logo, campaign, creator, and who's reviewing.
 * Signed-in members of the campaign act as themselves; anyone else can sign in, or review as
 * a guest under the name they give.
 */
export default function ReviewHeader({
  campaign,
  creator,
  reviewer,
  member,
  signedIn,
  signedInWithoutAccess,
}) {
  const { user } = useAuthContext();
  const [signInAnchor, setSignInAnchor] = useState(null);

  let identity = null;
  if (signedIn && user) {
    // Signed in to the platform: show the account, member or not (non-members also get "Guest review")
    // The server's picture for them (company logo for clients), as their comments show it
    identity = <AccountIdentity user={user} photo={member?.photo ?? reviewer?.photo} />;
  } else if (member) {
    identity = (
      <Chip
        size="small"
        variant="outlined"
        label={
          // Not signed in: a client recognised by their verified email
          `Reviewing as ${member.name || 'you'}`
        }
        sx={{ ...darkChipSx, maxWidth: { xs: 160, sm: 280 } }}
      />
    );
  } else if (reviewer) {
    identity = (
      <Chip
        size="small"
        variant="outlined"
        label={`Reviewing as ${reviewer.name}`}
        sx={{ ...darkChipSx, maxWidth: { xs: 140, sm: 260 } }}
      />
    );
  }

  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={2}
      sx={{
        px: { xs: 2, md: 3 },
        height: 64,
        flexShrink: 0,
        borderBottom: `1px solid ${BAR_BORDER}`,
        bgcolor: BAR_BG,
        color: 'common.white',
      }}
    >
      {campaign?.logo ? (
        <Avatar src={campaign.logo} alt={campaign.companyName ?? ''} variant="rounded" />
      ) : (
        <Box
          component="img"
          src="/logo/cult_dark.png"
          alt="Cult Creative"
          sx={{ width: 90, height: 40, objectFit: 'contain' }}
        />
      )}

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="subtitle1" noWrap>
          {campaign?.name || 'Content review'}
        </Typography>
        <Typography variant="body2" noWrap sx={{ color: 'rgba(255, 255, 255, 0.64)' }}>
          {[campaign?.companyName, creator?.name].filter(Boolean).join(' · ')}
        </Typography>
      </Box>

      {identity}

      {signedInWithoutAccess && (
        <Tooltip title="You're signed in, but your account isn't on this campaign, so you're reviewing as a guest.">
          <Chip size="small" color="warning" label="Guest review" />
        </Tooltip>
      )}

      {!signedIn && (
        <>
          <CtaButton
            variant="white"
            aria-haspopup="dialog"
            aria-expanded={Boolean(signInAnchor)}
            onClick={(event) => setSignInAnchor(signInAnchor ? null : event.currentTarget)}
          >
            Sign in
          </CtaButton>
          <SignInCard anchorEl={signInAnchor} onClose={() => setSignInAnchor(null)} />
        </>
      )}
    </Stack>
  );
}

ReviewHeader.propTypes = {
  campaign: PropTypes.shape({
    name: PropTypes.string,
    companyName: PropTypes.string,
    logo: PropTypes.string,
  }),
  creator: PropTypes.shape({ name: PropTypes.string }),
  reviewer: PropTypes.shape({ name: PropTypes.string, photo: PropTypes.string }),
  member: PropTypes.shape({
    name: PropTypes.string,
    role: PropTypes.oneOf(['admin', 'client']),
    viaEmail: PropTypes.bool,
    photo: PropTypes.string,
  }),
  signedIn: PropTypes.bool,
  signedInWithoutAccess: PropTypes.bool,
};
