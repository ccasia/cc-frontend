import { useState } from 'react';
import PropTypes from 'prop-types';

import { Box, Stack, Collapse, Typography, CircularProgress } from '@mui/material';

import {
  useGetSourcingConversations,
  useGetSourcingConversationMessages,
} from 'src/hooks/use-get-sourcing-conversations';

import Iconify from 'src/components/iconify';

import { ONYX, BLUE, CARD_BG, MUTED_GREY, BORDER_GREY } from '../constants';

const formatTime = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
};

const ThreadMessages = ({ conversationId }) => {
  const { messages, isLoading } = useGetSourcingConversationMessages(conversationId);

  if (isLoading) {
    return (
      <Stack alignItems="center" sx={{ py: 2 }}>
        <CircularProgress size={18} sx={{ color: BLUE }} />
      </Stack>
    );
  }

  if (!messages.length) {
    return (
      <Typography sx={{ color: MUTED_GREY, fontSize: 12, py: 1.5, px: 2 }}>
        No messages in this thread yet.
      </Typography>
    );
  }

  return (
    <Stack spacing={1} sx={{ px: 2, pb: 2 }}>
      {messages.map((message) => (
        <Box key={message.id} sx={{ p: 1.5, borderRadius: '8px', bgcolor: '#FFFFFF' }}>
          <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 0.25 }}>
            <Typography sx={{ color: ONYX, fontSize: 12, fontWeight: 600 }}>
              @{message.from?.username || 'unknown'}
            </Typography>
            <Typography sx={{ color: MUTED_GREY, fontSize: 11 }}>
              {formatTime(message.created_time)}
            </Typography>
          </Stack>
          <Typography sx={{ color: ONYX, fontSize: 13, lineHeight: '18px' }}>
            {message.message}
          </Typography>
        </Box>
      ))}
    </Stack>
  );
};

ThreadMessages.propTypes = { conversationId: PropTypes.string.isRequired };

/**
 * Partnership inbox: threads from the brand Page's Partnership folder via
 * Meta's Conversations API (pages_read_user_content). Click a thread to read
 * its messages.
 */
export default function SourcingInbox({ enabled }) {
  const { conversations, isLoading } = useGetSourcingConversations({ enabled });
  const [openThreadId, setOpenThreadId] = useState(null);

  if (isLoading) {
    return (
      <Stack alignItems="center" sx={{ py: 10 }}>
        <CircularProgress size={28} sx={{ color: BLUE }} />
      </Stack>
    );
  }

  if (!conversations.length) {
    return (
      <Stack alignItems="center" sx={{ py: 10 }}>
        <Iconify
          icon="material-symbols:forum-outline"
          width={44}
          sx={{ color: MUTED_GREY, mb: 1.5 }}
        />
        <Typography sx={{ color: MUTED_GREY, fontSize: 14, textAlign: 'center' }}>
          No partnership conversations yet. Send a message from the Search tab to start one.
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack spacing={1.5}>
      {conversations.map((thread) => {
        const isOpen = openThreadId === thread.id;
        return (
          <Box key={thread.id} sx={{ borderRadius: '12px', bgcolor: CARD_BG, overflow: 'hidden' }}>
            <Stack
              component="button"
              type="button"
              direction="row"
              alignItems="center"
              onClick={() => setOpenThreadId(isOpen ? null : thread.id)}
              aria-expanded={isOpen}
              sx={{
                width: 1,
                border: 0,
                px: 2,
                py: 1.5,
                gap: 1.25,
                bgcolor: 'transparent',
                cursor: 'pointer',
                textAlign: 'left',
                '&:hover': { bgcolor: '#EFEFEF' },
              }}
            >
              <Iconify
                icon="material-symbols:forum-outline"
                width={18}
                sx={{ color: ONYX, flex: '0 0 auto' }}
              />
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography sx={{ color: ONYX, fontSize: 13, fontWeight: 600 }}>
                  Partnership thread
                </Typography>
                <Typography sx={{ color: MUTED_GREY, fontSize: 11 }}>
                  Updated {formatTime(thread.updated_time)}
                </Typography>
              </Box>
              <Iconify
                icon={isOpen ? 'eva:chevron-up-fill' : 'eva:chevron-down-fill'}
                width={20}
                sx={{ color: MUTED_GREY, flex: '0 0 auto' }}
              />
            </Stack>
            <Collapse in={isOpen} unmountOnExit>
              <Box sx={{ borderTop: `1px solid ${BORDER_GREY}` }}>
                <ThreadMessages conversationId={thread.id} />
              </Box>
            </Collapse>
          </Box>
        );
      })}
    </Stack>
  );
}

SourcingInbox.propTypes = { enabled: PropTypes.bool };
