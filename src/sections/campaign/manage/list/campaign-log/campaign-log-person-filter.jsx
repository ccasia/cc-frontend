import PropTypes from 'prop-types';
import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';

import FilterSelect, { ROW_SX, ItemText, NoMatches, PersonAvatar, DIVIDER_ABOVE_SX } from './campaign-log-filter-select';

// Admin / creator filter: "All …" on top, a divider, then one compact row per person
export default function CampaignLogPersonFilter({ value, onChange, allLabel, people, photoMap, searchable }) {
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // The picked name stays in the list so Select always has a matching option
    return q ? people.filter((name) => name === value || name.toLowerCase().includes(q)) : people;
  }, [people, query, value]);

  const renderValue = (name) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
      <PersonAvatar name={name} src={photoMap?.get(name)} />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {name}
      </Box>
    </Box>
  );

  return (
    <FilterSelect
      value={value}
      onChange={onChange}
      allLabel={allLabel}
      renderValue={renderValue}
      {...(searchable && { search: query, onSearchChange: setQuery, searchPlaceholder: 'Search by name' })}
    >
      {shown.map((name, index) => (
        <MenuItem
          key={name}
          value={name}
          sx={{ ...ROW_SX, ...(index === 0 && DIVIDER_ABOVE_SX) }}
        >
          <PersonAvatar name={name} src={photoMap?.get(name)} />
          <ItemText>{name}</ItemText>
        </MenuItem>
      ))}
      {!shown.some((name) => name !== value) && query && <NoMatches />}
    </FilterSelect>
  );
}

CampaignLogPersonFilter.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  allLabel: PropTypes.string.isRequired,
  people: PropTypes.array.isRequired,
  photoMap: PropTypes.instanceOf(Map),
  searchable: PropTypes.bool,
};
