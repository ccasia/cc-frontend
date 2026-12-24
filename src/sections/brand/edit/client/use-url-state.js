import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * State kept in a URL query param, so it survives a page refresh and can be shared as a link.
 * The param is dropped when the value is back to its default, keeping the URL clean.
 * Updates replace the history entry, so toggling doesn't fill up the back button.
 *
 * @param {string} key query param name
 * @param {string} defaultValue value when the param is absent
 * @param {string[]} [allowed] accepted values; anything else falls back to the default
 */
export default function useUrlState(key, defaultValue, allowed) {
  const [searchParams, setSearchParams] = useSearchParams();

  const raw = searchParams.get(key);
  const value = raw !== null && (!allowed || allowed.includes(raw)) ? raw : defaultValue;

  const setValue = useCallback(
    (next) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          if (next === defaultValue || next == null) params.delete(key);
          else params.set(key, next);
          return params;
        },
        { replace: true }
      );
    },
    [key, defaultValue, setSearchParams]
  );

  return [value, setValue];
}
