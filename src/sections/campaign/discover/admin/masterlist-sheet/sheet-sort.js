export const rankIn = (list, value) => {
  const i = list.indexOf(value);
  return i === -1 ? null : i;
};

export const lower = (v) => (v ? String(v).toLowerCase() : null);

export const numberOrNull = (v) =>
  v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v);

export const compareSortValues = (a, b, dir) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  let result;
  if (typeof a === 'number' && typeof b === 'number') result = a - b;
  else result = String(a).localeCompare(String(b), undefined, { numeric: true });
  return dir === 'desc' ? -result : result;
};

export const nextSort = (sort, key) => {
  if (sort?.key !== key) return { key, dir: 'asc' };
  if (sort.dir === 'asc') return { key, dir: 'desc' };
  return null;
};
