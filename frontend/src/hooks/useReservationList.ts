import { useCallback, useEffect, useRef, useState } from "react";
import { listAllReservations, listReservations, type ReservationScope } from "../api/reservations";
import { describeError } from "../api/client";
import { useReservations } from "../context/ReservationsContext";
import type { Reservation, ReservationStatus, ReservationType } from "../types/reservation";
import { useDebouncedValue } from "./useDebouncedValue";

export interface ReservationFilterValues {
  search: string;
  /** "all" or a reservation type. */
  type: string;
  /** "all" or a reservation status. */
  status: string;
  from?: string;
  to?: string;
}

const PAGE_SIZE = 24;
const SEARCH_DEBOUNCE_MS = 300;

function toQuery(scope: ReservationScope, filters: ReservationFilterValues, search: string) {
  return {
    scope,
    ...(search ? { search } : {}),
    ...(filters.type !== "all" ? { type: filters.type as ReservationType } : {}),
    ...(filters.status !== "all" ? { status: filters.status as ReservationStatus } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  };
}

interface ListState {
  items: Reservation[];
  total: number;
  page: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

const INITIAL: ListState = { items: [], total: 0, page: 0, loading: true, loadingMore: false, error: null };

/** Server-filtered, server-paginated reservations. Filters run in the API; the first page replaces the list, `loadMore` appends. */
export function useReservationList(scope: ReservationScope, filters: ReservationFilterValues, enabled = true) {
  const { version } = useReservations();
  const search = useDebouncedValue(filters.search.trim(), SEARCH_DEBOUNCE_MS);
  const [state, setState] = useState<ListState>(INITIAL);
  const latest = useRef(0);
  const query = toQuery(scope, filters, search);
  const key = JSON.stringify([query, version, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const requestId = ++latest.current;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    listReservations({ ...query, page: 1, pageSize: PAGE_SIZE })
      .then((result) => {
        if (requestId !== latest.current) return;
        setState({ items: result.data, total: result.total, page: 1, loading: false, loadingMore: false, error: null });
      })
      .catch((error: unknown) => {
        if (requestId !== latest.current) return;
        setState((prev) => ({ ...prev, loading: false, error: describeError(error) }));
      });
    // `key` captures every query input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loadMore = useCallback(async () => {
    if (state.loading || state.loadingMore || state.items.length >= state.total) return;
    const requestId = latest.current;
    setState((prev) => ({ ...prev, loadingMore: true }));
    try {
      const result = await listReservations({ ...query, page: state.page + 1, pageSize: PAGE_SIZE });
      if (requestId !== latest.current) return;
      setState((prev) => {
        const known = new Set(prev.items.map((item) => item.id));
        return {
          ...prev,
          items: [...prev.items, ...result.data.filter((item) => !known.has(item.id))],
          total: result.total,
          page: prev.page + 1,
          loadingMore: false,
        };
      });
    } catch (error) {
      if (requestId !== latest.current) return;
      setState((prev) => ({ ...prev, loadingMore: false, error: describeError(error) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);

  return {
    items: state.items,
    total: state.total,
    loading: state.loading,
    loadingMore: state.loadingMore,
    error: state.error,
    hasMore: state.items.length < state.total,
    loadMore,
  };
}

/** Every reservation inside a date window (e.g. the calendar's visible month), with the same filters applied by the API. */
export function useReservationRange(scope: ReservationScope, filters: ReservationFilterValues, from: string, to: string, enabled = true) {
  const { version } = useReservations();
  const search = useDebouncedValue(filters.search.trim(), SEARCH_DEBOUNCE_MS);
  const [items, setItems] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  // The window narrows (never widens) the user's own date filter.
  const effectiveFrom = filters.from && filters.from > from ? filters.from : from;
  const effectiveTo = filters.to && filters.to < to ? filters.to : to;
  const key = JSON.stringify([scope, search, filters.type, filters.status, effectiveFrom, effectiveTo, version, enabled]);

  useEffect(() => {
    if (!enabled || !from || !to) return;
    const requestId = ++latest.current;
    setLoading(true);
    setError(null);
    if (effectiveFrom > effectiveTo) {
      setItems([]);
      setLoading(false);
      return;
    }
    listAllReservations(toQuery(scope, { ...filters, from: effectiveFrom, to: effectiveTo }, search))
      .then((result) => {
        if (requestId !== latest.current) return;
        setItems(result);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (requestId !== latest.current) return;
        setError(describeError(e));
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { items, loading, error };
}
