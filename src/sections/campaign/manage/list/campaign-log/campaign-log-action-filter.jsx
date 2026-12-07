import PropTypes from 'prop-types';

import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';

import Iconify from 'src/components/iconify';

import { getCategoryMeta } from './campaign-log-utils';
import { isGroupFilter } from './campaign-log-action-groups';
import FilterSelect, { CHILD_SX, COUNT_SX, ItemText, IconLabel, SECTION_SX } from './campaign-log-filter-select';

// Rows with no logs under the current filters stay pickable but fade back
const dimSx = (count) => (count ? {} : { color: '#AEAEB2', '& .iconify': { opacity: 0.45 } });

function Count({ value }) {
  return (
    <Box component="span" sx={COUNT_SX}>
      {value}
    </Box>
  );
}

Count.propTypes = {
  value: PropTypes.number,
};

// MUI Select needs its options as direct children, so sections are flattened into one list
function renderOptions(groups, counts) {
  return groups.flatMap((group) => {
    const countOf = (item) => counts[item.value] || 0;
    const total = group.items.reduce((sum, item) => sum + countOf(item), 0);

    if (group.items.length === 1) {
      const [item] = group.items;
      const meta = getCategoryMeta(item.value);
      return (
        <MenuItem key={item.value} value={item.value} sx={{ ...SECTION_SX, ...dimSx(total) }}>
          <Iconify icon={meta.icon} width={16} sx={{ color: meta.color, flexShrink: 0 }} />
          <ItemText>{item.value}</ItemText>
          <Count value={total} />
        </MenuItem>
      );
    }

    const header = (
      <MenuItem key={group.value} value={group.value} sx={{ ...SECTION_SX, ...dimSx(total) }}>
        <Iconify icon={group.icon} width={16} sx={{ color: group.color, flexShrink: 0 }} />
        <ItemText>{group.label}</ItemText>
        <Count value={total} />
      </MenuItem>
    );

    // An empty section collapses to its header so the menu stays short
    if (!total) return [header];

    return [
      header,
      ...group.items.map((item) => {
        const meta = getCategoryMeta(item.value);
        return (
          <MenuItem key={item.value} value={item.value} sx={{ ...CHILD_SX, ...dimSx(countOf(item)) }}>
            <Iconify icon={meta.icon} width={14} sx={{ color: meta.color, flexShrink: 0 }} />
            <ItemText>{item.label}</ItemText>
            <Count value={countOf(item)} />
          </MenuItem>
        );
      }),
    ];
  });
}

export default function CampaignLogActionFilter({ value, groups, counts, onChange }) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const renderValue = (val) => {
    if (isGroupFilter(val)) {
      const group = groups.find((g) => g.value === val);
      return group ? <IconLabel icon={group.icon} color={group.color} text={`All ${group.label.toLowerCase()}`} /> : 'All Actions';
    }
    const meta = getCategoryMeta(val);
    return <IconLabel icon={meta.icon} color={meta.color} text={val} />;
  };

  return (
    <FilterSelect
      value={value}
      onChange={onChange}
      allLabel="All Actions"
      allCount={total}
      renderValue={renderValue}
      minWidth={180}
    >
      {renderOptions(groups, counts)}
    </FilterSelect>
  );
}

CampaignLogActionFilter.propTypes = {
  value: PropTypes.string,
  groups: PropTypes.array.isRequired,
  counts: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
};
