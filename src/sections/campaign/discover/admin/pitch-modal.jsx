/* eslint-disable no-unsafe-optional-chaining */
/* eslint-disable no-nested-ternary */
import dayjs from 'dayjs';
/* eslint-disable no-plusplus */
import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router';
import { useMemo, useState, useEffect } from 'react';

import CircularProgress from '@mui/material/CircularProgress';
import {
  Box,
  Chip,
  Grid,
  Stack,
  Dialog,
  Avatar,
  Button,
  Select,
  Divider,
  Tooltip,
  MenuItem,
  TextField,
  IconButton,
  Typography,
  FormControl,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { useGetCampaignById } from 'src/hooks/use-get-campaign-by-id';

import { getUserDisplay } from 'src/utils/user-display';
import axiosInstance, { endpoints } from 'src/utils/axios';
import { campaignHasClient } from 'src/utils/campaign-flow';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';
import Markdown from 'src/components/markdown';

import PitchSnapshotStats from './components/pitch-snapshot-stats';

const PitchModal = ({
  pitch,
  open,
  onClose,
  campaign,
  onUpdate,
  readOnly = false,
  /** When true, show external approver note (client portal only; not for admin routes). */
  showClientApprovalNote = false,
  /**
   * Public approval link (no login): decisions go to this callback instead of the logged-in
   * API: (action: 'approve' | 'reject' | 'maybe', comment: string | null) => Promise.
   * The visitor is treated as a client, and logged-in-only data fetches are skipped.
   */
  onExternalDecision = null,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [confirmDialog, setConfirmDialog] = useState({ open: false, type: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentPitch, setCurrentPitch] = useState(pitch);
  const { user } = useAuthContext();
  const isExternal = Boolean(onExternalDecision);
  const isClientRole = isExternal || user?.role === 'client' || user?.role === 'client_demo';
  const isDemoCampaign = Boolean(campaign?.isDemo);
  const hasClient = campaignHasClient(campaign);

  // 'send_to_client' shares the approve styling but has its own copy and handler intent
  const isApproveLikeDialog =
    confirmDialog.type === 'approve' || confirmDialog.type === 'send_to_client';

  const confirmDialogCopy = (() => {
    if (confirmDialog.type === 'send_to_client') {
      return {
        title: 'Send to Client?',
        description: 'Send this pitch to the client for review?',
        cta: 'Yes, send!',
      };
    }
    if (confirmDialog.type === 'approve') {
      return {
        title: 'Approve Pitch?',
        description: 'Are you sure you want to approve this pitch?',
        cta: 'Yes, approve!',
      };
    }
    return {
      title: 'Decline Pitch?',
      description: 'Are you sure you want to decline this pitch?',
      cta: isClientRole ? 'Submit Reason' : 'Yes, decline!',
    };
  })();
  const [totalUGCVideos] = useState(null);
  const { mutate } = useGetCampaignById(isDemoCampaign || isExternal ? null : campaign?.id);
  const navigate = useNavigate();

  const [maybeOpen, setMaybeOpen] = useState(false);
  const [maybeReason, setMaybeReason] = useState('');
  const [maybeNote, setMaybeNote] = useState('');
  const [creatorProfileFull, setCreatorProfileFull] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState('instagram');

  const MAYBE_REASONS = [
    { value: 'engagement_low', label: 'Engagement Rate Too Low' },
    { value: 'not_fit_brief', label: 'Does Not Fit Criteria in Campaign Brief' },
    { value: 'not_fit_campaign', label: 'Content is Not Fit for the Campaign' },
    { value: 'others', label: 'Others' },
  ];

  useEffect(() => {
    setCurrentPitch(pitch);
  }, [pitch]);

  const hasSocialMediaConnection =
    pitch?.user?.creator?.isFacebookConnected || pitch?.user?.creator?.isTiktokConnected;

  // Set default platform when modal opens
  useEffect(() => {
    if (open && currentPitch?.user?.creator) {
      if (currentPitch.user.creator.instagram && currentPitch.user.creator.tiktok) {
        setSelectedPlatform('both'); // Show both if both platforms exist
      } else if (currentPitch.user.creator.instagram) {
        setSelectedPlatform('instagram');
      } else if (currentPitch.user.creator.tiktok) {
        setSelectedPlatform('tiktok');
      }
    }
  }, [open, currentPitch?.user?.creator]);

  // Fetch full creator profile to hydrate Languages/Age/Pronouns when modal opens
  useEffect(() => {
    let cancelled = false;
    const userId = currentPitch?.user?.id;
    // Public link: the profile endpoint needs a login; the pitch already carries what's shown.
    if (open && userId && !isDemoCampaign && !isExternal) {
      setCreatorProfileFull(null);
      axiosInstance
        .get(endpoints.creators.getCreatorFullInfo(userId))
        .then((res) => {
          if (cancelled) return;
          // API may return { user } or the user directly
          const payload = res?.data?.user || res?.data || null;
          if (payload) setCreatorProfileFull(payload);
        })
        .catch(() => {
          // non-blocking; keep UI as-is on error
        });
    }
    return () => {
      cancelled = true;
    };
  }, [open, currentPitch?.user?.id, isDemoCampaign, isExternal]);

  // Public link: send the decision to the page's handler; the reason (if any) becomes the comment.
  const runExternalDecision = async (action, comment) => {
    try {
      setIsSubmitting(true);
      await onExternalDecision(action, comment || null);
      setConfirmDialog({ open: false, type: null });
      setMaybeOpen(false);
      setMaybeReason('');
      setMaybeNote('');
      onClose();
    } catch {
      // The page shows the error; keep the modal open so they can retry.
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedReasonText = () => {
    if (maybeReason === 'others') return maybeNote.trim();
    return MAYBE_REASONS.find((r) => r.value === maybeReason)?.label || '';
  };

  // Derive creator profile data from multiple possible sources
  const creatorProfile = creatorProfileFull?.creator || currentPitch?.user?.creator || {};

  const accountUser = creatorProfileFull || currentPitch?.user || {};
  const derivedLanguages = (
    Array.isArray(creatorProfile.languages) && creatorProfile.languages.length
      ? creatorProfile.languages
      : Array.isArray(accountUser.languages)
        ? accountUser.languages
        : []
  ).filter(Boolean);
  const derivedBirthDate = creatorProfile.birthDate || accountUser.birthDate || null;
  const derivedPronouns =
    creatorProfile.pronounce || accountUser.pronounce || accountUser.pronouns || null;

  // Normalized CS Comments text (for client view rendering)
  const adminCommentsText = ((currentPitch?.adminComments ?? pitch?.adminComments ?? '') || '')
    .toString()
    .trim();

  const isDisabled = useMemo(
    () => user?.admin?.role?.name === 'Finance' && user?.admin?.mode === 'advanced',
    [user]
  );

  // Calculate match percentage
  // const matchPercentage = useMemo(() => {
  //   // if (!pitch?.user?.creator || !campaign?.campaignRequirement) return 0;

  //   // const { creator } = pitch.user;
  //   const creator = pitch?.user?.creator;

  //   const requirements = campaign?.campaignRequirement;

  //   // Calculate interest matching percentage (80% weight)
  // const calculateInterestMatchingPercentage = () => {
  //   if (!requirements?.creator_persona?.length || !creator?.interests?.length) return 0;

  //   // Convert creator interests to lowercase names
  //   const creatorInterests = creator.interests
  //     .map((int) => (typeof int === 'string' ? int.toLowerCase() : int?.name?.toLowerCase()))
  //     .filter(Boolean);

  //   // Count matching interests
  //   const matchingInterests = creatorInterests.filter((interest) =>
  //     requirements.creator_persona.map((p) => p.toLowerCase()).includes(interest)
  //   ).length;

  //   return (matchingInterests / requirements.creator_persona.length) * 100;
  // };

  //   // Calculate requirements matching percentage (20% weight)
  // const calculateRequirementMatchingPercentage = () => {
  //   let matches = 0;
  //   let totalCriteria = 0;

  //   // Age check
  //   if (requirements.age?.length) {
  //     totalCriteria++;
  //     const creatorAge = dayjs().diff(dayjs(creator.birthDate), 'year');
  //     const isAgeInRange = requirements.age.some((range) => {
  //       const [min, max] = range.split('-').map(Number);
  //       return creatorAge >= min && creatorAge <= max;
  //     });
  //     if (isAgeInRange) matches++;
  //   }

  //   // Gender check
  //   if (requirements.gender?.length) {
  //     totalCriteria++;
  //     const creatorGender =
  //       creator.pronounce === 'he/him'
  //         ? 'male'
  //         : creator.pronounce === 'she/her'
  //           ? 'female'
  //           : 'nonbinary';
  //     if (requirements.gender.includes(creatorGender)) matches++;
  //   }

  //   // Language check
  //   if (requirements.language?.length && creator.languages?.length) {
  //     totalCriteria++;
  //     const hasLanguageMatch = creator.languages.some((lang) =>
  //       requirements.language.map((l) => l.toLowerCase()).includes(lang.toLowerCase())
  //     );
  //     if (hasLanguageMatch) matches++;
  //   }

  //   return totalCriteria > 0 ? (matches / totalCriteria) * 100 : 0;
  // };

  // const interestMatch = calculateInterestMatchingPercentage();
  // const requirementMatch = calculateRequirementMatchingPercentage();

  //   // Calculate overall percentage (80% interests, 20% requirements)
  // return Math.round(interestMatch * 0.8 + requirementMatch * 0.2);
  // }, [campaign?.campaignRequirement, pitch]);

  const handleApprove = async () => {
    // Hybrid pitch UX: 'approve' is final; 'send_to_client' forwards to client review
    const sendingToClient = confirmDialog.type === 'send_to_client';

    if (isExternal) {
      await runExternalDecision('approve', null);
      return;
    }

    if (isDemoCampaign) {
      const updatedPitch = { ...pitch, status: 'APPROVED', displayStatus: 'APPROVED' };
      setCurrentPitch(updatedPitch);
      onUpdate?.(updatedPitch);
      enqueueSnackbar('Pitch approved successfully');
      setConfirmDialog({ open: false, type: null });
      onClose();
      return;
    }

    try {
      setIsSubmitting(true);

      let response;

      // Check if this is a V3 pitch (client-created campaign)
      if (campaign?.submissionVersion === 'v4') {
        // Debug: Check what endpoints are available
        console.log('Available endpoints:', endpoints);
        console.log('Pitch endpoints:', endpoints?.pitch);
        console.log('Campaign endpoints:', endpoints?.campaign);

        // Use V3 endpoint for client-created campaigns
        const v3PitchId = pitch.pitchId || pitch.id; // Use pitchId as it seems to be the correct identifier
        console.log('Using V3 endpoint with pitch ID:', v3PitchId);

        // Check user role to call the correct endpoint
        if (isClientRole) {
          // Client approves pitch
          console.log('Client approving pitch with ID:', v3PitchId);
          response = await axiosInstance.patch(
            endpoints.campaign.pitch.v3.approveClient(v3PitchId)
          );
        } else {
          // Admin approves pitch — explicit action tells the backend whether this is a
          // final approval or a forward to client review
          console.log('Admin approving pitch with ID:', v3PitchId);
          response = await axiosInstance.patch(endpoints.campaign.pitch.v3.approve(v3PitchId), {
            action: sendingToClient ? 'send_to_client' : 'approve',
          });
        }
      } else {
        // Use V2 endpoint for admin-created campaigns
        const requestData = {
          pitchId: pitch.id,
          status: 'approved',
        };

        // Add UGC videos only for v4 campaigns
        if (campaign?.submissionVersion !== 'v4') {
          requestData.totalUGCVideos = totalUGCVideos;
        }

        response = await axiosInstance.patch(endpoints.campaign.pitch.changeStatus, requestData);
      }

      const updatedPitch = { ...pitch, status: sendingToClient ? 'SENT_TO_CLIENT' : 'approved' };
      setCurrentPitch(updatedPitch);

      if (onUpdate) {
        onUpdate(updatedPitch);
      }

      mutate();
      enqueueSnackbar(response?.data?.message || 'Pitch approved successfully');
      setConfirmDialog({ open: false, type: null });
      onClose();
    } catch (error) {
      console.error('Error approving pitch:', error);
      enqueueSnackbar('Error approving pitch', { variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (isExternal) {
      await runExternalDecision('reject', selectedReasonText());
      return;
    }

    if (isDemoCampaign) {
      const reasonLabel =
        maybeReason === 'others'
          ? 'Other'
          : MAYBE_REASONS.find((reason) => reason.value === maybeReason)?.label;
      const updatedPitch = {
        ...pitch,
        status: 'REJECTED',
        displayStatus: 'REJECTED',
        ...(reasonLabel ? { rejectionReason: reasonLabel } : {}),
        ...(maybeReason === 'others' && maybeNote.trim()
          ? { customRejectionText: maybeNote.trim() }
          : {}),
      };

      setCurrentPitch(updatedPitch);
      onUpdate?.(updatedPitch);
      enqueueSnackbar('Pitch declined successfully');
      setConfirmDialog({ open: false, type: null });
      setMaybeReason('');
      setMaybeNote('');
      onClose();
      return;
    }

    try {
      setIsSubmitting(true);

      let response;

      // Check if this is a V3 pitch (client-created campaign)
      if (campaign?.submissionVersion === 'v4') {
        // Use V3 endpoint for client-created campaigns
        const v3PitchId = pitch.pitchId || pitch.id; // Use pitchId as it seems to be the correct identifier

        // Check user role to call the correct endpoint
        if (isClientRole) {
          let requestBody = {};

          if (maybeReason === 'others') {
            requestBody = {
              rejectionReason: 'Other',
              customRejectionText: maybeNote.trim(),
            };
          } else if (maybeReason) {
            const reasonLabel = MAYBE_REASONS.find((reason) => reason.value === maybeReason)?.label;
            requestBody = { rejectionReason: reasonLabel };
          } else {
            requestBody = { rejectionReason: 'Rejected by client' };
          }

          // Client rejects pitch
          response = await axiosInstance.patch(
            endpoints.campaign.pitch.v3.rejectClient(v3PitchId),
            requestBody
          );
        } else {
          // Admin rejects pitch
          response = await axiosInstance.patch(endpoints.campaign.pitch.v3.reject(v3PitchId), {
            rejectionReason: 'Rejected by admin',
          });
        }
      } else {
        // Use V2 endpoint for admin-created campaigns
        response = await axiosInstance.patch(endpoints.campaign.pitch.changeStatus, {
          pitchId: pitch.id,
          status: 'rejected',
        });
      }

      const updatedPitch = { ...pitch, status: 'REJECTED' };
      setCurrentPitch(updatedPitch);

      if (onUpdate) {
        onUpdate(updatedPitch);
      }
      mutate();
      enqueueSnackbar(response?.data?.message || 'Pitch declined successfully');
      setConfirmDialog({ open: false, type: null });
      onClose();
    } catch (error) {
      console.error('Error declining pitch:', error);
      enqueueSnackbar('Error declining pitch', { variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseMaybe = () => {
    setMaybeOpen(false);
    setMaybeReason('');
    setMaybeNote('');
  };

  const handleMaybeSubmit = async () => {
    if (isExternal) {
      await runExternalDecision('maybe', selectedReasonText());
      return;
    }

    if (isDemoCampaign) {
      const reasonLabel =
        maybeReason === 'others'
          ? 'Other'
          : MAYBE_REASONS.find((reason) => reason.value === maybeReason)?.label || 'Unspecified';
      const updatedPitch = {
        ...pitch,
        status: 'MAYBE',
        displayStatus: 'MAYBE',
        rejectionReason: reasonLabel,
        ...(maybeReason === 'others' && maybeNote.trim()
          ? { customRejectionText: maybeNote.trim() }
          : {}),
      };

      setCurrentPitch(updatedPitch);
      onUpdate?.(updatedPitch);
      enqueueSnackbar('Pitch marked as Maybe');
      setMaybeOpen(false);
      setMaybeReason('');
      setMaybeNote('');
      onClose();
      return;
    }

    try {
      setIsSubmitting(true);

      let response;

      if (campaign?.submissionVersion === 'v4' && isClientRole) {
        const v3PitchId = pitch.pitchId || pitch.id;

        // Build request body
        let body;
        if (maybeReason === 'others') {
          body = { customRejectionText: maybeNote.trim() };
        } else {
          const reasonLabel =
            MAYBE_REASONS.find((r) => r.value === maybeReason)?.label || 'Unspecified';
          body = { rejectionReason: reasonLabel };
        }

        // Call your endpoint
        response = await axiosInstance.patch(
          endpoints.campaign.pitch.v3.maybeClient(v3PitchId),
          body
        );

        // Update pitch status
        const updatedPitch = { ...pitch, status: 'MAYBE' };
        setCurrentPitch(updatedPitch);
        onUpdate?.(updatedPitch);

        mutate();
        enqueueSnackbar(response?.data?.message || 'Pitch marked as Maybe');
        setMaybeOpen(false);
        setMaybeReason('');
        setMaybeNote('');
        onClose();
      } else {
        console.warn('Maybe action is only available for client-created campaigns by clients');
      }
    } catch (error) {
      console.error('Error setting maybe:', error);
      enqueueSnackbar('Error setting Maybe', { variant: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Adds a delay before fully closing the dialog
  const handleCloseConfirmDialog = () => {
    // First just close the dialog
    setConfirmDialog((prev) => ({ ...prev, open: false }));

    setTimeout(() => {
      setConfirmDialog({ open: false, type: null });
    }, 300);
  };

  const handleShortlistedProfileClick = (e) => {
    e.stopPropagation();
    navigate(
      `/dashboard/campaign/discover/detail/${campaign.id}/creator/${currentPitch?.user?.id}`
    );
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            bgcolor: 'background.paper',
            boxShadow: (theme) => theme.customShadows.dialog,
          },
        }}
      >
        {/* Close Button */}
        <IconButton
          onClick={onClose}
          sx={{
            position: 'absolute',
            right: 18,
            top: 16,
            zIndex: 9,
            padding: 1,
            color: '#636366',
            '&:hover': {
              bgcolor: 'action.hover',
            },
          }}
        >
          <Iconify icon="eva:close-fill" width={32} height={32} />
        </IconButton>

        {/* Fixed User Info Section */}
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            bgcolor: 'background.paper',
            zIndex: 8,
            pt: 7,
            px: 4,
          }}
        >
          <Stack spacing={3}>
            {/* Creator Info and Social Media */}
            <Box>
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Avatar
                    src={currentPitch?.user?.photoURL}
                    sx={{
                      width: 64,
                      height: 64,
                      border: '2px solid',
                      borderColor: 'background.paper',
                      boxShadow: (theme) => theme.customShadows.z8,
                    }}
                  />
                  <Stack spacing={0.5}>
                    <Typography
                      sx={{
                        fontSize: '16px',
                        fontWeight: 700,
                        lineHeight: '18px',
                        color: '#231F20',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                      onClick={() => {
                        const creatorId = currentPitch?.user?.creator?.id || currentPitch?.user?.id;
                        navigate(`/dashboard/mediakit/client/${creatorId}`, {
                          state: {
                            returnTo: {
                              pathname: window.location.pathname,
                              search: window.location.search,
                            },
                            reopenModal: { pitchId: currentPitch?.id, isV3: true },
                          },
                        });
                      }}
                    >
                      {getUserDisplay(currentPitch?.user).name}
                    </Typography>
                    {(() => {
                      const {email} = getUserDisplay(currentPitch?.user);
                      const isGuest =
                        email?.includes('@tempmail.com') || email?.startsWith('guest_');
                      return email && !isGuest ? (
                        <Typography
                          sx={{
                            fontSize: '14px',
                            fontWeight: 400,
                            lineHeight: '16px',
                            color: '#8E8E93',
                          }}
                        >
                          {email}
                        </Typography>
                      ) : null;
                    })()}
                  </Stack>
                </Stack>

                <Stack direction="row" spacing={1.5} alignItems="center">
                  {hasSocialMediaConnection && (
                    <>
                      <Tooltip title="Instagram Stats">
                        <IconButton
                          onClick={() => setSelectedPlatform('instagram')}
                          size="small"
                          disabled={selectedPlatform === 'instagram'}
                          sx={{
                            p: 0.8,
                            color: selectedPlatform === 'instagram' ? '#8E8E93' : '#231F20',
                            bgcolor: selectedPlatform === 'instagram' ? '#F2F2F7' : '#FFF',
                            border: '1px solid #ebebeb',
                            borderBottom: '3px solid #ebebeb',
                            borderRadius: '10px',
                            height: '42px',
                            width: '42px',
                            '&:hover': {
                              bgcolor: selectedPlatform === 'instagram' ? '#F2F2F7' : '#f5f5f5',
                            },
                            '&.Mui-disabled': {
                              bgcolor: '#F2F2F7',
                              color: '#8E8E93',
                            },
                          }}
                        >
                          <Iconify icon="mdi:instagram" width={24} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="TikTok Stats">
                        <IconButton
                          onClick={() => setSelectedPlatform('tiktok')}
                          size="small"
                          disabled={selectedPlatform === 'tiktok'}
                          sx={{
                            p: 0.8,
                            color: selectedPlatform === 'tiktok' ? '#8E8E93' : '#000000',
                            bgcolor: selectedPlatform === 'tiktok' ? '#F2F2F7' : '#FFF',
                            border: '1px solid #ebebeb',
                            borderBottom: '3px solid #ebebeb',
                            borderRadius: '10px',
                            height: '42px',
                            width: '42px',
                            '&:hover': {
                              bgcolor: selectedPlatform === 'tiktok' ? '#F2F2F7' : '#f5f5f5',
                            },
                            '&.Mui-disabled': {
                              bgcolor: '#F2F2F7',
                              color: '#8E8E93',
                            },
                          }}
                        >
                          <Iconify icon="ic:baseline-tiktok" width={24} />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}

                  {currentPitch?.status === 'approved' && (
                    <Tooltip title="View Shortlisted Profile">
                      <Button
                        size="small"
                        sx={{
                          p: 2,
                          color: '#FFFFFF',
                          bgcolor: '#3A3A3C',
                          border: '1px solid #282424',
                          borderBottom: '3px solid #282424',
                          borderRadius: '10px',
                          height: '42px',
                          fontWeight: 600,
                          fontSize: '12px',
                          textTransform: 'none',
                          '&:hover': {
                            bgcolor: '#4a4a4c',
                          },
                        }}
                        onClick={handleShortlistedProfileClick}
                      >
                        Profile
                      </Button>
                    </Tooltip>
                  )}
                </Stack>
              </Stack>
            </Box>

            {/* Stats Section */}
            <Grid container spacing={2}>
              <Grid item xs={12} md={12}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    minWidth: 0,
                    ml: 'auto',
                    width: '100%',
                    mb: -1.5,
                    pr: 0,
                  }}
                >
                  <Stack direction="row" width="100%" justifyContent="space-between">
                    {/* Left side: Languages, Age, Pronouns (always render labels) */}
                    <Stack direction="row" spacing={3} alignItems="flex-end">
                      {/* Languages Section */}
                      {derivedLanguages.length > 0 && (
                        <Stack spacing={1}>
                          <Typography
                            fontFamily="Inter Display, sans-serif"
                            color="#8e8e93"
                            sx={{ fontWeight: 700, fontSize: 12 }}
                          >
                            Languages
                          </Typography>
                          <Stack direction="row">
                            {derivedLanguages.slice(0, 2).map((language, index) => (
                              <Chip
                                key={index}
                                label={
                                  typeof language === 'string'
                                    ? language.toUpperCase()
                                    : String(language).toUpperCase()
                                }
                                size="small"
                                sx={{
                                  height: 25,
                                  bgcolor: '#FFF',
                                  border: '1px solid #EBEBEB',
                                  borderRadius: 0.5,
                                  color: '#8E8E93',
                                  boxShadow: '0px -1px 0px 0px #E7E7E7 inset',
                                  cursor: 'default',
                                  mr: 0.5,
                                  '&:hover': {
                                    bgcolor: 'transparent',
                                  },
                                }}
                              />
                            ))}
                            {derivedLanguages.length > 2 && (
                              <Typography
                                variant="caption"
                                color="#8E8E93"
                                sx={{ fontSize: '0.7rem', alignSelf: 'center' }}
                              >
                                +{derivedLanguages.length - 2}
                              </Typography>
                            )}
                          </Stack>
                        </Stack>
                      )}

                      {/* Age Section */}
                      {derivedBirthDate && (
                        <Stack alignItems="flex-start" spacing={1}>
                          <Typography
                            fontFamily="Inter Display, sans-serif"
                            variant="caption"
                            color="#8e8e93"
                            sx={{
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            Age
                          </Typography>
                          <Typography height={25} sx={{ fontWeight: 400, fontSize: 14 }}>
                            {dayjs().diff(dayjs(derivedBirthDate), 'year')}
                          </Typography>
                        </Stack>
                      )}

                      {/* Pronouns Section */}
                      {derivedPronouns && (
                        <Stack alignItems="flex-start" spacing={1}>
                          <Typography
                            fontFamily="Inter Display, sans-serif"
                            variant="caption"
                            color="#8e8e93"
                            sx={{
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            Pronouns
                          </Typography>
                          <Typography height={25} sx={{ fontWeight: 400, fontSize: 14 }}>
                            {derivedPronouns}
                          </Typography>
                        </Stack>
                      )}
                    </Stack>

                    {/* Right side: Stats with gap */}
                    <Stack>
                      {/* Social Links - Show when no media kit data */}
                      {(() => {
                        const hasInstagramData = !!(
                          currentPitch?.user?.creator?.instagramUser?.followers_count ||
                          creatorProfileFull?.creator?.instagramUser?.followers_count ||
                          creatorProfileFull?.instagramUser?.followers_count
                        );
                        const hasTiktokData = !!(
                          currentPitch?.user?.creator?.tiktokUser?.follower_count ||
                          creatorProfileFull?.creator?.tiktokUser?.follower_count ||
                          creatorProfileFull?.tiktokUser?.follower_count
                        );
                        const instagramLink =
                          currentPitch?.user?.creator?.instagramProfileLink ||
                          creatorProfileFull?.creator?.instagramProfileLink;
                        const tiktokLink =
                          currentPitch?.user?.creator?.tiktokProfileLink ||
                          creatorProfileFull?.creator?.tiktokProfileLink;

                        const isGuestCreator = creatorProfile?.isGuest;
                        const profileLink = creatorProfile?.profileLink;

                        // Show social links section ONLY if there's no media kit data at all
                        const shouldShowSocialLinks =
                          (!hasInstagramData && !hasTiktokData && (instagramLink || tiktokLink)) ||
                          (isGuestCreator && profileLink);

                        if (shouldShowSocialLinks) {
                          return (
                            <Box sx={{ ml: 2, textAlign: 'right' }}>
                              <Typography
                                variant="caption"
                                sx={{
                                  fontFamily: 'Inter Display, sans-serif',
                                  fontWeight: 600,
                                  fontSize: '12px',
                                  lineHeight: '16px',
                                  letterSpacing: '0%',
                                  color: '#8E8E93',
                                  display: 'block',
                                  mb: 1,
                                }}
                              >
                                Social Links
                              </Typography>
                              {!hasTiktokData && tiktokLink && (
                                <Typography
                                  component="a"
                                  href={tiktokLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  sx={{
                                    fontSize: '14px',
                                    color: '#1340FF',
                                    textDecoration: 'none',
                                    display: 'block',
                                    mb: 0.5,
                                    '&:hover': {
                                      textDecoration: 'underline',
                                    },
                                  }}
                                >
                                  {(() => {
                                    try {
                                      const url = new URL(
                                        tiktokLink.startsWith('http')
                                          ? tiktokLink
                                          : `https://${tiktokLink}`
                                      );
                                      return `www.tiktok.com${url.pathname}`;
                                    } catch {
                                      return tiktokLink;
                                    }
                                  })()}
                                </Typography>
                              )}
                              {!hasInstagramData && instagramLink && (
                                <Typography
                                  component="a"
                                  href={instagramLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  sx={{
                                    fontSize: '14px',
                                    color: '#1340FF',
                                    textDecoration: 'none',
                                    display: 'block',
                                    '&:hover': {
                                      textDecoration: 'underline',
                                    },
                                  }}
                                >
                                  {(() => {
                                    try {
                                      const url = new URL(
                                        instagramLink.startsWith('http')
                                          ? instagramLink
                                          : `https://${instagramLink}`
                                      );
                                      return `www.instagram.com${url.pathname}`;
                                    } catch {
                                      return instagramLink;
                                    }
                                  })()}
                                </Typography>
                              )}
                              {isGuestCreator && (
                                <Typography
                                  component="a"
                                  href={profileLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  sx={{
                                    fontSize: '14px',
                                    color: '#1340FF',
                                    textDecoration: 'none',
                                    display: 'block',
                                    '&:hover': {
                                      textDecoration: 'underline',
                                    },
                                  }}
                                >
                                  {profileLink}
                                </Typography>
                              )}
                            </Box>
                          );
                        }
                        return null;
                      })()}

                      {!hasSocialMediaConnection && (
                        <PitchSnapshotStats
                          platform={currentPitch?.selectedPlatform}
                          followerCount={currentPitch?.followerCount}
                          metric={currentPitch?.engagementRate}
                        />
                      )}

                      {hasSocialMediaConnection && (
                        <Stack direction="row" mt={3} spacing={1}>
                          {/* Instagram Stats */}
                          {selectedPlatform === 'instagram' && (
                            <>
                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '80px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/purpleGroup.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const followers =
                                        currentPitch?.user?.creator?.instagramUser
                                          ?.followers_count ||
                                        creatorProfileFull?.creator?.instagramUser
                                          ?.followers_count ||
                                        creatorProfileFull?.instagramUser?.followers_count;
                                      if (!followers) return 'N/A';
                                      if (followers >= 1000) {
                                        const k = followers / 1000;
                                        return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
                                      }
                                      return followers.toLocaleString();
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Followers
                                  </Typography>
                                </Stack>
                              </Box>

                              {/* Divider */}
                              <Divider orientation="vertical" flexItem sx={{ mx: 2 }} />

                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '120px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/greenChart.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const engagementRate =
                                        currentPitch?.user?.creator?.instagramUser
                                          ?.engagement_rate ||
                                        creatorProfileFull?.creator?.instagramUser
                                          ?.engagement_rate ||
                                        creatorProfileFull?.instagramUser?.engagement_rate;
                                      if (!engagementRate) return 'N/A';
                                      return `${Math.round(engagementRate)}%`;
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Engagement Rate
                                  </Typography>
                                </Stack>
                              </Box>

                              {/* Divider */}
                              <Divider orientation="vertical" flexItem sx={{ mx: 2 }} />

                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '105px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/bubbleHeart.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const likes =
                                        currentPitch?.user?.creator?.instagramUser?.averageLikes ||
                                        creatorProfileFull?.creator?.instagramUser?.averageLikes ||
                                        creatorProfileFull?.instagramUser?.averageLikes;
                                      if (!likes) return 'N/A';
                                      if (likes >= 1000) {
                                        const k = likes / 1000;
                                        return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
                                      }
                                      return Math.round(likes).toLocaleString();
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Average Likes
                                  </Typography>
                                </Stack>
                              </Box>
                            </>
                          )}

                          {/* TikTok Stats */}
                          {selectedPlatform === 'tiktok' && (
                            <>
                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '80px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/purpleGroup.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const followers =
                                        currentPitch?.user?.creator?.tiktokUser?.follower_count ||
                                        creatorProfileFull?.creator?.tiktokUser?.follower_count ||
                                        creatorProfileFull?.tiktokUser?.follower_count;
                                      if (!followers) return 'N/A';
                                      if (followers >= 1000) {
                                        const k = followers / 1000;
                                        return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
                                      }
                                      return followers.toLocaleString();
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Followers
                                  </Typography>
                                </Stack>
                              </Box>

                              {/* Divider */}
                              <Divider orientation="vertical" flexItem sx={{ mx: 2 }} />

                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '120px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/greenChart.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const engagementRate =
                                        currentPitch?.user?.creator?.tiktokUser?.engagement_rate ||
                                        creatorProfileFull?.creator?.tiktokUser?.engagement_rate ||
                                        creatorProfileFull?.tiktokUser?.engagement_rate;
                                      if (!engagementRate) return 'N/A';
                                      return `${Math.round(engagementRate)}%`;
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Engagement Rate
                                  </Typography>
                                </Stack>
                              </Box>

                              {/* Divider */}
                              <Divider orientation="vertical" flexItem sx={{ mx: 2 }} />

                              <Box
                                sx={{
                                  flex: 0,
                                  display: 'flex',
                                  justifyContent: 'flex-end',
                                  minWidth: '105px',
                                }}
                              >
                                <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
                                  <Box
                                    component="img"
                                    src="/assets/icons/overview/bubbleHeart.svg"
                                    sx={{ width: 20, height: 20 }}
                                  />
                                  <Typography
                                    variant="body1"
                                    sx={{ fontWeight: 600, fontSize: '14px' }}
                                  >
                                    {(() => {
                                      // Try multiple possible sources for media kit data
                                      const likes =
                                        currentPitch?.user?.creator?.tiktokUser?.averageLikes ||
                                        creatorProfileFull?.creator?.tiktokUser?.averageLikes ||
                                        creatorProfileFull?.tiktokUser?.averageLikes;
                                      if (!likes) return 'N/A';
                                      if (likes >= 1000) {
                                        const k = likes / 1000;
                                        return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
                                      }
                                      return Math.round(likes).toLocaleString();
                                    })()}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="#8e8e93"
                                    sx={{
                                      whiteSpace: 'nowrap',
                                      fontWeight: 500,
                                      overflow: 'visible',
                                      width: '100%',
                                      fontSize: '12px',
                                      textAlign: 'right',
                                    }}
                                  >
                                    Average Likes
                                  </Typography>
                                </Stack>
                              </Box>
                            </>
                          )}
                        </Stack>
                      )}
                    </Stack>
                  </Stack>
                </Box>
              </Grid>
            </Grid>

            <Divider />
          </Stack>
        </Box>

        {/* Scrollable Content */}
        <DialogContent
          sx={{
            p: 3,
            pt: 2,
            '&::-webkit-scrollbar': {
              width: 8,
            },
            '&::-webkit-scrollbar-thumb': {
              borderRadius: 4,
              bgcolor: 'rgba(0,0,0,0.2)',
            },
          }}
        >
          <Stack spacing={3}>
            {/* Pitch Info Box */}
            <Box
              sx={{
                borderRadius: 2,
                p: 2.5,
                mb: -2,
                mt: -2,
              }}
            >
              <Grid container spacing={2} alignItems="center">
                {/* Pitch Type Section */}
                <Grid item xs={12} md={6}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    {currentPitch?.type === 'video' ? (
                      <Box
                        component="img"
                        src="/assets/icons/components/ic_videopitch.svg"
                        sx={{ width: 64, height: 64 }}
                      />
                    ) : (
                      <Box
                        component="img"
                        src="/assets/icons/components/ic_letterpitch.svg"
                        sx={{ width: 64, height: 64 }}
                      />
                    )}
                    <Stack>
                      <Typography variant="h6">
                        {currentPitch?.type === 'video' ? 'Video Pitch' : 'Letter Pitch'}
                      </Typography>

                      {/* Match Percentage Chip */}

                      <Chip
                        icon={
                          <Box
                            sx={{ position: 'relative', display: 'inline-flex', mr: 2, ml: -0.5 }}
                          >
                            <CircularProgress
                              variant="determinate"
                              value={100}
                              size={20}
                              thickness={7}
                              sx={{ color: 'grey.300' }}
                            />

                            <CircularProgress
                              variant="determinate"
                              value={Math.min(pitch?.matchingPercentage, 100)}
                              size={20}
                              thickness={7}
                              sx={{
                                color: '#5abc6f',
                                position: 'absolute',
                                left: 0,
                                strokeLinecap: 'round',
                              }}
                            />
                          </Box>
                        }
                        label={`${Math.min(pitch?.matchingPercentage, 100)}% MATCH WITH CAMPAIGN`}
                        sx={{
                          backgroundColor: (theme) => theme.palette.common.white,
                          color: '#48484a',
                          fontWeight: 'bold',
                          fontSize: '0.875rem',
                          borderRadius: '10px',
                          height: '35px',
                          border: '1px solid #ebebeb',
                          borderBottom: '3px solid #ebebeb',
                          mt: 1,
                          '& .MuiChip-label': {
                            padding: '0 8px 0 12px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          },
                          '&:hover': {
                            backgroundColor: (theme) => theme.palette.common.white,
                          },
                        }}
                      />
                    </Stack>
                  </Stack>
                </Grid>

                {/* Submission Info Section */}
                <Grid item xs={12} md={6}>
                  <Stack
                    direction="row"
                    spacing={0}
                    alignItems="center"
                    justifyContent="flex-end"
                    sx={{ width: '100%' }}
                  >
                    <Stack alignItems="flex-start" sx={{ mr: 11 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ textAlign: 'right', width: '100%' }}
                      >
                        SUBMITTED ON
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 600, textAlign: 'left', width: '100%' }}
                      >
                        {new Date(currentPitch?.createdAt).toLocaleDateString('en-US', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </Typography>
                    </Stack>
                    <Stack alignItems="flex-end">
                      <Typography variant="caption" color="text.secondary">
                        STATUS
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          color:
                            currentPitch?.status === 'approved' ||
                            (currentPitch?.status || '').toUpperCase() === 'APPROVED'
                              ? 'success.main'
                              : currentPitch?.status === 'rejected' ||
                                  (currentPitch?.status || '').toUpperCase() === 'REJECTED'
                                ? 'error.main'
                                : '#FFC702',
                        }}
                      >
                        {currentPitch?.status
                          ?.split('_')
                          .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                          .join(' ')}
                      </Typography>
                    </Stack>
                  </Stack>

                  {/* CLIENT REASON Display for V3 pitches */}
                  {(currentPitch?.customRejectionText ||
                    currentPitch?.rejectionReason ||
                    (currentPitch?.status || '').toUpperCase() === 'MAYBE' ||
                    (currentPitch?.displayStatus || '').toUpperCase() === 'MAYBE') && (
                    <Box sx={{ mt: 1.5, width: 220, ml: 'auto' }}>
                      <Stack spacing={0.25} alignItems="flex-start">
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#FFC702',
                            fontWeight: 700,
                            letterSpacing: 0.5,
                            textAlign: 'left',
                          }}
                        >
                          CLIENT REASON
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#000',
                            fontWeight: 400,
                            fontFamily: 'Inter Display, Inter, sans-serif',
                            lineHeight: 1.35,
                            textAlign: 'left',
                            wordBreak: 'break-word',
                            fontSize: '0.75rem',
                          }}
                        >
                          {currentPitch?.customRejectionText ||
                            currentPitch?.rejectionReason ||
                            '—'}
                        </Typography>
                      </Stack>
                    </Box>
                  )}
                  {showClientApprovalNote && currentPitch?.clientVisibleApprovalNote?.trim() && (
                    <Box sx={{ mt: 1.5, width: 220, ml: 'auto', mr: 1 }}>
                      <Stack spacing={0.25} alignItems="flex-start">
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#FFC702',
                            fontWeight: 700,
                            letterSpacing: 0.5,
                            textAlign: 'left',
                          }}
                        >
                          NOTE FROM APPROVER
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#000',
                            fontWeight: 400,
                            fontFamily: 'Inter Display, Inter, sans-serif',
                            lineHeight: 1.35,
                            textAlign: 'left',
                            wordBreak: 'break-word',
                            fontSize: '0.75rem',
                          }}
                        >
                          {currentPitch.clientVisibleApprovalNote.trim()}
                        </Typography>
                      </Stack>
                    </Box>
                  )}
                </Grid>
              </Grid>
            </Box>

            <Divider />

            {/* Pitch Content Section */}
            <Box>
              {currentPitch?.type === 'video' &&
                currentPitch?.content &&
                currentPitch.status !== 'pending' && (
                  <Box
                    sx={{
                      borderRadius: 2,
                      overflow: 'hidden',
                      boxShadow: (theme) => theme.customShadows.z8,
                      maxWidth: '100%',
                      maxHeight: '70vh',
                      aspectRatio: '16/9',
                    }}
                  >
                    <Box
                      component="video"
                      controls
                      sx={{
                        width: '100%',
                        height: '100%',
                        display: 'block',
                        objectFit: 'contain',
                      }}
                      src={currentPitch.content}
                    />
                  </Box>
                )}

              {currentPitch?.type === 'text' && currentPitch?.content && (
                <Box
                  sx={{
                    p: 3,
                    borderRadius: 2,
                    bgcolor: '#ffffff',
                    border: '1px solid #e7e7e7',
                  }}
                >
                  <Markdown children={currentPitch.content || ''} />
                </Box>
              )}

            </Box>
            {/* CS Comments for client */}
            {isClientRole && adminCommentsText.length > 0 && (
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ mb: 1, fontWeight: 600, color: 'text.secondary' }}
                >
                  CS Comments
                </Typography>
                <Box
                  sx={{
                    p: 3,
                    borderRadius: 2,
                    bgcolor: '#ffffff',
                    border: '1px solid #e7e7e7',
                    '& p': { margin: 0, '& + p': { mt: 0.5 } },
                  }}
                >
                  <Typography
                    variant="body1"
                    sx={{ color: '#000000', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}
                  >
                    {adminCommentsText}
                  </Typography>
                </Box>
              </Box>
            )}
          </Stack>
        </DialogContent>

        {/* Action Buttons - Only show if pitch hasn't been acted upon */}
        {!readOnly && (currentPitch?.status === 'PENDING_REVIEW' ||
          currentPitch?.displayStatus === 'PENDING_REVIEW' ||
          currentPitch?.status === 'undecided' ||
          currentPitch?.displayStatus === 'undecided' ||
          currentPitch?.status === 'AWAITING_APPROVAL' ||
          currentPitch?.displayStatus === 'AWAITING_APPROVAL') && (
          <DialogActions sx={{ px: 3, pb: 3, gap: -1, mt: -3 }}>
            <Button
              variant="contained"
              onClick={() => setConfirmDialog({ open: true, type: 'decline' })}
              disabled={isDisabled || isSubmitting}
              sx={{
                textTransform: 'none',
                minHeight: 42,
                minWidth: 100,
                bgcolor: '#ffffff',
                color: '#D4321C',
                border: '1.5px solid',
                borderColor: '#e7e7e7',
                borderBottom: '3px solid',
                borderBottomColor: '#e7e7e7',
                borderRadius: 1.15,
                fontWeight: 600,
                fontSize: '16px',
                '&:hover': {
                  bgcolor: '#f5f5f5',
                  border: '1.5px solid',
                  borderColor: '#D4321C',
                  borderBottom: '3px solid',
                  borderBottomColor: '#D4321C',
                },
              }}
            >
              Reject
            </Button>
            <Button
              variant="contained"
              onClick={() => setConfirmDialog({ open: true, type: 'approve' })}
              disabled={isDisabled || isSubmitting}
              sx={{
                textTransform: 'none',
                minHeight: 42,
                minWidth: 100,
                bgcolor: '#FFFFFF',
                color: '#1ABF66',
                border: '1.5px solid',
                borderColor: '#E7E7E7',
                borderBottom: '3px solid',
                borderBottomColor: '#E7E7E7',
                borderRadius: 1.15,
                fontWeight: 600,
                fontSize: '16px',
                '&:hover': {
                  bgcolor: '#f5f5f5',
                  border: '1.5px solid',
                  borderColor: '#1ABF66',
                  borderBottom: '3px solid',
                  borderBottomColor: '#1ABF66',
                },
              }}
            >
              Approve
            </Button>
            {!isClientRole && campaign?.submissionVersion === 'v4' && hasClient && (
              <Button
                variant="contained"
                onClick={() => setConfirmDialog({ open: true, type: 'send_to_client' })}
                disabled={isDisabled || isSubmitting}
                sx={{
                  textTransform: 'none',
                  minHeight: 42,
                  minWidth: 100,
                  bgcolor: '#FFFFFF',
                  color: '#1340FF',
                  border: '1.5px solid',
                  borderColor: '#E7E7E7',
                  borderBottom: '3px solid',
                  borderBottomColor: '#E7E7E7',
                  borderRadius: 1.15,
                  fontWeight: 600,
                  fontSize: '16px',
                  '&:hover': {
                    bgcolor: '#f5f5f5',
                    border: '1.5px solid',
                    borderColor: '#1340FF',
                    borderBottom: '3px solid',
                    borderBottomColor: '#1340FF',
                  },
                }}
              >
                Send to Client
              </Button>
            )}
            {isClientRole && (
              <Button
                variant="contained"
                onClick={() => setMaybeOpen(true)}
                disabled={isDisabled || isSubmitting}
                sx={{
                  textTransform: 'none',
                  minHeight: 42,
                  minWidth: 100,
                  bgcolor: '#ffffff',
                  color: '#FFC702',
                  border: '1.5px solid',
                  borderColor: '#e7e7e7',
                  borderBottom: '3px solid',
                  borderBottomColor: '#e7e7e7',
                  borderRadius: 1.15,
                  fontWeight: 600,
                  fontSize: '16px',
                  '&:hover': {
                    bgcolor: '#f5f5f5',
                    border: '1.5px solid',
                    borderColor: '#FFC702',
                    borderBottom: '3px solid',
                    borderBottomColor: '#FFC702',
                  },
                }}
              >
                Maybe
              </Button>
            )}
          </DialogActions>
        )}
      </Dialog>

      {/* Confirmation Dialog */}
      <Dialog open={confirmDialog.open} onClose={handleCloseConfirmDialog} maxWidth="xs" fullWidth>
        <DialogContent>
          {/* CONDITIONAL BODY */}
          {confirmDialog.type === 'decline' && isClientRole ? (
            // --- Client Decline: reason UI (reusing the dialog) ---
            <Stack spacing={2} sx={{ pt: 2 }}>
              <Typography
                variant="h6"
                sx={{
                  fontFamily: 'Instrument Serif, serif',
                  fontSize: '2rem',
                  fontWeight: 550,
                }}
              >
                Reason for Rejection
              </Typography>

              {/* Title above field (no InputLabel) */}
              <Typography variant="caption" sx={{ fontWeight: 400 }}>
                Selection Reason
              </Typography>
              <Box>
                <Select
                  fullWidth
                  value={maybeReason}
                  onChange={(e) => setMaybeReason(e.target.value)}
                  displayEmpty
                >
                  <MenuItem value="" disabled>
                    Select Reason
                  </MenuItem>
                  {MAYBE_REASONS.map((r) => (
                    <MenuItem key={r.value} value={r.value}>
                      {r.label}
                    </MenuItem>
                  ))}
                </Select>
              </Box>

              {maybeReason === 'others' && (
                <Stack spacing={1}>
                  <Typography variant="caption" sx={{ fontWeight: 400 }}>
                    Selection Description
                  </Typography>
                  <TextField
                    placeholder="Type your reason…"
                    multiline
                    minRows={3}
                    value={maybeNote}
                    onChange={(e) => setMaybeNote(e.target.value)}
                    fullWidth
                    required
                    error={!maybeNote.trim() && isSubmitting}
                    helperText={!maybeNote.trim() && isSubmitting ? 'This field is required' : ''}
                  />
                </Stack>
              )}
            </Stack>
          ) : (
            // --- Approve OR Admin Decline: original look ---
            <Stack spacing={3} alignItems="center" sx={{ py: 4 }}>
              <Box
                sx={{
                  width: 100,
                  height: 100,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '50%',
                  bgcolor: isApproveLikeDialog ? '#5abc6f' : '#ff3b30',
                  fontSize: '50px',
                  mb: -2,
                }}
              >
                {isApproveLikeDialog ? '🫣' : '🥹'}
              </Box>
              <Stack spacing={1} alignItems="center">
                <Typography
                  variant="h3"
                  sx={{
                    fontFamily: 'Instrument Serif, serif',
                    fontWeight: 550,
                  }}
                >
                  {confirmDialogCopy.title}
                </Typography>
                <Typography variant="body1" sx={{ color: '#636366', mt: -0.5, mb: -3 }}>
                  {confirmDialogCopy.description}
                </Typography>
              </Stack>
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ pb: 3, px: 3 }}>
          <Button
            onClick={() => {
              setMaybeReason('');
              setMaybeNote('');
              handleCloseConfirmDialog();
            }}
            disabled={isSubmitting}
            sx={{
              bgcolor: '#ffffff',
              color: '#636366',
              border: '1.5px solid',
              borderColor: '#e7e7e7',
              borderBottom: '3px solid',
              borderBottomColor: '#e7e7e7',
              borderRadius: 1.15,
              px: 2.5,
              py: 1.2,
              flex: 1,
              mr: 1,
              fontWeight: 600,
              '&:hover': { bgcolor: '#e7e7e7' },
            }}
          >
            Cancel
          </Button>

          <Button
            onClick={
              confirmDialog.type === 'decline' && isClientRole
                ? handleDecline
                : isApproveLikeDialog
                  ? handleApprove
                  : handleDecline
            }
            disabled={isSubmitting}
            sx={{
              bgcolor: isApproveLikeDialog ? '#026D54' : '#ffffff',
              color: isApproveLikeDialog ? '#fff' : '#000',
              border: isApproveLikeDialog ? 'none' : '1.5px solid #e7e7e7',
              borderBottom: '3px solid',
              borderBottomColor: isApproveLikeDialog ? '#202021' : '#e7e7e7',
              borderRadius: 1.15,
              px: 2.5,
              py: 1.2,
              flex: 1,
              ml: 1,
              fontWeight: 600,
              '&:hover': {
                bgcolor: isApproveLikeDialog ? '#1e4a3a' : '#e7e7e7',
              },
            }}
          >
            {isSubmitting ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              <>
                {isApproveLikeDialog && (
                  <Iconify icon="eva:checkmark-fill" width={20} sx={{ mr: 0.5 }} />
                )}
                {confirmDialogCopy.cta}
              </>
            )}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={maybeOpen} onClose={handleCloseMaybe} maxWidth="sm" fullWidth>
        <DialogContent sx={{ pt: 3 }}>
          <Stack spacing={1}>
            <Typography
              variant="h6"
              sx={{
                fontFamily: 'Instrument Serif, serif',
                fontSize: '2.5rem',
                fontWeight: 550,
              }}
            >
              Reason for Maybe
            </Typography>

            <Typography variant="caption" sx={{ fontWeight: 400 }}>
              Selection Reason
            </Typography>

            <FormControl fullWidth>
              <Select
                value={maybeReason}
                onChange={(e) => setMaybeReason(e.target.value)}
                displayEmpty
              >
                <MenuItem value="" disabled>
                  Select Reason
                </MenuItem>
                {MAYBE_REASONS.map((r) => (
                  <MenuItem key={r.value} value={r.value}>
                    {r.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {maybeReason === 'others' && (
              <Stack spacing={1}>
                <Typography variant="caption" sx={{ fontWeight: 400 }}>
                  Selection Description
                </Typography>

                <TextField
                  placeholder="Please describe the reason for your selection, so we can provide more creators more suited to your needs"
                  multiline
                  minRows={3}
                  value={maybeNote}
                  onChange={(e) => setMaybeNote(e.target.value)}
                  fullWidth
                  required
                  error={!maybeNote.trim() && isSubmitting}
                  helperText={!maybeNote.trim() && isSubmitting ? 'This field is required' : ''}
                />
              </Stack>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ pb: 3, px: 3 }}>
          <Button
            onClick={handleMaybeSubmit}
            disabled={
              isSubmitting || !maybeReason || (maybeReason === 'others' && !maybeNote.trim())
            }
          >
            {isSubmitting ? <CircularProgress size={20} color="inherit" /> : 'Submit Reason'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

PitchModal.propTypes = {
  pitch: PropTypes.object,
  open: PropTypes.bool,
  onClose: PropTypes.func,
  campaign: PropTypes.object,
  onUpdate: PropTypes.func,
  readOnly: PropTypes.bool,
  showClientApprovalNote: PropTypes.bool,
  onExternalDecision: PropTypes.func,
};

export default PitchModal;
