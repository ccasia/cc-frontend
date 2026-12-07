import useSWR from 'swr';
import PropTypes from 'prop-types';
import { useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Avatar from '@mui/material/Avatar';
import Dialog from '@mui/material/Dialog';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogContent from '@mui/material/DialogContent';
import InputAdornment from '@mui/material/InputAdornment';

import useGetInvoicesByCampId from 'src/hooks/use-get-invoices-by-campId';

import { fetcher } from 'src/utils/axios';

import Iconify from 'src/components/iconify';

import CampaignLogTabs from './campaign-log/campaign-log-tabs';
import CampaignLogTimeline from './campaign-log/campaign-log-timeline';
import CampaignLogEmptyState from './campaign-log/campaign-log-empty-state';
import CampaignLogDetailPanel from './campaign-log/campaign-log-detail-panel';
import { extractInvoiceInfo } from './campaign-log/campaign-log-detail-utils';
import CampaignLogActionFilter from './campaign-log/campaign-log-action-filter';
import CampaignLogPersonFilter from './campaign-log/campaign-log-person-filter';
import { buildActionGroups, matchesActionFilter } from './campaign-log/campaign-log-action-groups';
import {
  classifyLog,
  getTabCounts,
  deduplicateLogs,
  filterLogsByTab,
  formatLogMessage,
  formatLogSummary,
  filterLogsBySearch,
} from './campaign-log/campaign-log-utils';

// Header shrinks once the list scrolls; the gap between the two points stops it flickering
const COMPACT_AT = 40;
const EXPAND_AT = 8;
const EASE = '200ms cubic-bezier(0.23, 1, 0.32, 1)';
const ADMIN_ROLES = ['admin', 'superadmin'];

// ---------------------------------------------------------------------------

export const CampaignLog = ({ open, campaign: campaignProp, onClose }) => {
  // Keep the fetched logs after the first open so the dialog does not empty out while it closes.
  const [hasOpened, setHasOpened] = useState(open);
  if (open && !hasOpened) setHasOpened(true);

  const needsLogContext = hasOpened && !!campaignProp?.id && !campaignProp?.campaignLogs;
  const {
    data: logContext,
    error: logContextError,
    isLoading: logContextLoading,
    mutate: retryLogContext,
  } = useSWR(
    needsLogContext ? `/api/campaign/${campaignProp.id}/logContext` : null,
    fetcher,
    { revalidateOnFocus: false }
  );
  const campaign = useMemo(
    () => (logContext ? { ...campaignProp, ...logContext } : campaignProp),
    [campaignProp, logContext]
  );

  const [currentTab, setCurrentTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [creatorFilter, setCreatorFilter] = useState('');
  const [adminFilter, setAdminFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [selectedLogId, setSelectedLogId] = useState(null);

  // Build a name → photoURL lookup from all people in the campaign
  const photoMap = useMemo(() => {
    const map = new Map();
    if (!campaign) return map;

    // From shortlisted creators
    campaign.shortlisted?.forEach((s) => {
      if (s.user?.name && s.user?.photoURL) map.set(s.user.name, s.user.photoURL);
    });
    // From pitches (fills gaps for creators not yet shortlisted)
    campaign.pitch?.forEach((p) => {
      if (p.user?.name && p.user?.photoURL && !map.has(p.user.name))
        map.set(p.user.name, p.user.photoURL);
    });
    // From campaign log admins
    campaign.campaignLogs?.forEach((log) => {
      if (log.admin?.name && log.admin?.photoURL && !map.has(log.admin.name))
        map.set(log.admin.name, log.admin.photoURL);
    });

    return map;
  }, [campaign]);

  // Build unique creator list for the dropdown filter
  const creatorList = useMemo(() => {
    if (!campaign) return [];
    const names = new Set();
    campaign.shortlisted?.forEach((s) => {
      if (s.user?.name) names.add(s.user.name);
    });
    campaign.pitch?.forEach((p) => {
      if (p.user?.name) names.add(p.user.name);
    });
    return Array.from(names).sort();
  }, [campaign]);

  const classifiedLogs = useMemo(() => {
    if (!campaign?.campaignLogs) return [];

    const logs = [...campaign.campaignLogs]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((log) => {
        const { category, groups } = classifyLog(log.message);
        const performedBy = log.admin?.name || (log.metadata?.systemLabel ? `${log.metadata.systemLabel} System` : 'System');
        return {
          id: log.id,
          createdAt: log.createdAt,
          action: log.message,
          formattedAction: formatLogMessage(log.message, performedBy, { isSystem: !log.admin }),
          formattedSummary: formatLogSummary(log.message, performedBy),
          metadata: log.metadata || null,
          performedBy,
          performerRole: log.admin?.role || (log.admin ? 'admin' : 'system'),
          category,
          groups,
        };
      });

    return deduplicateLogs(logs);
  }, [campaign?.campaignLogs]);

  const actionGroups = useMemo(
    () => buildActionGroups(classifiedLogs.map((log) => log.category)),
    [classifiedLogs]
  );

  // Search, creator and admin filters; the action filter goes on top so its counts can skip it
  const searchedLogs = useMemo(() => {
    const result = filterLogsBySearch(classifiedLogs, searchQuery, creatorFilter);
    return adminFilter ? result.filter((log) => log.performedBy === adminFilter) : result;
  }, [classifiedLogs, searchQuery, creatorFilter, adminFilter]);

  const baseFilteredLogs = useMemo(
    () =>
      actionFilter
        ? searchedLogs.filter((log) => matchesActionFilter(log.category, actionFilter, actionGroups))
        : searchedLogs,
    [searchedLogs, actionFilter, actionGroups]
  );

  // Logs per action for the Actions menu: every other filter applies, the action filter itself doesn't
  const actionCounts = useMemo(
    () =>
      filterLogsByTab(searchedLogs, currentTab).reduce((counts, log) => {
        counts[log.category] = (counts[log.category] || 0) + 1;
        return counts;
      }, {}),
    [searchedLogs, currentTab]
  );

  // Tab counts reflect active filters
  const tabCounts = useMemo(() => getTabCounts(baseFilteredLogs), [baseFilteredLogs]);

  // Staff only (CSM, Finance, superadmin…); creators and clients who acted are left out
  const adminList = useMemo(() => {
    const admins = new Set();
    classifiedLogs.forEach((log) => {
      if (ADMIN_ROLES.includes(log.performerRole)) admins.add(log.performedBy);
    });
    return Array.from(admins).sort();
  }, [classifiedLogs]);

  // Apply tab filter on top of base filtered logs
  const filteredLogs = useMemo(
    () => filterLogsByTab(baseFilteredLogs, currentTab),
    [baseFilteredLogs, currentTab]
  );

  const selectedLog = useMemo(
    () => filteredLogs.find((log) => log.id === selectedLogId) || null,
    [filteredLogs, selectedLogId]
  );

  // Fetch the specific invoice when an invoice log is selected
  const invoiceCategories = ['Invoice', 'Invoice Rejected', 'Invoice Paid', 'Amount Changed'].includes(selectedLog?.category);
  const selectedInvoiceNumber = invoiceCategories ? extractInvoiceInfo(selectedLog?.action)?.invoiceNumber : null;
  const { campaigns: invoices, isLoading: invoicesLoading } = useGetInvoicesByCampId(
    open && invoiceCategories ? campaign?.id : null,
    selectedInvoiceNumber ? { search: selectedInvoiceNumber } : {}
  );

  // Fetch logistics when a logistics log is selected
  const isLogisticsLog = selectedLog?.groups?.includes('logistics');
  const { data: logistics, isLoading: logisticsLoading } = useSWR(
    open && isLogisticsLog && campaign?.id ? `/api/logistics/campaign/${campaign.id}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  const [compact, setCompact] = useState(false);
  const handleListScroll = useCallback(({ scrollOffset }) => {
    setCompact((prev) => (prev ? scrollOffset > EXPAND_AT : scrollOffset > COMPACT_AT));
  }, []);

  // Empty results swap the list out, so nothing is scrolled
  useEffect(() => {
    if (!filteredLogs.length) setCompact(false);
  }, [filteredLogs.length]);

  const handleTabChange = useCallback((v) => {
    setCurrentTab(v);
    setSelectedLogId(null);
  }, []);

  const handleSearchChange = useCallback((e) => {
    setSearchQuery(e.target.value);
    setSelectedLogId(null);
  }, []);

  const handleCreatorFilterChange = useCallback((e) => {
    setCreatorFilter(e.target.value);
    setSelectedLogId(null);
  }, []);

  const handleActionFilterChange = useCallback((e) => {
    setActionFilter(e.target.value);
    setSelectedLogId(null);
  }, []);

  const handleAdminFilterChange = useCallback((e) => {
    setAdminFilter(e.target.value);
    setSelectedLogId(null);
  }, []);

  // From the detail Timeline: if the filters hide that log, clear them so it shows in the list
  const handleJumpToLog = useCallback(
    (id) => {
      if (!filteredLogs.some((log) => log.id === id)) {
        setCurrentTab('all');
        setSearchQuery('');
        setCreatorFilter('');
        setAdminFilter('');
        setActionFilter('');
      }
      setSelectedLogId(id);
    },
    [filteredLogs]
  );

  const campaignImage = campaign?.campaignBrief?.images?.[0] || '';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xl"
      PaperProps={{
        sx: {
          bgcolor: '#F4F4F4',
          borderRadius: 2,
          overflow: 'hidden',
          height: 'min(calc(70vh + 200px), calc(100% - 64px))',
        },
      }}
    >
      {/* ---- Header ---- */}
      <Box sx={{ px: 3, pt: compact ? 2 : 3, pb: 0, position: 'relative', flexShrink: 0, transition: `padding ${EASE}` }}>
        <IconButton
          onClick={onClose}
          sx={{ position: 'absolute', right: 12, top: 12, color: '#636366' }}
        >
          <Iconify icon="eva:close-fill" width={22} />
        </IconButton>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: compact ? 1.5 : 2, mb: compact ? 1.5 : 2.5, transition: `margin ${EASE}` }}>
          {campaignImage ? (
            <Box
              component="img"
              src={campaignImage}
              alt={campaign?.name || 'Campaign'}
              sx={{
                width: compact ? 36 : 56,
                height: compact ? 36 : 56,
                transition: `width ${EASE}, height ${EASE}`,
                borderRadius: 1.5,
                objectFit: 'cover',
                flexShrink: 0,
              }}
            />
          ) : (
            <Avatar
              sx={{
                width: compact ? 36 : 56,
                height: compact ? 36 : 56,
                transition: `width ${EASE}, height ${EASE}`,
                bgcolor: '#e7e7e7',
                color: '#636366',
                fontWeight: 700,
                fontSize: 22,
                borderRadius: 1.5,
              }}
              variant="rounded"
            >
              {campaign?.name ? campaign.name.charAt(0).toUpperCase() : 'C'}
            </Avatar>
          )}

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontFamily: 'fontSecondaryFamily',
                fontSize: compact ? 26 : 40,
                fontWeight: 400,
                transition: `font-size ${EASE}`,
                lineHeight: 1.1,
                color: '#221F20',
              }}
            >
              Activity Log
            </Typography>
            {campaign?.name && (
              <Typography
                variant="body1"
                noWrap
                sx={{
                  color: '#636366',
                  mt: compact ? 0 : 0.25,
                  maxHeight: compact ? 0 : 24,
                  opacity: compact ? 0 : 1,
                  transition: `max-height ${EASE}, opacity ${EASE}, margin ${EASE}`,
                }}
              >
                {campaign.name}
              </Typography>
            )}
          </Box>
        </Box>

        {/* ---- Tabs ---- */}
        <CampaignLogTabs value={currentTab} counts={tabCounts} onChange={handleTabChange} />

        {/* ---- Search & Filters ---- */}
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            mb: compact ? 1.5 : 2,
            transition: `margin ${EASE}`,
            '& .MuiInputBase-root': { height: compact ? 34 : 40, transition: `height ${EASE}` },
            '& .MuiInputBase-input, & .MuiSelect-select': { py: compact ? '5.5px' : '8.5px' },
          }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Search by name or action..."
            value={searchQuery}
            onChange={handleSearchChange}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon="eva:search-fill" width={20} sx={{ color: '#8e8e93' }} />
                </InputAdornment>
              ),
              ...(searchQuery && {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => { setSearchQuery(''); setSelectedLogId(null); }} edge="end">
                      <Iconify icon="mingcute:close-line" width={18} />
                    </IconButton>
                  </InputAdornment>
                ),
              }),
            }}
            sx={{
              flex: 1,
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5,
                bgcolor: '#FFFFFF',
              },
            }}
          />

          {/* Action filter */}
          <CampaignLogActionFilter
            value={actionFilter}
            groups={actionGroups}
            counts={actionCounts}
            onChange={handleActionFilterChange}
          />

          {/* Admin filter */}
          <CampaignLogPersonFilter
            value={adminFilter}
            onChange={handleAdminFilterChange}
            allLabel="All Admins"
            people={adminList}
            photoMap={photoMap}
          />

          {/* Creator filter */}
          <CampaignLogPersonFilter
            value={creatorFilter}
            onChange={handleCreatorFilterChange}
            allLabel="All Creators"
            people={creatorList}
            photoMap={photoMap}
            searchable
          />
        </Box>
      </Box>

      {/* ---- Content: 70/30 split ---- */}
      <DialogContent sx={{ p: 0, flex: 1, minHeight: 0, display: 'flex' }}>
        {/* Left panel — 70% */}
        <Box sx={{ width: '70%', height: '100%', borderRight: '1px solid #E7E7E7' }}>
          {logContextLoading && (
            <Box sx={{ p: 3 }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton
                  key={i}
                  variant="rounded"
                  animation="wave"
                  height={56}
                  sx={{ mb: 1.5, borderRadius: 1.5 }}
                />
              ))}
            </Box>
          )}
          {!logContextLoading && logContextError && (
            <Stack alignItems="center" justifyContent="center" spacing={1.5} sx={{ height: '100%' }}>
              <Typography variant="body2" sx={{ color: '#636366' }}>
                Could not load the campaign log.
              </Typography>
              <Button size="small" variant="outlined" color="inherit" onClick={() => retryLogContext()}>
                Try again
              </Button>
            </Stack>
          )}
          {!logContextLoading && !logContextError && filteredLogs.length > 0 && (
            <CampaignLogTimeline
              logs={filteredLogs}
              photoMap={photoMap}
              selectedLogId={selectedLogId}
              onSelectLog={setSelectedLogId}
              onScroll={handleListScroll}
            />
          )}
          {!logContextLoading && !logContextError && filteredLogs.length === 0 && (
            <CampaignLogEmptyState tab={currentTab} query={searchQuery || creatorFilter || actionFilter} />
          )}
        </Box>

        {/* Right panel — 30% */}
        <Box sx={{ width: '30%', height: '100%', overflow: 'auto' }}>
          <CampaignLogDetailPanel
            log={selectedLog}
            allLogs={classifiedLogs}
            onSelectLog={handleJumpToLog}
            campaign={campaign}
            photoMap={photoMap}
            invoices={invoices}
            invoicesLoading={invoicesLoading}
            logistics={logistics}
            logisticsLoading={logisticsLoading}
          />
        </Box>
      </DialogContent>
    </Dialog>
  );
};

CampaignLog.propTypes = {
  open: PropTypes.bool,
  campaign: PropTypes.object,
  onClose: PropTypes.func,
};
