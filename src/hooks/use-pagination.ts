import { useCallback, useState } from "react";

/**
 * Page-number pagination state for lists backed by DRF PageNumberPagination.
 * Changing `resetKey` (search, filters, sort) returns to page 1; changing the
 * page size does too, so the first row on screen stays meaningful.
 */
export function usePagination(resetKey: string, defaultPageSize = 25) {
  const [state, setState] = useState({ key: resetKey, page: 1, pageSize: defaultPageSize });
  const page = state.key === resetKey ? state.page : 1;

  const setPage = useCallback((p: number) => setState((s) => ({ ...s, key: resetKey, page: Math.max(1, p) })), [resetKey]);
  const setPageSize = useCallback((size: number) => setState({ key: resetKey, page: 1, pageSize: size }), [resetKey]);

  return { page, pageSize: state.pageSize, setPage, setPageSize };
}
