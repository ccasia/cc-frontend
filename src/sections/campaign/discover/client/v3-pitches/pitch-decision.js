export const isClientReview = (status) =>
  status === 'SENT_TO_CLIENT' || status === 'SENT_TO_CLIENT_WITH_COMMENTS';

export const adminCanDecide = (status) =>
  status === 'PENDING_REVIEW' || status === 'MAYBE' || isClientReview(status);
