import useSWR from 'swr';
import { useState } from 'react';
import { enqueueSnackbar } from 'notistack';

import { Tooltip, IconButton, Typography, CircularProgress } from '@mui/material';

import { fToNow } from 'src/utils/format-time';
import axiosInstance, { fetcher, endpoints } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

// Superadmin-only: runs the daily follower sync (Instagram/TikTok counts + creator tiers) now.
export default function FollowerSyncButton() {
  const [starting, setStarting] = useState(false);

  const { data, mutate } = useSWR(endpoints.creditTier.syncFollowers, fetcher, {
    // Poll while a run is in progress so the button frees up when it finishes.
    refreshInterval: (latest) => (latest?.running ? 5000 : 0),
  });

  const running = Boolean(data?.running) || starting;
  const lastRun = data?.lastRun;

  const handleSync = async () => {
    setStarting(true);
    try {
      await axiosInstance.post(endpoints.creditTier.syncFollowers);
      enqueueSnackbar('Follower sync started. Counts update over the next few minutes.', {
        variant: 'success',
      });
    } catch (error) {
      enqueueSnackbar(error?.response?.data?.message || 'Failed to start follower sync', {
        variant: 'error',
      });
    } finally {
      setStarting(false);
      mutate();
    }
  };

  const summary = (() => {
    if (running) return 'Syncing followers…';
    if (!lastRun) return 'Never synced';
    if (lastRun.error) return `Last sync failed ${fToNow(lastRun.finishedAt)}`;
    const r = lastRun.result;
    const updated = (r?.instagram?.updated ?? 0) + (r?.tiktok?.updated ?? 0);
    const failed = (r?.instagram?.failed ?? 0) + (r?.tiktok?.failed ?? 0);
    return `Last synced ${fToNow(lastRun.finishedAt)} · ${updated} updated${failed ? `, ${failed} failed` : ''}`;
  })();

  return (
    <Tooltip
      arrow
      title={
        <>
          <Typography variant="caption" component="div" sx={{ fontWeight: 600 }}>
            Sync followers now
          </Typography>
          <Typography variant="caption" component="div">
            {summary}
          </Typography>
        </>
      }
    >
      {/* span keeps the tooltip working while the button is disabled */}
      <span>
        <IconButton
          onClick={handleSync}
          disabled={running}
          aria-label="Sync followers now"
          sx={{
            bgcolor: '#FFFFFF',
            border: '1.5px solid #e7e7e7',
            borderBottom: '3px solid #e7e7e7',
            borderRadius: 1.15,
            color: '#221f20',
            width: 44,
            height: 44,
            '&:hover': { bgcolor: '#f5f5f5' },
          }}
        >
          {running ? (
            <CircularProgress size={16} sx={{ color: 'inherit' }} />
          ) : (
            <Iconify icon="solar:refresh-bold" width={18} />
          )}
        </IconButton>
      </span>
    </Tooltip>
  );
}
