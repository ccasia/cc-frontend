import { useSnackbar } from 'notistack';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useEffect, useCallback } from 'react';

import useSocketContext from 'src/socket/hooks/useSocketContext';

import { fieldKey, clientRefOf, FIELD_TYPE_BY_VALUE } from './constants';
import {
  EMPTY_FIELDS,
  useCreateField,
  useUpdateField,
  useArchiveField,
  useSetFieldValue,
  campaignFieldKeys,
  useSaveClientHidden,
  useAdminCampaignFields,
  useClientCampaignFields,
} from './api';

const errorText = (error, fallback) =>
  (typeof error === 'string' ? error : error?.message) || fallback;

const RIGHT_ALIGNED = ['NUMBER', 'CURRENCY'];
// Cells that hold a chip or a box: clipped without an ellipsis, like the sheet's chip columns.
const CHIP_TYPES = ['SELECT', 'MULTI_SELECT', 'CHECKBOX'];

/** A custom column in the sheet's column shape. */
const toColumn = (field) => ({
  key: fieldKey(field.id),
  label: field.name,
  width: FIELD_TYPE_BY_VALUE[field.type]?.width ?? 180,
  align: RIGHT_ALIGNED.includes(field.type) ? 'right' : undefined,
  chip: CHIP_TYPES.includes(field.type),
  field,
});

const EMPTY_SET = new Set();

/**
 * Custom columns for the Master List Sheet, and which columns the client sees.
 *
 * - `manage`: admins who run the campaign. Every column; can add, edit and fill columns, and pick
 *   what the client sees.
 * - `read`: clients, and admins not on the campaign. The client's copy, read-only.
 * - `preset`: the public approval link, which brings the client's copy with it (no login).
 *
 * `hidesForViewer` leaves out the built-in columns admins hid from the client (clients and the
 * public link only; an admin reading the client's copy still sees every built-in column).
 */
export default function useCustomColumns({ campaignId, mode, preset = null, hidesForViewer }) {
  const { socket } = useSocketContext();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const admin = useAdminCampaignFields(mode === 'manage' ? campaignId : null);
  const client = useClientCampaignFields(mode === 'read' ? campaignId : null);
  const data = (mode === 'preset' ? preset : (admin.data ?? client.data)) || EMPTY_FIELDS;

  const { mutateAsync: saveClientHidden } = useSaveClientHidden(campaignId);
  const { mutateAsync: createFieldAsync } = useCreateField(campaignId);
  const { mutateAsync: updateFieldAsync } = useUpdateField(campaignId);
  const { mutateAsync: archiveFieldAsync } = useArchiveField(campaignId);
  const { mutateAsync: setValueAsync } = useSetFieldValue(campaignId);

  // Someone changed a column, a value or what the client sees. Sent to the campaign room (joined by
  // the sheet's live updates) and the creator-notes rooms.
  const listening = mode !== 'preset' && campaignId;
  useEffect(() => {
    if (!socket || !listening) return undefined;
    const refresh = ({ campaignId: eventCampaignId }) => {
      if (eventCampaignId !== campaignId) return;
      queryClient.invalidateQueries({ queryKey: campaignFieldKeys.all(campaignId) });
    };
    socket.on('campaign-field:changed', refresh);
    return () => socket.off('campaign-field:changed', refresh);
  }, [socket, listening, campaignId, queryClient]);

  const fields = data.fields || EMPTY_FIELDS.fields;
  const columns = useMemo(() => fields.map(toColumn), [fields]);

  // creatorId -> { fieldId: value }
  const valuesByCreator = useMemo(() => {
    const map = new Map();
    (data.values || []).forEach(({ creatorId, fieldId, value }) => {
      if (!map.has(creatorId)) map.set(creatorId, {});
      map.get(creatorId)[fieldId] = value;
    });
    return map;
  }, [data.values]);

  const clientHidden = useMemo(
    () => (mode === 'manage' ? new Set(data.clientHidden || []) : EMPTY_SET),
    [mode, data.clientHidden]
  );
  const hiddenBuiltins = useMemo(
    () => (hidesForViewer ? new Set(data.hiddenBuiltins || []) : EMPTY_SET),
    [hidesForViewer, data.hiddenBuiltins]
  );

  const fail = useCallback(
    (fallback) => (error) => {
      enqueueSnackbar(errorText(error, fallback), { variant: 'error' });
      throw error;
    },
    [enqueueSnackbar]
  );

  const isClientHidden = useCallback((key) => clientHidden.has(clientRefOf(key)), [clientHidden]);

  const toggleClientHidden = useCallback(
    (key) => {
      const ref = clientRefOf(key);
      const next = clientHidden.has(ref)
        ? [...clientHidden].filter((r) => r !== ref)
        : [...clientHidden, ref];
      return saveClientHidden(next).catch(fail("Couldn't save what the client sees"));
    },
    [clientHidden, saveClientHidden, fail]
  );

  const createField = useCallback(
    (body) => createFieldAsync(body).catch(fail("Couldn't create the column")),
    [createFieldAsync, fail]
  );
  const updateField = useCallback(
    (fieldId, body) =>
      updateFieldAsync({ fieldId, ...body }).catch(fail("Couldn't save the column")),
    [updateFieldAsync, fail]
  );
  const archiveField = useCallback(
    (fieldId) => archiveFieldAsync(fieldId).catch(fail("Couldn't delete the column")),
    [archiveFieldAsync, fail]
  );
  // No toast here: the cell editors show the error where it happened (they read `.message`).
  const setValue = useCallback(
    (fieldId, creatorId, value) =>
      setValueAsync({ fieldId, creatorId, value }).catch((error) => {
        throw new Error(errorText(error, "Couldn't save"));
      }),
    [setValueAsync]
  );

  return {
    canManage: mode === 'manage',
    fields,
    columns,
    valuesByCreator,
    hiddenBuiltins,
    isClientHidden,
    toggleClientHidden,
    createField,
    updateField,
    archiveField,
    setValue,
  };
}
