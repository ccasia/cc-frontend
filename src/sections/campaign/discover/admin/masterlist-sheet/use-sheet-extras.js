import useSWR from 'swr';
import { useMemo, useCallback } from 'react';

import axiosInstance, { fetcher } from 'src/utils/axios';

const base = (campaignId) => `/api/campaign/${campaignId}/sheet`;

const EMPTY = { options: {}, values: [], statuses: {} };
const NO_VALUES = [];

/**
 * Data the sheet needs beyond the pitch list: per-campaign options for Angle / Recipe,
 * the option picked per creator, and each creator's submission and receipt status.
 */
// `preset` supplies the data instead of fetching it (public approval sheet, no login).
export default function useSheetExtras(campaignId, preset = null) {
  const swr = useSWR(campaignId && !preset ? base(campaignId) : null, fetcher);
  const data = preset || swr.data || EMPTY;
  const { mutate, isLoading } = swr;

  const valuesOf = useMemo(() => {
    const rank = new Map();
    Object.values(data.options || {}).forEach((list) =>
      list.forEach((o, index) => rank.set(o.id, { option: o, index }))
    );
    const map = new Map();
    (data.values || []).forEach((v) => {
      const entry = rank.get(v.optionId);
      if (!entry) return;
      const key = `${v.userId}:${v.column}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    });
    map.forEach((list, key) =>
      map.set(
        key,
        list.sort((a, b) => a.index - b.index).map((e) => e.option)
      )
    );
    return (userId, column) => map.get(`${userId}:${column}`) ?? NO_VALUES;
  }, [data]);

  const setValues = useCallback(
    async (userId, column, optionIds) => {
      const values = (data.values || []).filter(
        (v) => !(v.userId === userId && v.column === column)
      );
      optionIds.forEach((optionId) => values.push({ userId, column, optionId }));
      await mutate(
        async () => {
          await axiosInstance.put(`${base(campaignId)}/values`, { userId, column, optionIds });
          return undefined;
        },
        {
          optimisticData: { ...data, values },
          populateCache: false,
          rollbackOnError: true,
          revalidate: true,
        }
      );
    },
    [campaignId, data, mutate]
  );

  const createOption = useCallback(
    async (column, label, color) => {
      const res = await axiosInstance.post(`${base(campaignId)}/options`, { column, label, color });
      await mutate();
      return res.data;
    },
    [campaignId, mutate]
  );

  const updateOption = useCallback(
    async (optionId, changes) => {
      await axiosInstance.patch(`${base(campaignId)}/options/${optionId}`, changes);
      await mutate();
    },
    [campaignId, mutate]
  );

  const deleteOption = useCallback(
    async (optionId) => {
      await axiosInstance.delete(`${base(campaignId)}/options/${optionId}`);
      await mutate();
    },
    [campaignId, mutate]
  );

  return {
    // Shared empty objects, not `|| {}`: a new object each render would rebuild every row.
    options: data.options || EMPTY.options,
    statuses: data.statuses || EMPTY.statuses,
    valuesOf,
    setValues,
    createOption,
    updateOption,
    deleteOption,
    refresh: mutate,
    isLoading,
  };
}
