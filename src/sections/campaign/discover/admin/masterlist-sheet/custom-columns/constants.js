// Custom columns on the Master List Sheet: admin-made columns for details a campaign needs that
// the built-in columns don't cover. Angle and Recipe are built-in (see ../config.js), not these.

export const MASTERLIST_TABLE = 'masterlist';

// Column types an admin can create. `width` is the column's width in the sheet.
export const FIELD_TYPES = [
  {
    value: 'TEXT',
    label: 'Text',
    icon: 'solar:text-bold',
    width: 200,
    hint: 'One line, e.g. a tracking number',
  },
  {
    value: 'LONG_TEXT',
    label: 'Long text',
    icon: 'solar:document-text-bold',
    width: 240,
    hint: 'Briefs, recipes, scripts',
  },
  {
    value: 'SELECT',
    label: 'Single select',
    icon: 'solar:list-bold',
    width: 180,
    hint: 'Pick one option, e.g. a content format',
  },
  {
    value: 'MULTI_SELECT',
    label: 'Multi-select',
    icon: 'solar:checklist-minimalistic-bold',
    width: 220,
    hint: 'Pick several, e.g. content pillars',
  },
  {
    value: 'DATE',
    label: 'Date',
    icon: 'solar:calendar-bold',
    width: 150,
    hint: 'e.g. posting date',
  },
  {
    value: 'NUMBER',
    label: 'Number',
    icon: 'solar:hashtag-bold',
    width: 130,
    hint: 'e.g. product size',
  },
  {
    value: 'CURRENCY',
    label: 'Currency',
    icon: 'solar:wallet-money-bold',
    width: 150,
    hint: 'An amount in one currency',
  },
  {
    value: 'CHECKBOX',
    label: 'Checkbox',
    icon: 'solar:check-square-bold',
    width: 120,
    hint: 'Yes or no',
  },
  { value: 'URL', label: 'Link', icon: 'solar:link-bold', width: 200, hint: 'e.g. a Drive folder' },
];

export const FIELD_TYPE_BY_VALUE = Object.fromEntries(
  FIELD_TYPES.map((type) => [type.value, type])
);

// Option colours for Single select columns: the outreach status colours, so the chips match.
export const CHOICE_COLORS = [
  '#1340FF',
  '#1ABF66',
  '#FFC702',
  '#8A5AFE',
  '#D4321C',
  '#026D54',
  '#FF3500',
  '#636366',
];

export const CURRENCIES = ['MYR', 'SGD', 'AUD', 'USD', 'IDR', 'PHP', 'THB'];

// Sheet column keys for custom columns: "field:<id>", next to built-in keys like "status".
export const FIELD_KEY_PREFIX = 'field:';
export const fieldKey = (fieldId) => `${FIELD_KEY_PREFIX}${fieldId}`;
export const isFieldKey = (key) => key.startsWith(FIELD_KEY_PREFIX);
export const fieldIdOf = (key) => key.slice(FIELD_KEY_PREFIX.length);

// What the server stores for "hidden from the client": built-in columns as "builtin:<key>",
// custom ones as their "field:<id>" key.
export const clientRefOf = (key) => (isFieldKey(key) ? key : `builtin:${key}`);
