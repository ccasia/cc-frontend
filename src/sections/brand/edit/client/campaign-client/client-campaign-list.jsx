import { useMemo } from 'react';
import PropTypes from 'prop-types';

import { Box, Stack, Button, Collapse, Typography, ButtonBase } from '@mui/material';

import { paths } from 'src/routes/paths';
import { useRouter } from 'src/routes/hooks';

import Iconify from 'src/components/iconify';

import useUrlState from '../use-url-state';
import {
  UI,
  Pill,
  panelSx,
  PanelHeader,
  PanelFooter,
  panelBodySx,
  linkButtonSx,
  InitialsAvatar,
} from '../client-detail-ui';

const PREVIEW_COUNT = 5;

const STATUS = {
  ACTIVE: { label: 'Live', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'default' },
  DRAFT: { label: 'Draft', tone: 'warning' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
  PENDING_CSM_REVIEW: { label: 'Pending review', tone: 'warning' },
  PENDING_ADMIN_ACTIVATION: { label: 'Pending activation', tone: 'warning' },
};

const TYPE_LABEL = { ugc: 'UGC', normal: 'Normal' };

const ClientCampaignList = ({ campaigns }) => {
  const router = useRouter();
  const [campaignsView, setCampaignsView] = useUrlState('campaigns', 'preview', ['all']);
  const showAll = campaignsView === 'all';

  const sorted = useMemo(
    () => [...(campaigns || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [campaigns]
  );
  // First rows always show; the rest sit in a Collapse so View all / Show less animates
  const preview = sorted.slice(0, PREVIEW_COUNT);
  const rest = sorted.slice(PREVIEW_COUNT);

  const renderRow = (campaign, dividerSx) => {
    const status = STATUS[campaign.status] || { label: campaign.status, tone: 'default' };
    const creators = campaign.sentCreatorCount ?? 0;
    const type = TYPE_LABEL[campaign.campaignType] || campaign.campaignType;

    return (
      <ButtonBase
        key={campaign.id}
        disableRipple
        onClick={() => router.push(paths.dashboard.campaign.adminCampaignDetail(campaign.id))}
        sx={{
          width: 1,
          display: 'flex',
          justifyContent: 'flex-start',
          textAlign: 'left',
          py: 2,
          ...dividerSx,
          '&:hover .campaign-name': { textDecoration: 'underline' },
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.75} sx={{ flex: 1, minWidth: 0 }}>
          <InitialsAvatar
            name={campaign.name}
            src={campaign.campaignBrief?.images?.[0]}
            size={40}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography
              className="campaign-name"
              noWrap
              sx={{
                // Same serif as the company name in the page header
                fontFamily: (theme) => theme.typography.fontSecondaryFamily,
                fontSize: 22,
                fontWeight: 400,
                lineHeight: 1.25,
                color: UI.ink,
              }}
            >
              {campaign.name}
            </Typography>
            <Typography variant="body2" sx={{ color: UI.muted }} noWrap>
              {[type, `${creators} creator${creators === 1 ? '' : 's'}`]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
        </Stack>
        <Pill tone={status.tone}>{status.label}</Pill>
      </ButtonBase>
    );
  };

  const divider = { borderBottom: `1px solid ${UI.border}` };

  return (
    <Box sx={panelSx}>
      <PanelHeader title="Campaigns" />

      <Box sx={panelBodySx}>
        {sorted.length === 0 && (
          <Typography variant="body2" sx={{ color: UI.muted, textAlign: 'center', py: 5 }}>
            No campaigns for this client yet.
          </Typography>
        )}

        {preview.map((campaign, index) =>
          renderRow(campaign, index < preview.length - 1 ? divider : undefined)
        )}

        {rest.length > 0 && (
          <Collapse in={showAll} timeout="auto">
            {rest.map((campaign) => renderRow(campaign, { borderTop: `1px solid ${UI.border}` }))}
          </Collapse>
        )}
      </Box>

      <PanelFooter summary={`${sorted.length} campaign${sorted.length === 1 ? '' : 's'}`}>
        {rest.length > 0 && (
          <Button
            disableRipple
            onClick={() => setCampaignsView(showAll ? 'preview' : 'all')}
            endIcon={
              <Iconify
                icon="eva:chevron-down-fill"
                width={18}
                sx={{
                  transition: 'transform 0.25s ease',
                  transform: showAll ? 'rotate(180deg)' : 'none',
                }}
              />
            }
            sx={{ ...linkButtonSx, '& .MuiButton-endIcon': { ml: 0.25 } }}
          >
            {showAll ? 'Show less' : `View all ${sorted.length}`}
          </Button>
        )}
      </PanelFooter>
    </Box>
  );
};

export default ClientCampaignList;

ClientCampaignList.propTypes = {
  campaigns: PropTypes.array,
};
