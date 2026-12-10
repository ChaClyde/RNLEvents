import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import Spinner from "../Spinner/Spinner";

export const LAZY_LIST_SIZE = 15;

const LOAD_PAUSE_MS = 350;

export function LazyLoadSpinner({
  sentinelRef,
}: {
  sentinelRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={sentinelRef}
      className="mt-3 flex justify-center py-2"
      aria-live="polite"
    >
      <Spinner size="sm" />
    </div>
  );
}

export function useLazyList<T>(items: readonly T[]) {
  const [visibleCount, setVisibleCount] = useState(LAZY_LIST_SIZE);
  const [trackedItems, setTrackedItems] = useState(items);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const pendingRef = useRef<number | null>(null);

  if (trackedItems !== items) {
    setTrackedItems(items);
    setVisibleCount(LAZY_LIST_SIZE);
    setLoadingMore(false);
    if (pendingRef.current !== null) {
      window.clearTimeout(pendingRef.current);
      pendingRef.current = null;
    }
  }

  const visible = useMemo(
    () => items.slice(0, visibleCount),
    [items, visibleCount],
  );
  const hasMore = visible.length < items.length;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loadingMore) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting) || pendingRef.current !== null) {
          return;
        }

        setLoadingMore(true);
        pendingRef.current = window.setTimeout(() => {
          pendingRef.current = null;
          setVisibleCount((count) =>
            Math.min(count + LAZY_LIST_SIZE, items.length),
          );
          setLoadingMore(false);
        }, LOAD_PAUSE_MS);
      },
      { rootMargin: "48px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, items, loadingMore, visibleCount]);

  useEffect(() => {
    return () => {
      if (pendingRef.current !== null) {
        window.clearTimeout(pendingRef.current);
      }
    };
  }, []);

  return {
    visible,
    hasMore,
    shown: visible.length,
    total: items.length,
    sentinelRef,
  };
}

export function LazyListFooter({
  shown,
  total,
  hasMore,
  noun,
  sentinelRef,
  className,
}: {
  shown: number;
  total: number;
  hasMore: boolean;
  noun: string;
  sentinelRef: RefObject<HTMLDivElement | null>;
  className?: string;
}) {
  if (total === 0) {
    return null;
  }

  return (
    <div
      className={
        className ?? "border-t border-[#E5E8EF] px-5 py-4"
      }
    >
      <p className="text-sm text-[#5B6678]">
        Showing {shown} of {total} {noun}
      </p>
      {hasMore ? <LazyLoadSpinner sentinelRef={sentinelRef} /> : null}
    </div>
  );
}

export function useLoadMoreSentinel(enabled: boolean, onLoadMore: () => void) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !enabled) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMoreRef.current();
        }
      },
      { rootMargin: "48px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return sentinelRef;
}
