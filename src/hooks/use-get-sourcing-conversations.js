import useSWR from 'swr';
import { useMemo } from 'react';

import { fetcher, endpoints } from 'src/utils/axios';

/** Partnership conversation threads from the brand Page inbox (Meta Conversations API). */
export const useGetSourcingConversations = ({ enabled = true } = {}) => {
  const { data, isLoading, mutate, error } = useSWR(
    enabled ? endpoints.sourcing.conversations : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  return useMemo(
    () => ({
      conversations: data?.data || [],
      isLoading,
      mutate,
      isError: error,
    }),
    [data, isLoading, mutate, error]
  );
};

/** Messages inside one partnership thread. */
export const useGetSourcingConversationMessages = (conversationId) => {
  const { data, isLoading, mutate, error } = useSWR(
    conversationId ? endpoints.sourcing.conversationMessages(conversationId) : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  return useMemo(
    () => ({
      messages: data?.data || [],
      isLoading,
      mutate,
      isError: error,
    }),
    [data, isLoading, mutate, error]
  );
};

export default useGetSourcingConversations;
