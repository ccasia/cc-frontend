import dayjs from 'dayjs';

import { fDate } from 'src/utils/format-time';
import { formatCurrencyAmount } from 'src/utils/currency';

export const choicesAsOptions = (field) =>
  (field?.options?.choices || []).map((c) => ({ value: c.id, label: c.label, color: c.color }));

export const countWords = (text) => (text ? text.trim().split(/\s+/).filter(Boolean).length : 0);

export const isEmptyValue = (value) =>
  value === null ||
  value === undefined ||
  value === '' ||
  value === false ||
  (Array.isArray(value) && value.length === 0);

/** A cell value as plain text, for tooltips, search and the read-only view. Empty → ''. */
export const formatFieldValue = (field, value) => {
  if (isEmptyValue(value)) return '';

  switch (field.type) {
    case 'NUMBER':
      return Number(value).toLocaleString();
    case 'CURRENCY':
      return formatCurrencyAmount(value, field.options?.currency || 'MYR');
    case 'DATE':
      return fDate(dayjs(value).toDate());
    case 'SELECT':
      return field.options?.choices?.find((c) => c.id === value)?.label ?? '';
    case 'MULTI_SELECT':
      return (field.options?.choices || [])
        .filter((c) => Array.isArray(value) && value.includes(c.id))
        .map((c) => c.label)
        .join(', ');
    case 'CHECKBOX':
      return value ? 'Yes' : '';
    case 'URL':
      return String(value).replace(/^https?:\/\/(www\.)?/, '');
    default:
      return String(value);
  }
};

/**
 * What a custom column sorts on: numbers for numbers, dates and options (in the column's option
 * order), text otherwise. null when the cell is empty (empty cells sort last).
 */
export const fieldSortValue = (field, value) => {
  if (isEmptyValue(value)) return null;
  const choiceIndex = (id) => (field.options?.choices || []).findIndex((c) => c.id === id);

  switch (field.type) {
    case 'NUMBER':
    case 'CURRENCY':
      return Number(value);
    case 'DATE':
      return dayjs(value).valueOf();
    case 'SELECT':
      return choiceIndex(value);
    case 'MULTI_SELECT':
      // First picked option, then how many: ids are stored in option order.
      return choiceIndex(value[0]) * 100 + value.length;
    case 'CHECKBOX':
      return 1;
    default:
      return String(value).toLowerCase();
  }
};

/** Custom columns that can be filtered from the header, and their choices. */
export const fieldFilterChoices = (field) => {
  if (field.type === 'SELECT' || field.type === 'MULTI_SELECT') return choicesAsOptions(field);
  if (field.type === 'CHECKBOX') return [{ value: true, label: 'Ticked', color: '#1ABF66' }];
  return null;
};

/** The filter values a cell matches: a multi-select cell matches each option it has. */
export const fieldFilterValues = (field, value) => {
  if (isEmptyValue(value)) return [];
  if (field.type === 'MULTI_SELECT') return value;
  return [value];
};
