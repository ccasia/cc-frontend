import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import axiosInstance from 'src/utils/axios';

import { isEmptyValue } from './utils';
import { MASTERLIST_TABLE } from './constants';

const base = (campaignId) => `/api/campaign/${campaignId}/fields`;

export const campaignFieldKeys = {
  all: (campaignId) => ['campaignFields', campaignId],
  admin: (campaignId) => ['campaignFields', campaignId, MASTERLIST_TABLE],
  client: (campaignId) => ['campaignFields', campaignId, MASTERLIST_TABLE, 'client'],
};

export const EMPTY_FIELDS = { fields: [], values: [], clientHidden: [], hiddenBuiltins: [] };

/** Admins: every custom column, every value, and `clientHidden` (column refs the client can't see). */
export function useAdminCampaignFields(campaignId) {
  return useQuery({
    queryKey: campaignFieldKeys.admin(campaignId),
    queryFn: () =>
      axiosInstance
        .get(base(campaignId), { params: { table: MASTERLIST_TABLE } })
        .then((res) => res.data),
    enabled: !!campaignId,
    staleTime: 30_000,
  });
}

/** Clients: custom columns not hidden from them, and `hiddenBuiltins` (sheet column keys to leave out). */
export function useClientCampaignFields(campaignId) {
  return useQuery({
    queryKey: campaignFieldKeys.client(campaignId),
    queryFn: () =>
      axiosInstance
        .get(`${base(campaignId)}/client`, { params: { table: MASTERLIST_TABLE } })
        .then((res) => res.data),
    enabled: !!campaignId,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

// Writes update the admin cache straight away and roll back if the server says no. The socket
// event that follows refetches, so other admins' changes come in too.
const useOptimistic = (campaignId, mutationFn, apply) => {
  const queryClient = useQueryClient();
  const key = campaignFieldKeys.admin(campaignId);

  return useMutation({
    mutationFn,
    onMutate: async (variables) => {
      if (!apply) return undefined;
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (current) => apply(current || EMPTY_FIELDS, variables));
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: campaignFieldKeys.all(campaignId) }),
  });
};

/** Replaces the list of columns hidden from the client. */
export function useSaveClientHidden(campaignId) {
  return useOptimistic(
    campaignId,
    (clientHidden) =>
      axiosInstance
        .put(`${base(campaignId)}/views/${MASTERLIST_TABLE}/client-hidden`, { clientHidden })
        .then((res) => res.data),
    (current, clientHidden) => ({ ...current, clientHidden })
  );
}

export function useSetFieldValue(campaignId) {
  return useOptimistic(
    campaignId,
    ({ fieldId, creatorId, value }) =>
      axiosInstance
        .put(`${base(campaignId)}/${fieldId}/values/${creatorId}`, { value })
        .then((res) => res.data),
    (current, { fieldId, creatorId, value }) => {
      const others = current.values.filter(
        (v) => !(v.fieldId === fieldId && v.creatorId === creatorId)
      );
      return {
        ...current,
        values: isEmptyValue(value) ? others : [...others, { fieldId, creatorId, value }],
      };
    }
  );
}

export function useCreateField(campaignId) {
  return useOptimistic(campaignId, (body) =>
    axiosInstance.post(base(campaignId), body).then((res) => res.data)
  );
}

export function useUpdateField(campaignId) {
  return useOptimistic(
    campaignId,
    ({ fieldId, ...body }) =>
      axiosInstance.patch(`${base(campaignId)}/${fieldId}`, body).then((res) => res.data),
    (current, { fieldId, ...body }) => ({
      ...current,
      fields: current.fields.map((f) => (f.id === fieldId ? { ...f, ...body } : f)),
    })
  );
}

export function useArchiveField(campaignId) {
  return useOptimistic(
    campaignId,
    (fieldId) => axiosInstance.delete(`${base(campaignId)}/${fieldId}`),
    (current, fieldId) => ({
      ...current,
      fields: current.fields.filter((f) => f.id !== fieldId),
      clientHidden: current.clientHidden.filter((ref) => ref !== `field:${fieldId}`),
    })
  );
}
