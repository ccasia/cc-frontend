import { create } from 'zustand';

/**
 * "Who's reviewing?" prompt, asked on a visitor's first action (Frame.io-style).
 * requestIdentity() opens the card and resolves true once they've identified, false if they
 * close it, so the action that asked can carry on (or stop) without the visitor retyping it.
 * anchorEl is what they pressed (Send, Reply, Approve…), so the card opens beside it.
 */
export const useReviewIdentityStore = create(() => ({ open: false, anchorEl: null }));

// The actions that ask come from shared viewer hooks that don't know their button, so remember
// the last thing pressed. A press older than this didn't start the current action.
const RECENT_PRESS_MS = 1500;
const ACTION_SELECTOR = 'button, [role="button"], textarea, input';
let lastPress = null;

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (event) => {
      lastPress = { target: event.target, at: Date.now() };
    },
    true
  );
}

// The pressed button, or the focused field for Enter-to-send; null falls back to a corner card
const findAnchor = () => {
  const pressed =
    lastPress && Date.now() - lastPress.at < RECENT_PRESS_MS ? lastPress.target : null;
  const focused = document.activeElement !== document.body ? document.activeElement : null;
  const element = pressed?.isConnected ? pressed : focused;
  return element?.closest?.(ACTION_SELECTOR) ?? null;
};

let pendingResolve = null;

export const requestIdentity = () =>
  new Promise((resolve) => {
    // A second ask while the card is open replaces the first, which backs out
    pendingResolve?.(false);
    pendingResolve = resolve;
    useReviewIdentityStore.setState({ open: true, anchorEl: findAnchor() });
  });

export const settleIdentity = (identified) => {
  pendingResolve?.(identified);
  pendingResolve = null;
  useReviewIdentityStore.setState({ open: false });
};
