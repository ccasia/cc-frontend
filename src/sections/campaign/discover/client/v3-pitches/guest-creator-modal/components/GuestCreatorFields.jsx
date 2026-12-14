import PropTypes from 'prop-types';

import { Box, Stack, Tooltip, TextField, ButtonBase, Typography } from '@mui/material';

import {
  metricLabel,
  metricError,
  RECENT_VIEWS_HINT,
  formatPrimaryMetric,
  hasSafePrimaryMetric,
  isRecentViewsPlatform,
  formatPrimaryMetricInput,
  sanitizePrimaryMetricInput,
} from 'src/utils/platform-metric';

import Iconify from 'src/components/iconify';

import { fieldLabelSx, fieldInputSx } from '../constants';
import WarningMessage from '../../guest-extraction/warning-message';
import { scrapePlatformOf } from '../../resolve-pitch-platform-stats';
import CreatorFieldLoading from '../../guest-extraction/creator-field-loading';
import { failureReasonShort } from '../../guest-extraction/extraction-error-copy';
import EngagementBreakdownDialog from '../../guest-extraction/engagement-breakdown-dialog';
import {
  setBreakdownOpen,
  setGuestFormField,
  useGuestCreatorModalStore,
} from '../store/use-guest-creator-modal-store';

export default function GuestCreatorFields({ pitch, isAdmin }) {
  const form = useGuestCreatorModalStore((s) => s.form);
  const submitting = useGuestCreatorModalStore((s) => s.submitting);
  const breakdownOpen = useGuestCreatorModalStore((s) => s.breakdownOpen);

  const guestPlatform = scrapePlatformOf(pitch);
  const isViews = isRecentViewsPlatform(guestPlatform);
  const metricsPending = Boolean(pitch?.pendingExtractionId);
  const hasBreakdown =
    !isViews && Array.isArray(pitch?.selectedPosts) && pitch.selectedPosts.length > 0;
  const guestRateLabel = isViews ? metricLabel(guestPlatform) : 'Engagement Rate (%)';
  const guestViewsInvalid =
    isViews &&
    String(form.engagementRate ?? '').trim() !== '' &&
    !hasSafePrimaryMetric(guestPlatform, form.engagementRate);

  const rateLoading = isAdmin && metricsPending && !isViews;

  const handleFieldChange = (field) => (event) => setGuestFormField(field, event.target.value);

  return (
    <>
      <Box sx={{ pb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} mb={2}>
          <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
            <Typography sx={fieldLabelSx}>Creator Name</Typography>
            {isAdmin ? (
              <TextField
                fullWidth
                placeholder="Creator Name"
                value={form.name}
                onChange={handleFieldChange('name')}
                disabled={submitting}
                sx={fieldInputSx}
              />
            ) : (
              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                {form.name || '—'}
              </Typography>
            )}
          </Box>

          <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
            <Typography sx={fieldLabelSx}>Profile Link</Typography>
            {isAdmin && (
              <TextField
                fullWidth
                placeholder="Profile Link"
                value={form.profileLink}
                onChange={handleFieldChange('profileLink')}
                disabled={submitting}
                sx={fieldInputSx}
              />
            )}
            {!isAdmin && form.profileLink && (
              <Typography
                variant="body2"
                sx={{ color: '#1340FF', textDecoration: 'underline', wordBreak: 'break-all' }}
                component="a"
                href={form.profileLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                {form.profileLink}
              </Typography>
            )}
            {!isAdmin && !form.profileLink && <Typography variant="body2">—</Typography>}
          </Box>
        </Stack>

        {isAdmin && !metricsPending && pitch?.metricsFailureCode && !form.engagementRate && (
          <Box sx={{ mb: 2 }}>
            <WarningMessage
              title={`${metricLabel(guestPlatform, { short: true })} unavailable`}
              description={`${failureReasonShort(
                pitch.metricsFailureCode,
                pitch.selectedPlatform
              )} Enter the numbers below.`}
            />
          </Box>
        )}

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} mb={2}>
          <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
            <Typography sx={fieldLabelSx}>Follower Count</Typography>
            {isAdmin && metricsPending && (
              <CreatorFieldLoading
                label="Fetching follower count"
                showSpinner
                height={56}
                progress={pitch?.extractionProgress}
              />
            )}
            {isAdmin && !metricsPending && (
              <TextField
                fullWidth
                placeholder="Follower Count"
                value={form.followerCount}
                onChange={handleFieldChange('followerCount')}
                disabled={submitting}
                sx={fieldInputSx}
              />
            )}
            {!isAdmin && (
              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                {form.followerCount || '—'}
              </Typography>
            )}
          </Box>

          <Box sx={{ flex: 1, minWidth: { xs: '100%', md: 'auto' } }}>
            {hasBreakdown ? (
              <Tooltip title="How this rate was worked out" arrow describeChild>
                <ButtonBase
                  disableRipple
                  aria-label="How this engagement rate was worked out"
                  onClick={() => setBreakdownOpen(true)}
                  sx={{
                    mb: 0.5,
                    gap: 0.5,
                    height: 22,
                    borderBottom: '1.5px dotted #8E8E93',
                    color: '#636366',
                    fontSize: '14px',
                    lineHeight: '20px',
                    fontWeight: 600,
                    transition: 'border-color 0.15s',
                    '& .er-icon': { color: '#8E8E93', transition: 'color 0.15s' },
                    '&:hover': { borderBottomColor: '#1340FF' },
                    '&:hover .er-label, &:hover .er-icon': { color: '#1340FF' },
                    '&:focus-visible': { outline: '2px solid #1340FF', outlineOffset: 2 },
                  }}
                >
                  <span className="er-label">{guestRateLabel}</span>
                  <Iconify className="er-icon" icon="eva:info-outline" width={16} />
                </ButtonBase>
              </Tooltip>
            ) : (
              <Typography
                sx={{
                  display: 'block',
                  mb: 0.5,
                  color: '#636366',
                  fontSize: '14px !important',
                  lineHeight: '20px',
                  fontWeight: 600,
                }}
              >
                {guestRateLabel}
              </Typography>
            )}
            {rateLoading && (
              <CreatorFieldLoading
                label="Fetching engagement rate"
                showSpinner
                height={56}
                progress={pitch?.extractionProgress}
              />
            )}
            {isAdmin && !rateLoading && (
              <TextField
                fullWidth
                placeholder={metricLabel(guestPlatform)}
                value={formatPrimaryMetricInput(guestPlatform, form.engagementRate)}
                onChange={
                  isViews
                    ? (event) =>
                        setGuestFormField(
                          'engagementRate',
                          sanitizePrimaryMetricInput(guestPlatform, event.target.value)
                        )
                    : handleFieldChange('engagementRate')
                }
                disabled={submitting}
                {...(isViews && {
                  error: guestViewsInvalid,
                  helperText: guestViewsInvalid ? metricError(guestPlatform) : RECENT_VIEWS_HINT,
                })}
                sx={{ ...fieldInputSx, '& .MuiFormHelperText-root': { ml: 0 } }}
              />
            )}
            {!isAdmin && (
              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                {(isViews
                  ? formatPrimaryMetric(guestPlatform, form.engagementRate)
                  : form.engagementRate) || '—'}
              </Typography>
            )}
          </Box>
        </Stack>

        <Box>
          <Typography sx={fieldLabelSx}>CS Comments (Optional)</Typography>
          {isAdmin ? (
            <TextField
              fullWidth
              placeholder="Input comments about the creator that your clients might find helpful"
              value={form.adminComments}
              onChange={handleFieldChange('adminComments')}
              disabled={submitting}
              sx={fieldInputSx}
            />
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
              {form.adminComments || '—'}
            </Typography>
          )}
        </Box>
      </Box>
      <EngagementBreakdownDialog
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        posts={pitch?.selectedPosts}
        formulaVersion={pitch?.formulaVersion}
        engagementRate={form.engagementRate}
        followerCount={Number(form.followerCount) || null}
        creatorName={form.name || undefined}
        profileLinks={[
          form.profileLink,
          pitch?.user?.creator?.instagramProfileLink,
          pitch?.user?.creator?.tiktokProfileLink,
          pitch?.user?.creator?.threadsProfileLink,
        ]}
      />
    </>
  );
}

GuestCreatorFields.propTypes = {
  pitch: PropTypes.object,
  isAdmin: PropTypes.bool,
};
