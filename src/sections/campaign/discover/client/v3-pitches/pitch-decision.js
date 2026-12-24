export const isClientReview = (status) =>
  status === 'SENT_TO_CLIENT' || status === 'SENT_TO_CLIENT_WITH_COMMENTS';

export const canDecideForClient = (user) => {
  const roleName = (user?.admin?.role?.name || '').trim().toLowerCase();
  return (
    user?.role === 'superadmin' ||
    ['god', 'advanced'].includes(user?.admin?.mode) ||
    roleName === 'csl' ||
    roleName.includes('cs lead')
  );
};

export const adminCanDecide = (status, user) =>
  status === 'PENDING_REVIEW' ||
  status === 'MAYBE' ||
  (isClientReview(status) && canDecideForClient(user));
