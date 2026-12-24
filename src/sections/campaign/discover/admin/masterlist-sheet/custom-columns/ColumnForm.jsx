import * as Yup from 'yup';
import PropTypes from 'prop-types';
import { useRef, useState, useEffect } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { useForm, Controller, useFieldArray } from 'react-hook-form';

import {
  Box,
  Menu,
  Stack,
  Tooltip,
  MenuItem,
  ButtonBase,
  IconButton,
  Typography,
  ListItemText,
} from '@mui/material';

import Iconify from 'src/components/iconify';
import CtaButton from 'src/components/cta-button';
import FormProvider, { RHFSelect, RHFCheckbox, RHFTextField } from 'src/components/hook-form';

import { CURRENCIES, FIELD_TYPES, CHOICE_COLORS, FIELD_TYPE_BY_VALUE } from './constants';

const MAX_NAME = 40;
const SELECT_TYPES = ['SELECT', 'MULTI_SELECT'];

const BLUE = '#1340FF';
const BORDER = '#E7E7E7';
const MUTED = '#8E8E93';

const schema = Yup.object({
  name: Yup.string().trim().required('Give the column a name').max(MAX_NAME, 'Too long'),
  type: Yup.string().required(),
  currency: Yup.string(),
  choices: Yup.array().when('type', {
    is: (type) => SELECT_TYPES.includes(type),
    then: (s) =>
      s
        .of(
          Yup.object({
            label: Yup.string().trim().required('Name this option').max(40, 'Too long'),
          })
        )
        .min(1, 'Add at least one option'),
  }),
});

const defaultsFor = (field) => ({
  name: field?.name ?? '',
  type: field?.type ?? 'TEXT',
  currency: field?.options?.currency ?? 'MYR',
  clientVisible: true,
  choices: field?.options?.choices ?? [
    { label: '', color: CHOICE_COLORS[0] },
    { label: '', color: CHOICE_COLORS[1] },
  ],
});

const nextColor = (color) =>
  CHOICE_COLORS[(CHOICE_COLORS.indexOf(color) + 1) % CHOICE_COLORS.length];

const LABEL_SX = { fontSize: 13, fontWeight: 600, color: '#636366', mb: 0.75 };

// What each type is for, shown under the type when it has nothing else to set.
const TYPE_NOTES = {
  TEXT: 'One line of text per creator, e.g. a tracking number.',
  LONG_TEXT: 'Longer text per creator, e.g. a brief or a script. Opens in an editor.',
  DATE: 'A date per creator, picked from a calendar, e.g. a posting date.',
  NUMBER: 'A number per creator, e.g. a product size. Sorts as a number.',
  CHECKBOX: 'A tick per creator, e.g. "Product shipped". Filter by ticked.',
  URL: 'A link per creator, e.g. a Drive folder. Opens in a new tab.',
};

/** The chosen type as a dropdown row; opens the list of types below it. */
function TypeSelect({ value, onChange, locked }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const current = FIELD_TYPE_BY_VALUE[value];

  const row = (
    <ButtonBase
      onClick={locked ? undefined : (e) => setAnchorEl(e.currentTarget)}
      disabled={locked}
      aria-haspopup="listbox"
      aria-expanded={Boolean(anchorEl)}
      sx={{
        width: 1,
        height: 44,
        px: 1.5,
        gap: 1,
        justifyContent: 'flex-start',
        borderRadius: 1,
        border: `1px solid ${anchorEl ? BLUE : BORDER}`,
        bgcolor: locked ? '#FAFAFA' : 'white',
        transition: 'border-color 120ms ease',
        '&:hover': { borderColor: locked ? BORDER : '#C7C7CC' },
        '&.Mui-focusVisible': { boxShadow: '0 0 0 2px rgba(19, 64, 255, 0.3)' },
        '&.Mui-disabled': { opacity: 1 },
      }}
    >
      <Iconify icon={current?.icon} width={18} sx={{ color: '#3A3A3C', flexShrink: 0 }} />
      <Typography
        sx={{ fontSize: 14, fontWeight: 500, color: '#231F20', flex: 1, textAlign: 'left' }}
      >
        {current?.label}
      </Typography>
      <Iconify
        icon={locked ? 'solar:lock-keyhole-minimalistic-linear' : 'solar:alt-arrow-down-linear'}
        width={locked ? 14 : 18}
        sx={{
          color: MUTED,
          transition: 'transform 150ms ease',
          transform: anchorEl ? 'rotate(180deg)' : 'none',
        }}
      />
    </ButtonBase>
  );

  return (
    <>
      {locked ? (
        <Tooltip title="The type can't change once a column exists" placement="top">
          <span>{row}</span>
        </Tooltip>
      ) : (
        row
      )}
      <Menu
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: { sx: { mt: 0.5, width: anchorEl?.offsetWidth, maxHeight: 360 } },
        }}
        MenuListProps={{ role: 'listbox', 'aria-label': 'Column type', dense: true }}
      >
        {FIELD_TYPES.map((type) => (
          <MenuItem
            key={type.value}
            role="option"
            selected={type.value === value}
            aria-selected={type.value === value}
            onClick={() => {
              onChange(type.value);
              setAnchorEl(null);
            }}
            sx={{ gap: 1.25, py: 0.75 }}
          >
            <Iconify icon={type.icon} width={18} sx={{ color: '#636366', flexShrink: 0 }} />
            <ListItemText
              primary={type.label}
              secondary={type.hint}
              primaryTypographyProps={{ fontSize: 13, fontWeight: 600 }}
              secondaryTypographyProps={{ fontSize: 11, noWrap: true }}
            />
            {type.value === value && (
              <Iconify icon="eva:checkmark-fill" width={16} sx={{ color: BLUE, flexShrink: 0 }} />
            )}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

TypeSelect.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  locked: PropTypes.bool,
};

/**
 * Create a custom column, or edit one (`field` set), Lark-style: name, a type dropdown, then the
 * settings that type needs. The type is fixed once created: changing it would mean converting
 * every stored value.
 */
export default function ColumnForm({ field, onCreate, onUpdate, onDelete, onDone, clientToggle }) {
  const isEdit = !!field;
  const [confirmDelete, setConfirmDelete] = useState(false);

  const methods = useForm({ resolver: yupResolver(schema), defaultValues: defaultsFor(field) });
  const {
    control,
    watch,
    setValue,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = methods;
  // keyName keeps RHF's row key off `id`, which holds the option id stored values point at.
  const {
    fields: choiceRows,
    append,
    remove,
  } = useFieldArray({ control, name: 'choices', keyName: 'key' });
  const type = watch('type');
  const choices = watch('choices');

  // Option inputs by row, so a new option can take focus. RHF's own focus can't do it here:
  // RHFTextField hands RHF the TextField's wrapper, not its <input>.
  const optionInputsRef = useRef([]);
  const focusIndexRef = useRef(null);

  useEffect(() => {
    if (focusIndexRef.current === null) return;
    optionInputsRef.current[focusIndexRef.current]?.focus();
    focusIndexRef.current = null;
  }, [choiceRows.length, type]);

  const addOption = () => {
    focusIndexRef.current = choiceRows.length;
    append(
      { label: '', color: CHOICE_COLORS[choiceRows.length % CHOICE_COLORS.length] },
      { shouldFocus: false }
    );
  };

  // Enter moves down the list, adding an option at the end, so options can be typed in one go.
  const handleOptionEnter = (index) => {
    if (index < choiceRows.length - 1) optionInputsRef.current[index + 1]?.focus();
    else addOption();
  };

  const removeOption = (index) => {
    focusIndexRef.current = Math.max(0, index - 1);
    remove(index);
  };

  // Picking a type with options goes straight to typing the first one.
  const changeType = (next) => {
    if (SELECT_TYPES.includes(next) && !SELECT_TYPES.includes(type)) focusIndexRef.current = 0;
    setValue('type', next);
  };

  const onSubmit = handleSubmit(async (data) => {
    const options = {};
    if (SELECT_TYPES.includes(data.type)) {
      options.choices = data.choices.map(({ id, label, color }) => ({ id, label, color }));
    }
    if (data.type === 'CURRENCY') options.currency = data.currency;

    try {
      if (isEdit) {
        await onUpdate(field.id, { name: data.name, options });
      } else {
        await onCreate({
          name: data.name,
          type: data.type,
          options,
          ...(clientToggle && { clientVisible: data.clientVisible }),
        });
      }
      onDone();
    } catch (error) {
      // The hook already showed the server's message.
    }
  });

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await onDelete(field.id);
      onDone();
    } catch (error) {
      setConfirmDelete(false);
    }
  };

  return (
    <FormProvider methods={methods} onSubmit={onSubmit}>
      <Stack spacing={2.25}>
        <Box>
          <Typography component="label" htmlFor="column-name" sx={LABEL_SX} display="block">
            Column name
          </Typography>
          <RHFTextField
            name="name"
            id="column-name"
            placeholder="e.g. Product size, Posting date"
            autoFocus
            size="small"
            inputProps={{ maxLength: MAX_NAME }}
          />
        </Box>

        <Box>
          <Typography sx={LABEL_SX}>Column type</Typography>
          <Controller
            name="type"
            control={control}
            render={({ field: { value } }) => (
              <TypeSelect value={value} onChange={changeType} locked={isEdit} />
            )}
          />
        </Box>

        {/* What this type needs, changing with the type picked above */}
        {SELECT_TYPES.includes(type) && (
          <Stack spacing={1}>
            <Typography sx={{ ...LABEL_SX, mb: 0 }}>Options</Typography>
            {choiceRows.map((row, index) => (
              <Stack key={row.key} direction="row" alignItems="flex-start" spacing={1}>
                <Tooltip title="Change colour" arrow>
                  <ButtonBase
                    aria-label="Change colour"
                    onClick={() =>
                      setValue(`choices.${index}.color`, nextColor(choices?.[index]?.color))
                    }
                    sx={{
                      mt: 1.1,
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      flexShrink: 0,
                      bgcolor: choices?.[index]?.color,
                      boxShadow: 'inset 0 -2px 0 rgba(0,0,0,0.15)',
                    }}
                  />
                </Tooltip>
                <RHFTextField
                  name={`choices.${index}.label`}
                  size="small"
                  placeholder={`Option ${index + 1}`}
                  inputRef={(el) => {
                    optionInputsRef.current[index] = el;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleOptionEnter(index);
                    }
                  }}
                />
                <IconButton
                  aria-label="Remove option"
                  onClick={() => removeOption(index)}
                  disabled={choiceRows.length === 1}
                  sx={{ mt: 0.25 }}
                >
                  <Iconify icon="mingcute:close-line" width={16} />
                </IconButton>
              </Stack>
            ))}
            {errors.choices?.message && (
              <Typography sx={{ fontSize: 12, color: 'error.main' }}>
                {errors.choices.message}
              </Typography>
            )}
            <ButtonBase
              onClick={addOption}
              sx={{
                alignSelf: 'flex-start',
                gap: 0.5,
                px: 0.75,
                py: 0.5,
                borderRadius: 1,
                fontSize: 13,
                fontWeight: 600,
                color: BLUE,
                '&:hover': { bgcolor: 'rgba(19, 64, 255, 0.06)' },
              }}
            >
              <Iconify icon="mingcute:add-line" width={14} />
              Add option
            </ButtonBase>
            {isEdit && (
              <Typography sx={{ fontSize: 12, color: MUTED }}>
                Removing an option empties the cells that use it.
              </Typography>
            )}
          </Stack>
        )}

        {type === 'CURRENCY' && (
          <Box>
            <Typography sx={LABEL_SX}>Currency</Typography>
            <RHFSelect name="currency" size="small">
              {CURRENCIES.map((code) => (
                <MenuItem key={code} value={code}>
                  {code}
                </MenuItem>
              ))}
            </RHFSelect>
          </Box>
        )}

        {TYPE_NOTES[type] && (
          <Typography sx={{ fontSize: 12, color: MUTED, mt: '-8px !important' }}>
            {TYPE_NOTES[type]}
          </Typography>
        )}

        {clientToggle && !isEdit && (
          <Box>
            <Typography sx={{ ...LABEL_SX, mb: 0 }}>Client</Typography>
            <RHFCheckbox
              name="clientVisible"
              label="Show this column to the client"
              sx={{ '& .MuiFormControlLabel-label': { fontSize: 13 } }}
            />
          </Box>
        )}

        <Stack direction="row" alignItems="center" spacing={1} sx={{ pt: 0.5 }}>
          {isEdit && onDelete && (
            <ButtonBase
              onClick={handleDelete}
              sx={{
                px: 1,
                py: 0.5,
                ml: -1,
                borderRadius: 1,
                fontSize: 13,
                fontWeight: 600,
                color: '#D4321C',
                '&:hover': { bgcolor: 'rgba(212, 50, 28, 0.06)' },
              }}
            >
              {confirmDelete ? 'Delete for everyone?' : 'Delete'}
            </ButtonBase>
          )}
          <Box sx={{ flex: 1 }} />
          <CtaButton variant="white" size="small" onClick={onDone} type="button">
            Cancel
          </CtaButton>
          <CtaButton variant="blue" size="small" type="submit" disabled={isSubmitting}>
            {isEdit ? 'Save' : 'Confirm'}
          </CtaButton>
        </Stack>
      </Stack>
    </FormProvider>
  );
}

ColumnForm.propTypes = {
  /** Set to edit an existing column. */
  field: PropTypes.object,
  onCreate: PropTypes.func,
  onUpdate: PropTypes.func,
  onDelete: PropTypes.func,
  /** Called after a successful save, and on Cancel. */
  onDone: PropTypes.func.isRequired,
  /** Offer "Show this column to the client" when creating. */
  clientToggle: PropTypes.bool,
};
