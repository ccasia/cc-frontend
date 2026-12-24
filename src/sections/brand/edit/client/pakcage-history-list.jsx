import PropTypes from 'prop-types';
import React, { useMemo } from 'react';

import {
  Box,
  Table,
  Button,
  Collapse,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '@mui/material';

import Iconify from 'src/components/iconify';
import Scrollbar from 'src/components/scrollbar';

import useUrlState from './use-url-state';
import PackageHistoryRow from './package-history-row';
import {
  UI,
  tableSx,
  panelSx,
  EmptyRow,
  PanelHeader,
  PanelFooter,
  panelBodySx,
  SectionLabel,
  linkButtonSx,
  smallButtonSx,
} from './client-detail-ui';

const HEAD = [
  { id: 'package', label: 'Package' },
  { id: 'value', label: 'Value', align: 'right', width: 160 },
  { id: 'used', label: 'Used', align: 'right', width: 100 },
  { id: 'available', label: 'Available', align: 'right', width: 120 },
  { id: 'validity', label: 'Validity', width: 180 },
  { id: 'actions', label: '', align: 'right', width: 100 },
];

// Both tables share fixed column widths so the history rows line up under the active ones
const fixedTableSx = { minWidth: 760, tableLayout: 'fixed', ...tableSx };

const ColumnWidths = () => (
  <colgroup>
    {HEAD.map((cell) => (
      <col key={cell.id} style={cell.width ? { width: cell.width } : undefined} />
    ))}
  </colgroup>
);

const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

const PackageHistoryList = ({ dataFiltered, onRefresh, onAdd }) => {
  const [historyView, setHistoryView] = useUrlState('history', 'closed', ['open']);
  const showHistory = historyView === 'open';

  const all = useMemo(() => [...(dataFiltered || [])].sort(byNewest), [dataFiltered]);
  const active = useMemo(() => all.filter((sub) => sub.status === 'ACTIVE'), [all]);
  const past = useMemo(() => all.filter((sub) => sub.status !== 'ACTIVE'), [all]);

  const renderToggle = (
    <Button
      disableRipple
      onClick={() => setHistoryView(showHistory ? 'closed' : 'open')}
      endIcon={
        <Iconify
          icon="eva:chevron-down-fill"
          width={18}
          sx={{
            transition: 'transform 0.25s ease',
            transform: showHistory ? 'rotate(180deg)' : 'none',
          }}
        />
      }
      sx={{ ...linkButtonSx, '& .MuiButton-endIcon': { ml: 0.25 } }}
    >
      {showHistory ? 'Hide history' : 'View history'}
    </Button>
  );

  return (
    <Box sx={panelSx}>
      <PanelHeader title="Packages">
        {onAdd && (
          <Button onClick={onAdd} sx={smallButtonSx}>
            Add package
          </Button>
        )}
      </PanelHeader>

      <Box sx={panelBodySx}>
        <Scrollbar>
          <Table sx={fixedTableSx}>
            <ColumnWidths />
            <TableHead>
              <TableRow>
                {HEAD.map((cell) => (
                  <TableCell key={cell.id} align={cell.align}>
                    {cell.label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {active.length ? (
                active.map((row) => (
                  <PackageHistoryRow key={row.id} row={row} onEditSuccess={onRefresh} />
                ))
              ) : (
                <EmptyRow colSpan={HEAD.length}>
                  {all.length ? 'No active package.' : 'No package is connected yet.'}
                </EmptyRow>
              )}
            </TableBody>
          </Table>

          <Collapse in={showHistory} timeout="auto" unmountOnExit>
            {/* Hide history sits here, at the top of the section, above the Edit column */}
            <Box
              sx={{
                pt: 3,
                pb: 1.25,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: `1px solid ${UI.border}`,
              }}
            >
              <SectionLabel sx={{ fontWeight: 600, letterSpacing: 0 }}>History</SectionLabel>
              {renderToggle}
            </Box>
            <Table sx={fixedTableSx}>
              <ColumnWidths />
              <TableBody>
                {past.map((row) => (
                  <PackageHistoryRow key={row.id} row={row} onEditSuccess={onRefresh} />
                ))}
              </TableBody>
            </Table>
          </Collapse>
        </Scrollbar>
      </Box>

      <PanelFooter
        summary={`${active.length} active package${active.length === 1 ? '' : 's'}${
          past.length ? ` · ${past.length} past` : ''
        }`}
      >
        {past.length > 0 && !showHistory && renderToggle}
      </PanelFooter>
    </Box>
  );
};

export default PackageHistoryList;

PackageHistoryList.propTypes = {
  dataFiltered: PropTypes.array,
  onRefresh: PropTypes.func,
  onAdd: PropTypes.func,
};
