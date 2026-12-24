import { useSnackbar } from 'notistack';

import axiosInstance from 'src/utils/axios';
import {
  metricError,
  hasSafePrimaryMetric,
  isRecentViewsPlatform,
  normalizePrimaryMetric,
} from 'src/utils/platform-metric';

import useLinkCreator from './use-link-creator';
import { scrapePlatformOf } from '../../resolve-pitch-platform-stats';
import useNoClientGuard from '../../no-client-guard/use-no-client-guard';
import {
  isFormDirty,
  closeLinkStep,
  setRejectOpen,
  setRejectionReason,
  setGuestSubmitting,
  useGuestCreatorModalStore,
} from '../store/use-guest-creator-modal-store';

export default function useGuestDecisions({
  pitch,
  campaign,
  selectedCreator,
  onClose,
  onSwapped,
}) {
  const { enqueueSnackbar } = useSnackbar();
  const { guard, dialogProps: noClientDialogProps } = useNoClientGuard(campaign);
  const linkCreator = useLinkCreator();
  const form = useGuestCreatorModalStore((s) => s.form);
  const rejectionReason = useGuestCreatorModalStore((s) => s.rejectionReason);

  const guestPlatform = scrapePlatformOf(pitch);
  const isViews = isRecentViewsPlatform(guestPlatform);
  const metricsPending = Boolean(pitch?.pendingExtractionId);
  const displayStatus = pitch?.displayStatus || pitch?.status;
  const isDirty = isFormDirty(form, pitch);

  const saveGuestEdits = async () => {
    if (!form.name?.trim() || !form.profileLink?.trim()) {
      enqueueSnackbar('Please fill in Creator Name and Profile Link', { variant: 'error' });
      return false;
    }
    if (
      isViews &&
      String(form.engagementRate ?? '').trim() &&
      !hasSafePrimaryMetric(guestPlatform, form.engagementRate)
    ) {
      enqueueSnackbar(metricError(guestPlatform), { variant: 'error' });
      return false;
    }

    const engagementRate = normalizePrimaryMetric(guestPlatform, form.engagementRate);
    let metrics = { followerCount: form.followerCount, engagementRate };
    if (metricsPending) metrics = isViews ? { engagementRate } : {};

    try {
      await axiosInstance.patch(`/api/pitch/v3/${pitch.id}/updateGuest`, {
        name: form.name,
        ...metrics,
        profileLink: form.profileLink,
        adminComments: form.adminComments,
      });
      return true;
    } catch (error) {
      console.error('Error updating guest creator:', error);
      enqueueSnackbar(error?.response?.data?.message || 'Failed to update guest creator', {
        variant: 'error',
      });
      return false;
    }
  };

  const finish = () => {
    closeLinkStep();
    onClose();
    onSwapped?.();
  };

  const handleUpdate = async () => {
    setGuestSubmitting(true);
    const saved = await saveGuestEdits();
    setGuestSubmitting(false);
    if (!saved) return;
    enqueueSnackbar('Successfully updated guest creator!', { variant: 'success' });
    finish();
  };

  const runDecision = async (endpoint, body, fallbackMessage) => {
    setGuestSubmitting(true);
    try {
      if (isDirty && !(await saveGuestEdits())) return;
      const response = await axiosInstance.patch(`/api/pitch/v3/${pitch.id}/${endpoint}`, body);
      enqueueSnackbar(response.data?.message || fallbackMessage, { variant: 'success' });
      setRejectOpen(false);
      setRejectionReason('');
      finish();
    } catch (error) {
      console.error(`Error on ${endpoint}:`, error);
      enqueueSnackbar(error?.response?.data?.message || 'Error performing action', {
        variant: 'error',
      });
    } finally {
      setGuestSubmitting(false);
    }
  };

  const handleSendToClient = () =>
    runDecision(
      'approve',
      { adminComments: form.adminComments, action: 'send_to_client' },
      'Sent to client'
    );

  const handleReject = () =>
    runDecision(
      'reject',
      { rejectionReason, previousStatus: displayStatus === 'MAYBE' ? 'MAYBE' : 'PENDING_REVIEW' },
      'Creator rejected'
    );

  const handleApprove = () =>
    guard(() =>
      runDecision(
        'approve',
        { adminComments: form.adminComments, action: 'approve' },
        'Creator approved'
      )
    );

  const handleLinkCreator = async () => {
    if (!selectedCreator) {
      enqueueSnackbar('Please select a platform creator', { variant: 'warning' });
      return;
    }
    setGuestSubmitting(true);
    try {
      if (isDirty && !(await saveGuestEdits())) return;
      const linked = await linkCreator({
        campaignId: campaign.id,
        guestUserId: pitch?.user?.id,
        platformCreator: selectedCreator,
      });
      if (linked) finish();
    } finally {
      setGuestSubmitting(false);
    }
  };

  return {
    isDirty,
    handleUpdate,
    handleReject,
    handleApprove,
    handleSendToClient,
    handleLinkCreator,
    noClientDialogProps,
  };
}
