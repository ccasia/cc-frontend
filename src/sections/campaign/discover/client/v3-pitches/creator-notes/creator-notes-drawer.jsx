import PropTypes from 'prop-types';
import { useSnackbar } from 'notistack';
import React, { useRef, useState, useEffect } from 'react';
import { m, MotionConfig, AnimatePresence } from 'framer-motion';

import {
  Box,
  Stack,
  Drawer,
  Tooltip,
  ButtonBase,
  IconButton,
  Typography,
  CircularProgress,
} from '@mui/material';

import { useAuthContext } from 'src/auth/hooks';

import Iconify from 'src/components/iconify';

import NoteComposer from './note-composer';
import { NoteText, NoteAvatar, NOTE_COLORS, formatNoteTime } from './note-parts';
import {
  NOTE_THREADS,
  usePostCreatorNote,
  useCreatorNoteThread,
  useSetCreatorNotePinned,
  useSetCreatorNotesFollowing,
} from './api';

const labelSx = {
  fontSize: 11,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: NOTE_COLORS.secondary,
};

const EASE = [0.4, 0, 0.2, 1];

// Rises in with a short accent tint, so a note that lands mid-read is easy to spot.
const enterFrom = { opacity: 0, y: 8, backgroundColor: 'rgba(243, 245, 255, 1)' };
const enterTo = {
  opacity: 1,
  y: 0,
  backgroundColor: 'rgba(243, 245, 255, 0)',
  transition: {
    duration: 0.28,
    ease: EASE,
    backgroundColor: { duration: 1.4, delay: 0.3, ease: 'easeOut' },
  },
};
const exitTo = { opacity: 0, scale: 0.98, transition: { duration: 0.18 } };

const getHandle = (user) => {
  const creator = user?.creator;
  const username = creator?.instagramUser?.username || creator?.tiktokUser?.username;
  return username ? `@${username}` : '';
};

const MotionStack = m(Stack);

const TABS = [
  { value: NOTE_THREADS.INTERNAL, label: 'Internal', hint: 'Admins on this campaign only' },
  {
    value: NOTE_THREADS.CLIENT,
    label: 'Client',
    hint: "The client's team. Your replies here are visible to them.",
  },
];

/** Admins' switch between the internal thread and the client's thread. */
function ThreadTabs({ value, counts, onChange }) {
  return (
    <Stack
      direction="row"
      role="tablist"
      aria-label="Comment threads"
      spacing={0.5}
      sx={{ mt: 2, p: 0.375, borderRadius: 1, bgcolor: NOTE_COLORS.surface }}
    >
      {TABS.map((t) => {
        const selected = value === t.value;
        const count = counts?.[t.value];
        return (
          <Tooltip key={t.value} title={t.hint} arrow enterDelay={400}>
            <ButtonBase
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(t.value)}
              sx={{
                flex: 1,
                gap: 0.75,
                py: 0.625,
                borderRadius: 0.75,
                fontSize: 13,
                fontWeight: selected ? 600 : 500,
                color: selected ? NOTE_COLORS.text : NOTE_COLORS.secondary,
                bgcolor: selected ? '#FFFFFF' : 'transparent',
                boxShadow: selected ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                '&.Mui-focusVisible': { outline: `2px solid ${NOTE_COLORS.accent}` },
              }}
            >
              {t.label}
              {count > 0 && (
                <Box component="span" sx={{ fontSize: 12, color: NOTE_COLORS.secondary }}>
                  {count}
                </Box>
              )}
            </ButtonBase>
          </Tooltip>
        );
      })}
    </Stack>
  );
}

ThreadTabs.propTypes = {
  value: PropTypes.string.isRequired,
  counts: PropTypes.object,
  onChange: PropTypes.func.isRequired,
};

function NoteItem({ note, isMine, onPin }) {
  return (
    <MotionStack
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      // Your own notes sit on the right, mirrored
      direction={isMine ? 'row-reverse' : 'row'}
      spacing={1.25}
      sx={{
        '& .note-pin': { opacity: 0 },
        '&:hover .note-pin, &:focus-within .note-pin': { opacity: 1 },
        '@media (hover: none)': { '& .note-pin': { opacity: 1 } },
      }}
    >
      <NoteAvatar user={note.author} />
      <Box sx={{ flex: 1, minWidth: 0, textAlign: isMine ? 'right' : 'left' }}>
        <Stack direction={isMine ? 'row-reverse' : 'row'} alignItems="baseline" spacing={1}>
          <Typography sx={{ fontSize: 13, fontWeight: 600, color: NOTE_COLORS.text }}>
            {note.author?.name}
            {isMine && ' (you)'}
          </Typography>
          <Typography sx={{ fontSize: 12, color: NOTE_COLORS.secondary }}>
            {formatNoteTime(note.createdAt)}
          </Typography>
          <Box sx={{ flex: 1 }} />
          {/* No pinning on the public approval link */}
          {onPin && (
            <ButtonBase
              className="note-pin"
              disableRipple
              onClick={() => onPin(note)}
              sx={{
                fontSize: 12,
                color: NOTE_COLORS.secondary,
                transition: 'opacity 150ms ease',
                '&:hover': { color: NOTE_COLORS.accent },
              }}
            >
              Pin
            </ButtonBase>
          )}
        </Stack>
        <Typography
          sx={{
            mt: 0.375,
            fontSize: 14,
            lineHeight: 1.45,
            color: NOTE_COLORS.text,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
          }}
        >
          <NoteText text={note.text} />
        </Typography>
      </Box>
    </MotionStack>
  );
}

NoteItem.propTypes = {
  note: PropTypes.object.isRequired,
  isMine: PropTypes.bool,
  onPin: PropTypes.func,
};

export default function CreatorNotesDrawer({
  campaignId,
  creator: creatorProp,
  onClose,
  // Admins: the tab to open on (NOTE_THREADS.CLIENT when the client's latest comment is unread).
  initialThread = null,
  // Public approval link (no login): { thread, isLoading, error, refetch, post(text), posting,
  // isMine(note) }. Same drawer, as a plain comment thread: no pinning, following or @mentions.
  external = null,
}) {
  const { user } = useAuthContext();
  const { enqueueSnackbar } = useSnackbar();
  // Keep showing the last creator while the drawer slides out.
  const lastCreatorRef = useRef(creatorProp);
  if (creatorProp) lastCreatorRef.current = creatorProp;
  const creator = lastCreatorRef.current;
  const creatorId = creator?.id;

  // Clients (and link visitors) only have their team's thread; admins switch between two.
  const isClientViewer = user?.role === 'client';
  const showTabs = !external && !isClientViewer;
  // Each time the drawer opens on a creator, start on the tab it was opened for.
  const openKey = creatorProp ? `${creatorProp.id}:${initialThread ?? ''}` : null;
  const [tabState, setTabState] = useState({ key: null, tab: NOTE_THREADS.INTERNAL });
  if (openKey && tabState.key !== openKey) {
    setTabState({ key: openKey, tab: initialThread ?? NOTE_THREADS.INTERNAL });
  }
  const { tab } = tabState;
  const setTab = (value) => setTabState((prev) => ({ ...prev, tab: value }));
  const requestedThread = showTabs ? tab : null;

  // The logged-in hooks stay idle when the link supplies the thread.
  const ownCampaignId = external ? null : campaignId;
  const ownThread = useCreatorNoteThread(ownCampaignId, creatorId, requestedThread);
  const postNote = usePostCreatorNote(ownCampaignId, creatorId);
  const setPinned = useSetCreatorNotePinned(ownCampaignId, creatorId);
  const setFollowing = useSetCreatorNotesFollowing(ownCampaignId, creatorId, requestedThread);
  const { thread, isLoading, error, refetch } = external ?? ownThread;
  const scrollRef = useRef(null);

  const notes = thread?.notes ?? [];
  const pinned = thread?.pinned ?? null;
  const participants = external ? [] : (thread?.participants ?? []);
  const following = thread?.following ?? true;
  const isMine = (note) => (external ? external.isMine(note) : note.author?.id === user?.id);
  const isClientThread = !showTabs || tab === NOTE_THREADS.CLIENT;
  const canPost =
    Boolean(external) || (thread?.canPost ?? (!showTabs || tab === NOTE_THREADS.INTERNAL));
  const canPin = canPost && !(showTabs && tab === NOTE_THREADS.CLIENT);
  // One key per creator and tab: switching tabs jumps, doesn't animate every note in.
  const threadKey = `${creatorId}:${requestedThread ?? 'own'}`;

  // Whatever was there when this thread first loaded does not animate.
  const loadedRef = useRef({ threadKey: null, noteIds: new Set(), pinnedId: null });
  if (thread && loadedRef.current.threadKey !== threadKey) {
    loadedRef.current = {
      threadKey,
      noteIds: new Set([...notes, pinned].filter(Boolean).map((n) => n.id)),
      pinnedId: pinned?.id ?? null,
    };
  }
  const isFresh = (id) => !loadedRef.current.noteIds.has(id);

  const scrolledForRef = useRef(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !thread) return;
    // Jump on open, glide when a note arrives.
    const firstForThread = scrolledForRef.current !== threadKey;
    scrolledForRef.current = threadKey;
    el.scrollTo({ top: el.scrollHeight, behavior: firstForThread ? 'auto' : 'smooth' });
  }, [notes.length, threadKey, thread]);

  const fail = (message) => enqueueSnackbar(message, { variant: 'error' });

  const handlePost = async (body) => {
    try {
      if (external) await external.post(body.text);
      else
        await postNote.mutateAsync(requestedThread ? { ...body, thread: requestedThread } : body);
      return true;
    } catch {
      fail('Could not post the note. Try again.');
      return false;
    }
  };

  const handlePin = (note, pin) =>
    setPinned.mutate(
      { noteId: note.id, pinned: pin },
      { onError: () => fail(pin ? 'Could not pin the note.' : 'Could not unpin the note.') }
    );

  const handleFollow = () =>
    setFollowing.mutate(!following, {
      onError: () => fail('Could not update notifications for this thread.'),
    });

  const renderEmptyText = () => {
    if (showTabs && tab === NOTE_THREADS.CLIENT) {
      return (
        <>
          The client&apos;s team hasn&apos;t commented on {creator?.name} yet.
          <br />
          Their comments show here. You can read them but not reply.
        </>
      );
    }
    if (showTabs) {
      return (
        <>
          No internal notes on {creator?.name} yet.
          <br />
          Only admins on this campaign can see these.
        </>
      );
    }
    return (
      <>
        No comments on {creator?.name} yet.
        <br />
        Anything you write is shared with your team. Cult Creative can read it too.
      </>
    );
  };

  const renderBody = () => {
    if (isLoading) {
      return <CircularProgress size={24} sx={{ m: 'auto' }} />;
    }

    if (error) {
      return (
        <Typography sx={{ m: 'auto', fontSize: 14, color: NOTE_COLORS.secondary }}>
          Could not load notes.{' '}
          <ButtonBase
            onClick={() => refetch()}
            sx={{ fontSize: 'inherit', color: NOTE_COLORS.accent, verticalAlign: 'baseline' }}
          >
            Retry
          </ButtonBase>
        </Typography>
      );
    }

    if (!pinned && notes.length === 0) {
      return (
        <Typography
          sx={{
            m: 'auto',
            textAlign: 'center',
            fontSize: 14,
            lineHeight: 1.5,
            color: NOTE_COLORS.secondary,
          }}
        >
          {renderEmptyText()}
        </Typography>
      );
    }

    return (
      <AnimatePresence initial={false} mode="popLayout">
        {pinned && (
          <Box
            key={`pinned-${pinned.id}`}
            component={m.div}
            layout
            initial={
              pinned.id === loadedRef.current.pinnedId ? false : { opacity: 0, y: -6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.25, ease: EASE } }}
            exit={exitTo}
            sx={{ bgcolor: NOTE_COLORS.surface, borderRadius: 1.25, px: 1.75, py: 1.5 }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography sx={labelSx}>Sidenote · Pinned</Typography>
              {!external && canPin && (
                <ButtonBase
                  disableRipple
                  onClick={() => handlePin(pinned, false)}
                  sx={{ fontSize: 12, color: NOTE_COLORS.accent }}
                >
                  Unpin
                </ButtonBase>
              )}
            </Stack>
            <Typography
              sx={{
                mt: 0.75,
                fontSize: 14,
                lineHeight: 1.45,
                color: NOTE_COLORS.text,
                whiteSpace: 'pre-wrap',
              }}
            >
              <NoteText text={pinned.text} />
            </Typography>
            <Typography sx={{ mt: 0.75, fontSize: 12, color: NOTE_COLORS.secondary }}>
              {pinned.author?.name} · {formatNoteTime(pinned.pinnedAt || pinned.createdAt)}
            </Typography>
          </Box>
        )}

        {notes.map((note) => (
          <Box
            key={note.id}
            component={m.div}
            layout="position"
            initial={isFresh(note.id) ? enterFrom : false}
            animate={enterTo}
            exit={exitTo}
            // Room for the tint to show around the text.
            sx={{ mx: -1, px: 1, py: 0.5, borderRadius: 1 }}
          >
            <NoteItem
              note={note}
              isMine={isMine(note)}
              onPin={external || !canPin ? null : (n) => handlePin(n, true)}
            />
          </Box>
        ))}
      </AnimatePresence>
    );
  };

  return (
    <Drawer
      anchor="right"
      open={Boolean(creatorProp)}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: 440,
          maxWidth: '100vw',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-12px 0 40px rgba(0,0,0,0.12)',
        },
      }}
      slotProps={{ backdrop: { sx: { bgcolor: 'rgba(20,20,24,0.18)' } } }}
    >
      <Box sx={{ px: 3, pt: 2.5, pb: 2, borderBottom: `1px solid ${NOTE_COLORS.border}` }}>
        <Stack direction="row" alignItems="flex-start" spacing={1.5}>
          <NoteAvatar user={creator} size={40} sx={{ color: '#A0A0A6', bgcolor: '#EDEDEF' }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={labelSx}>{showTabs ? 'Notes' : 'Team comments'}</Typography>
            <Typography noWrap sx={{ mt: 0.25, fontSize: 18, color: NOTE_COLORS.text }}>
              {creator?.name}
            </Typography>
            {getHandle(creator) && (
              <Typography sx={{ mt: 0.25, fontSize: 13, color: NOTE_COLORS.secondary }}>
                {getHandle(creator)}
              </Typography>
            )}
          </Box>
          <IconButton
            aria-label="Close notes"
            onClick={onClose}
            sx={{ width: 30, height: 30, borderRadius: 0.875, border: '1px solid #E5E5E5' }}
          >
            <Iconify icon="mingcute:close-line" width={16} />
          </IconButton>
        </Stack>

        {participants.length > 0 && (
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mt: 2 }}>
            <Stack direction="row" sx={{ pl: 0.75 }}>
              {participants.slice(0, 5).map((p) => (
                <Tooltip key={p.id} title={p.name} arrow>
                  <span>
                    <NoteAvatar
                      user={p}
                      size={26}
                      sx={{ ml: -0.75, border: '2px solid #FFFFFF' }}
                    />
                  </span>
                </Tooltip>
              ))}
            </Stack>
            <Typography sx={{ flex: 1, fontSize: 12.5, color: NOTE_COLORS.secondary }}>
              {participants.length} {isClientThread ? 'client' : 'campaign'}{' '}
              {isClientThread ? 'PIC' : 'admin'}
              {participants.length === 1 ? '' : 's'} in this thread
            </Typography>
            <Tooltip
              title={
                following ? 'You get notified about new comments' : 'Only @mentions notify you'
              }
              arrow
            >
              <ButtonBase
                disableRipple
                aria-pressed={following}
                onClick={handleFollow}
                sx={{
                  px: 1.25,
                  py: 0.625,
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 500,
                  border: '1px solid #E5E5E5',
                  color: following ? '#1F8A70' : NOTE_COLORS.secondary,
                }}
              >
                {following ? 'Following' : 'Muted'}
              </ButtonBase>
            </Tooltip>
          </Stack>
        )}

        {showTabs && <ThreadTabs value={tab} counts={thread?.counts} onChange={setTab} />}
      </Box>

      <MotionConfig reducedMotion="user">
        <Stack
          ref={scrollRef}
          spacing={1.25}
          // popLayout positions exiting notes against this box.
          sx={{ position: 'relative', flex: 1, overflowY: 'auto', px: 3, py: 2 }}
        >
          {renderBody()}
        </Stack>
      </MotionConfig>

      {canPost ? (
        <NoteComposer
          key={creatorId}
          participants={participants}
          posting={external ? Boolean(external.posting) : postNote.isPending}
          onSubmit={handlePost}
          {...(isClientViewer && {
            placeholder: 'Add a comment for your team. Type @ to mention.',
            footnote: 'Cult Creative can read this. Creators never see it.',
          })}
          {...(showTabs &&
            tab === NOTE_THREADS.CLIENT && {
              placeholder: "Reply to the client's team. Type @ to mention.",
              allowPin: false,
              footnote: "The client's team sees this. Creators never see it.",
            })}
          {...(external && {
            placeholder: 'Add a comment for your team.',
            allowPin: false,
            footnote: external.footnote,
          })}
        />
      ) : (
        <Box
          sx={{
            px: 3,
            py: 2,
            borderTop: `1px solid ${NOTE_COLORS.border}`,
            fontSize: 13,
            color: NOTE_COLORS.secondary,
            textAlign: 'center',
          }}
        >
          Only the client&apos;s team can post here. Use Internal for notes to other admins.
        </Box>
      )}
    </Drawer>
  );
}

CreatorNotesDrawer.propTypes = {
  campaignId: PropTypes.string,
  /** Null closes the drawer. */
  creator: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  initialThread: PropTypes.oneOf([NOTE_THREADS.INTERNAL, NOTE_THREADS.CLIENT]),
  external: PropTypes.shape({
    thread: PropTypes.object,
    isLoading: PropTypes.bool,
    error: PropTypes.any,
    refetch: PropTypes.func,
    post: PropTypes.func.isRequired,
    posting: PropTypes.bool,
    isMine: PropTypes.func.isRequired,
    footnote: PropTypes.string,
  }),
};
