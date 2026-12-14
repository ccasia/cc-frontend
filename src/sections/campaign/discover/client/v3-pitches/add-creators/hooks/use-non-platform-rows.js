import { useSnackbar } from 'notistack';
import { useRef, useState, useEffect, useCallback } from 'react';

import useGuestExtraction from '../../guest-extraction/use-guest-extraction';
import { parseProfileQuery } from '../../../../admin/masterlist-sheet/profile-search';
import { newIdempotencyKey, saveGuestCreators } from '../../guest-extraction/guest-extraction-api';
import { ACTIONS, ENTRY_MODE, BATCH_SAVE_STATUS } from '../../guest-extraction/creator-row-machine';
import {
  rowSaveResult,
  buildGuestPayload,
  normalizeErrorBody,
} from '../../guest-extraction/automatic-creator-scrape-dialog';

export default function useNonPlatformRows({
  campaign,
  open,
  allowGuests,
  scrapeEnabled,
  conflictOf,
  onUpdated,
}) {
  const { enqueueSnackbar } = useSnackbar();

  const {
    state,
    dispatch,
    setLink,
    fetchRow,
    removeRow,
    duplicateIds,
    eligibleRows,
    applySaveResult,
    completeSuccessfulSave,
  } = useGuestExtraction({
    campaignId: campaign?.id,
    enabled: open && allowGuests,
    kind: 'guest',
    autoFetch: scrapeEnabled,
    recoveryReady: scrapeEnabled,
  });
  const saving = state.batchSaveState === BATCH_SAVE_STATUS.SAVING;

  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [shownIds, setShownIds] = useState(() => new Set());
  useEffect(() => {
    if (!open) return;
    setIdempotencyKey(newIdempotencyKey());
    setShownIds(new Set());
  }, [open]);

  const rows = allowGuests
    ? state.rows.filter((row) => row.profileLink || shownIds.has(row.id))
    : [];

  const revealRow = useCallback(
    (rowId, link) => {
      setShownIds((prev) => new Set(prev).add(rowId));
      setLink(rowId, link);
    },
    [setLink]
  );

  const pendingLink = useRef(null);
  useEffect(() => {
    if (!pendingLink.current) return;
    const spare = state.rows.find((row) => !row.profileLink && !shownIds.has(row.id));
    if (!spare) return;
    const link = pendingLink.current;
    pendingLink.current = null;
    revealRow(spare.id, link);
  }, [state.rows, revealRow, shownIds]);

  const addFromLink = (link) => {
    const spare = state.rows.find((row) => !row.profileLink && !shownIds.has(row.id));
    if (spare) {
      revealRow(spare.id, link);
    } else {
      pendingLink.current = link;
      dispatch({ type: ACTIONS.ADD_ROW });
    }
  };

  const removeLast = () => {
    const last = rows[rows.length - 1];
    if (!last) return false;
    removeRow(last.id);
    setShownIds((prev) => {
      const next = new Set(prev);
      next.delete(last.id);
      return next;
    });
    return true;
  };

  const isAddedBelow = (handle) =>
    rows.some((row) => parseProfileQuery(row.profileLink)?.handle === handle);

  const eligibleIds = new Set(eligibleRows.map((row) => row.id));
  const rowsWithLink = rows.filter((row) => row.profileLink?.trim());
  const rowsToSave = rowsWithLink.filter((row) => eligibleIds.has(row.id) && !conflictOf(row));
  const hasBlocking = rowsWithLink.length > rowsToSave.length;
  const hasRows = rowsWithLink.length > 0;

  const save = async (rowsForSave, action) => {
    const acceptedRowIds = [];
    const rejectedByRowId = {};
    let firstError = null;
    let currentRows = rowsForSave;

    const saveGroup = async (group, key) => {
      currentRows = group;
      const guestCreators = buildGuestPayload(group);
      const response = await saveGuestCreators({
        campaignId: campaign.id,
        guestCreators,
        idempotencyKey: key,
        action,
      });
      const groupResult = rowSaveResult(group, guestCreators, response);
      if (groupResult) {
        acceptedRowIds.push(...groupResult.acceptedRowIds);
        Object.assign(rejectedByRowId, groupResult.rejectedByRowId);
        firstError ||= groupResult.error;
      } else {
        acceptedRowIds.push(...group.map((row) => row.id));
      }
    };

    dispatch({ type: ACTIONS.BATCH_SAVE_STARTED });
    try {
      const automatic = rowsForSave.filter((row) => row.entryMode !== ENTRY_MODE.MANUAL);
      const manual = rowsForSave.filter((row) => row.entryMode === ENTRY_MODE.MANUAL);
      const split = automatic.length > 0 && manual.length > 0;
      if (automatic.length) {
        await saveGroup(automatic, split ? `${idempotencyKey}:0` : idempotencyKey);
      }
      if (manual.length) {
        await saveGroup(manual, split ? `${idempotencyKey}:1` : idempotencyKey);
      }

      if (Object.keys(rejectedByRowId).length > 0) {
        applySaveResult({ acceptedRowIds, rejectedByRowId, error: firstError });
        setIdempotencyKey(newIdempotencyKey());
        enqueueSnackbar(firstError, { variant: 'error' });
        if (acceptedRowIds.length > 0) onUpdated?.();
        return false;
      }

      dispatch({ type: ACTIONS.BATCH_SAVE_SUCCEEDED });
      completeSuccessfulSave();
      onUpdated?.();
      return true;
    } catch (error) {
      const body = normalizeErrorBody(error);
      const saveResult = rowSaveResult(currentRows, buildGuestPayload(currentRows), body);
      if (saveResult) {
        acceptedRowIds.push(...saveResult.acceptedRowIds);
        Object.assign(rejectedByRowId, saveResult.rejectedByRowId);
        firstError ||= saveResult.error;
      }

      const uniqueAcceptedRowIds = [...new Set(acceptedRowIds)];
      const partial = uniqueAcceptedRowIds.length > 0 || Object.keys(rejectedByRowId).length > 0;
      const errorMessage =
        firstError ||
        body?.message ||
        (partial ? 'Some creators could not be added.' : 'Failed to add non-platform creator.');

      if (partial) {
        applySaveResult({
          acceptedRowIds: uniqueAcceptedRowIds,
          rejectedByRowId,
          error: errorMessage,
        });
        setIdempotencyKey(newIdempotencyKey());
        if (uniqueAcceptedRowIds.length > 0) onUpdated?.();
      } else {
        dispatch({ type: ACTIONS.BATCH_SAVE_FAILED, error: body?.message ?? null });
      }
      enqueueSnackbar(errorMessage, { variant: 'error' });
      return false;
    }
  };

  return {
    rows,
    saving,
    hasRows,
    hasBlocking,
    rowsToSave,
    addFromLink,
    removeLast,
    isAddedBelow,
    save,
    machine: { duplicateIds, dispatch, setLink, fetchRow },
  };
}
