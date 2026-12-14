import { useCallback } from 'react';
import { useSnackbar } from 'notistack';

import axiosInstance from 'src/utils/axios';

export default function useLinkCreator() {
  const { enqueueSnackbar } = useSnackbar();

  return useCallback(
    async ({ campaignId, guestUserId, platformCreator }) => {
      try {
        const response = await axiosInstance.post('/api/campaign/swapCreator', {
          campaignId,
          guestUserId,
          platformUserId: platformCreator.id,
        });
        enqueueSnackbar(
          response.data?.message || `Linked to ${platformCreator.name || 'the creator'}.`,
          { variant: 'success' }
        );
        return true;
      } catch (error) {
        console.error('Error linking creator:', error);
        enqueueSnackbar(error?.response?.data?.message || 'Failed to link creator', {
          variant: 'error',
        });
        return false;
      }
    },
    [enqueueSnackbar]
  );
}
