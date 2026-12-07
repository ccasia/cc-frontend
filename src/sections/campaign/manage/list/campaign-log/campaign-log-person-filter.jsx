import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';

import FilterSelect, { ROW_SX, ItemText, PersonAvatar, DIVIDER_ABOVE_SX } from './campaign-log-filter-select';

// Admin / creator filter: "All …" on top, a divider, then one compact row per person
export default function CampaignLogPersonFilter({ value, onChange, allLabel, people, photoMap }) {
  const renderValue = (name) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
      <PersonAvatar name={name} src={photoMap?.get(name)} />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {name}
      </Box>
    </Box>
  );

  return (
    <FilterSelect value={value} onChange={onChange} allLabel={allLabel} renderValue={renderValue}>
      {people.map((name, index) => (
        <MenuItem
          key={name}
          value={name}
          sx={{ ...ROW_SX, ...(index === 0 && DIVIDER_ABOVE_SX) }}
        >
          <PersonAvatar name={name} src={photoMap?.get(name)} />
          <ItemText>{name}</ItemText>
        </MenuItem>
      ))}
    </FilterSelect>
  );
}

CampaignLogPersonFilter.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  allLabel: PropTypes.string.isRequired,
  people: PropTypes.array.isRequired,
  photoMap: PropTypes.instanceOf(Map),
};
