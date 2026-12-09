import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQueryClient } from '@tanstack/react-query';

import { Alert, Stack, Typography } from '@mui/material';

import axiosInstance, { endpoints } from 'src/utils/axios';

import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFTextField } from 'src/components/hook-form';

import { submissionReviewKey } from '../hooks/use-submission-review';

const schema = Yup.object({
  passphrase: Yup.string().required('Please enter the passphrase').max(128),
});

/** Gate for a passphrase-protected link; on success the cookie is set and the review reloads. */
export default function PassphraseForm({ token }) {
  const queryClient = useQueryClient();

  const methods = useForm({ resolver: yupResolver(schema), defaultValues: { passphrase: '' } });
  const {
    setError,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = methods;

  const onSubmit = handleSubmit(async ({ passphrase }) => {
    try {
      await axiosInstance.post(endpoints.submissionReview.unlock(token), { passphrase });
      await queryClient.invalidateQueries({ queryKey: submissionReviewKey(token) });
    } catch (error) {
      setError('passphrase', { message: error?.message || 'Incorrect passphrase' });
    }
  });

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Stack spacing={2} sx={{ width: 1, maxWidth: 360 }}>
        <Typography variant="h5">This review is protected</Typography>
        <Typography variant="body2" color="text.secondary">
          Enter the passphrase you were given with the link.
        </Typography>

        {errors.root?.message && <Alert severity="error">{errors.root.message}</Alert>}

        <RHFTextField name="passphrase" label="Passphrase" type="password" autoFocus />

        <CtaButton type="submit" size="large" fullWidth disabled={isSubmitting}>
          {isSubmitting ? 'Opening…' : 'Open review'}
        </CtaButton>
      </Stack>
    </FormProvider>
  );
}

PassphraseForm.propTypes = {
  token: PropTypes.string.isRequired,
};
