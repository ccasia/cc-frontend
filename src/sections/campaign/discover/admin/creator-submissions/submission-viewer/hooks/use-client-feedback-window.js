import { useState, useEffect } from 'react';

/**
 * The client's feedback window, as in the client portal (client-feedback-modal.jsx): after a
 * client requests changes, the latest upload gets a feedbackDeadline. Until then anything a
 * client adds is published straight to the team (no drafts); once it passes, client commenting
 * locks. Before that (SENT_TO_CLIENT) client comments are drafts until "Request changes".
 */
const deadlineOf = (submission) =>
  submission?.status === 'CLIENT_FEEDBACK' ? (submission.video?.[0]?.feedbackDeadline ?? null) : null;

export const isClientFeedbackOpen = (submission, now = Date.now()) => {
  const deadline = deadlineOf(submission);
  return Boolean(deadline) && new Date(deadline).getTime() > now;
};

/** { open, expired } for the submission, re-rendering when the window closes. */
export default function useClientFeedbackWindow(submission) {
  const deadline = deadlineOf(submission);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!deadline) return undefined;
    const msLeft = new Date(deadline).getTime() - Date.now();
    if (msLeft <= 0) return undefined;
    // setTimeout overflows past ~24.8 days; re-arms on the next render if so
    const timer = setTimeout(() => setTick((n) => n + 1), Math.min(msLeft + 50, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [deadline]);

  const open = isClientFeedbackOpen(submission);
  return { open, expired: Boolean(deadline) && !open };
}
