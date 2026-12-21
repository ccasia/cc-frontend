import React from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { formatIncompletePhoneNumber } from 'libphonenumber-js';

import { Box, Stack, MenuItem, TextField } from '@mui/material';

import { RHFSelect, RHFTextField } from 'src/components/hook-form';

import { panelSx, PanelHeader } from './client-detail-ui';

const gridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
  gap: 2.5,
};

const CompanyEditForm = () => {
  const { control } = useFormContext();

  return (
    <Stack spacing={3}>
      <Box sx={panelSx}>
        <PanelHeader title="Company" />
        <Stack spacing={2.5} sx={{ p: 3 }}>
          <Box sx={gridSx}>
            <RHFTextField
              disabled
              name="companyId"
              label="Company ID"
              inputProps={{ style: { fontFamily: 'ui-monospace, SFMono-Regular, monospace' } }}
            />
            <RHFTextField name="companyName" label="Company name" />
          </Box>

          <RHFTextField name="companyAbout" label="About" multiline minRows={3} />

          <Box sx={gridSx}>
            <RHFSelect name="type" label="Client type">
              <MenuItem value="agency">Agency</MenuItem>
              <MenuItem value="directClient">Direct client</MenuItem>
            </RHFSelect>
            <RHFTextField name="companyRegistrationNumber" label="Registration number (optional)" />
          </Box>
        </Stack>
      </Box>

      <Box sx={panelSx}>
        <PanelHeader title="Contact" />
        <Box sx={{ p: 3 }}>
          <Box sx={gridSx}>
            <RHFTextField name="companyEmail" label="Email" />
            <Controller
              name="companyPhone"
              control={control}
              defaultValue=""
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Phone"
                  fullWidth
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  onChange={(event) =>
                    field.onChange(formatIncompletePhoneNumber(event.target.value, 'MY'))
                  }
                />
              )}
            />
            <RHFTextField name="companyWebsite" label="Website" />
            <RHFTextField name="companyAddress" label="Address" />
          </Box>
        </Box>
      </Box>
    </Stack>
  );
};

export default CompanyEditForm;
