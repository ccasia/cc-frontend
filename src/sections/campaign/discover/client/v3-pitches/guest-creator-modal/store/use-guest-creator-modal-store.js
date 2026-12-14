import { create } from 'zustand';

export const emptyGuestForm = {
  name: '',
  followerCount: '',
  engagementRate: '',
  profileLink: '',
  adminComments: '',
};

export const formFromPitch = (pitch) => ({
  name: pitch?.user?.name || '',
  followerCount: pitch?.followerCount || '',
  engagementRate: pitch?.engagementRate || '',
  profileLink: pitch?.user?.creator?.profileLink || '',
  adminComments: pitch?.adminComments || '',
});

export const isFormDirty = (form, pitch) => {
  if (!pitch) return false;
  const saved = formFromPitch(pitch);
  return Object.keys(saved).some((field) => String(form[field] ?? '') !== String(saved[field]));
};

const initialState = {
  form: emptyGuestForm,
  linkStepOpen: false,
  selectedCreatorId: null,
  submitting: false,
  rejectOpen: false,
  rejectionReason: '',
  breakdownOpen: false,
};

export const useGuestCreatorModalStore = create(() => ({ ...initialState }));

const { setState } = useGuestCreatorModalStore;

export const setGuestForm = (form) => setState({ form });
export const setGuestFormField = (field, value) =>
  setState((state) => ({ form: { ...state.form, [field]: value } }));

export const openLinkStep = () => setState({ linkStepOpen: true, selectedCreatorId: null });
export const startLinking = ({ name, profileLink }) =>
  setState({
    form: { ...emptyGuestForm, name: name || '', profileLink: profileLink || '' },
    linkStepOpen: true,
    selectedCreatorId: null,
    submitting: false,
  });
export const closeLinkStep = () => setState({ linkStepOpen: false, selectedCreatorId: null });
export const selectLinkCreator = (selectedCreatorId) => setState({ selectedCreatorId });

export const setGuestSubmitting = (submitting) => setState({ submitting });
export const setRejectOpen = (rejectOpen) => setState({ rejectOpen });
export const setRejectionReason = (rejectionReason) => setState({ rejectionReason });
export const setBreakdownOpen = (breakdownOpen) => setState({ breakdownOpen });

export const closeGuestCreatorDialogs = () =>
  setState({
    linkStepOpen: false,
    selectedCreatorId: null,
    rejectOpen: false,
    rejectionReason: '',
    breakdownOpen: false,
  });

export const resetGuestCreatorModal = () => setState({ ...initialState });
