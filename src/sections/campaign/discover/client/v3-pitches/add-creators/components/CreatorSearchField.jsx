import PropTypes from 'prop-types';
import { FixedSizeList } from 'react-window';
import { Children, forwardRef } from 'react';

import { Box, Avatar, TextField, IconButton, Autocomplete } from '@mui/material';

import Iconify from 'src/components/iconify';

import FieldLabel from './FieldLabel';
import { parseProfileQuery } from '../../../../admin/masterlist-sheet/profile-search';
import {
  emailSx,
  ITEM_SIZE,
  OPTION_GAP,
  ellipsisSx,
  CHIP_HEIGHT,
  FIELD_HEIGHT,
  creatorPaperSx,
  creatorAvatarSx,
} from '../constants';

const CreatorListbox = forwardRef((props, ref) => {
  const { children, ...other } = props;
  const items = Children.toArray(children);
  const itemCount = items.length;

  return (
    <div ref={ref} {...other}>
      <FixedSizeList
        height={Math.min(itemCount, 6.5) * ITEM_SIZE - OPTION_GAP}
        width="100%"
        itemSize={ITEM_SIZE}
        itemCount={itemCount}
        overscanCount={5}
      >
        {({ index, style }) => <div style={style}>{items[index]}</div>}
      </FixedSizeList>
    </div>
  );
});

CreatorListbox.propTypes = {
  children: PropTypes.node,
};

function LinkSearchOption({ option, scrapeEnabled }) {
  if (option.kind === 'notice') {
    return (
      <Box sx={{ ...ellipsisSx, fontSize: 13, lineHeight: '18px', color: '#636366' }}>
        {option.message}
      </Box>
    );
  }

  return (
    <>
      <Avatar sx={{ ...creatorAvatarSx, bgcolor: 'rgba(19, 64, 255, 0.08)', color: '#1340FF' }}>
        <Iconify icon="eva:plus-fill" width={16} />
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Box sx={{ ...ellipsisSx, lineHeight: '20px' }}>
          Add @{option.handle} as a non-platform creator
        </Box>
        <Box className="option-description" sx={emailSx}>
          {scrapeEnabled
            ? 'Not on Cult Creative. Their numbers are fetched from the link.'
            : "Not on Cult Creative. You'll enter their numbers."}
        </Box>
      </Box>
    </>
  );
}

LinkSearchOption.propTypes = {
  option: PropTypes.object.isRequired,
  scrapeEnabled: PropTypes.bool,
};

export default function CreatorSearchField({
  row,
  scrapeEnabled,
  creators,
  isInMasterList,
  allowGuests,
  linkSearchOptions,
  onSelect,
  onAddGuest,
}) {
  const searchPlaceholder = allowGuests
    ? 'Search creator or paste profile link...'
    : 'Search creator...';

  return (
    <Box
      sx={{
        flexShrink: 0,
        flexGrow: row.creator ? 0 : 1,
        width: row.creator ? { xs: '100%', md: 210 } : '100%',
      }}
    >
      <FieldLabel text="Select Creators to add" />
      <Autocomplete
        ListboxComponent={CreatorListbox}
        disableListWrap
        value={row.creator}
        onChange={(e, val) => (val?.kind === 'guest' ? onAddGuest(val.link) : onSelect(val))}
        options={creators}
        getOptionLabel={(option) => (option?.kind ? option.link || '' : option?.name || '')}
        getOptionDisabled={(option) => option?.kind === 'notice' || isInMasterList(option)}
        noOptionsText={
          allowGuests ? 'No creator found. Paste their profile link to add them.' : 'No options'
        }
        filterOptions={(options, state) => {
          const profile = allowGuests ? parseProfileQuery(state.inputValue) : null;
          if (profile) {
            return linkSearchOptions(profile, state.inputValue, options);
          }
          if (!state.inputValue) {
            return options.filter((option) => !isInMasterList(option));
          }
          const query = state.inputValue.toLowerCase();

          return options
            .map((option) => {
              const name = (option?.name || '').toLowerCase();
              const email = (option?.email || '').toLowerCase();

              let score = -1;
              if (name.startsWith(query)) score = 3;
              else if (name.includes(query)) score = 2;
              else if (email.startsWith(query)) score = 1;
              else if (email.includes(query)) score = 0;

              return { option, score, name, taken: isInMasterList(option) };
            })
            .filter((item) => item.score >= 0)
            .sort((a, b) => b.score - a.score || a.taken - b.taken || a.name.localeCompare(b.name))
            .map((item) => item.option);
        }}
        isOptionEqualToValue={(option, value) => option?.id === value?.id}
        disableClearable={!!row.creator}
        popupIcon={<Iconify icon="eva:chevron-down-fill" width={20} sx={{ color: '#231F20' }} />}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={row.creator ? '' : searchPlaceholder}
            sx={{
              '&&& .MuiOutlinedInput-root': {
                bgcolor: '#fff',
                height: FIELD_HEIGHT,
                minHeight: FIELD_HEIGHT,
                paddingTop: 0,
                paddingBottom: 0,
                flexWrap: 'nowrap',
                borderRadius: 1,
              },
              '&&& .MuiOutlinedInput-input': {
                display: row.creator ? 'none' : 'block',
                paddingTop: 0,
                paddingBottom: 0,
              },
            }}
            InputProps={{
              ...params.InputProps,
              startAdornment: row.creator ? (
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    height: CHIP_HEIGHT,
                    flexShrink: 0,
                    bgcolor: '#fff',
                    color: '#231F20',
                    border: '1px solid #EBEBEB',
                    boxShadow: 'inset 0px -3px 0px #E7E7E7',
                    borderRadius: '6px',
                    pl: '8px',
                    pr: '6px',
                    fontWeight: 500,
                    fontSize: '13px',
                    lineHeight: '18px',
                    gap: '6px',
                    maxWidth: 170,
                  }}
                >
                  <Avatar
                    src={row.creator?.photoURL}
                    sx={{
                      width: CHIP_HEIGHT - 12,
                      height: CHIP_HEIGHT - 12,
                      fontSize: '0.6875rem',
                      bgcolor: '#e0e0e0',
                      flexShrink: 0,
                    }}
                  >
                    {row.creator?.name?.charAt(0)}
                  </Avatar>
                  <Box
                    component="span"
                    sx={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.creator.name}
                  </Box>
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(null);
                    }}
                    sx={{ p: 0, flexShrink: 0 }}
                  >
                    <Iconify icon="mdi:close" width={16} sx={{ color: '#636366' }} />
                  </IconButton>
                </Box>
              ) : null,
            }}
          />
        )}
        slotProps={{
          paper: { sx: creatorPaperSx },
          popper: { placement: 'bottom-start', sx: { minWidth: 300 } },
        }}
        renderOption={({ key, ...optionProps }, option) =>
          option?.kind ? (
            <li key={key} {...optionProps}>
              <LinkSearchOption option={option} scrapeEnabled={scrapeEnabled} />
            </li>
          ) : (
            <li key={key} {...optionProps}>
              <Avatar src={option?.photoURL} sx={creatorAvatarSx}>
                {option?.name?.charAt(0)}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ ...ellipsisSx, lineHeight: '20px' }}>{option?.name}</Box>
                <Box className="option-description" sx={emailSx}>
                  {option?.email}
                </Box>
              </Box>
              {isInMasterList(option) && (
                <Box
                  component="span"
                  sx={{
                    flexShrink: 0,
                    px: 1,
                    py: 0.25,
                    borderRadius: 0.75,
                    bgcolor: '#F4F4F4',
                    color: '#636366',
                    fontSize: 12,
                    lineHeight: '16px',
                    fontWeight: 500,
                  }}
                >
                  Already in Creator Master List
                </Box>
              )}
            </li>
          )
        }
      />
    </Box>
  );
}

CreatorSearchField.propTypes = {
  row: PropTypes.object.isRequired,
  scrapeEnabled: PropTypes.bool,
  creators: PropTypes.array.isRequired,
  isInMasterList: PropTypes.func.isRequired,
  allowGuests: PropTypes.bool,
  linkSearchOptions: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired,
  onAddGuest: PropTypes.func.isRequired,
};
