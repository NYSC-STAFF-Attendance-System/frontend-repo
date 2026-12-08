"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";

/**
 * "find" hits hand the query to a screen that searches the server - staff,
 * the monthly report, attendance by staff ID. Pages and actions are fixed
 * shortcuts. Nothing here is sample data.
 */
export type SearchKind = "find" | "page" | "action";
export type SearchIntent = "qr";

export type SearchHit = {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  href: string;
  haystack: string;
  badge?: string;
  initials?: string;
};

export const SEARCH_SPARKS = ["QR poster", "monthly report", "export", "settings"] as const;

export const INTENT_HINT: Record<SearchIntent, string> = {
  qr: "Heard: office QR",
};

/** Shortest query worth sending to a server-side search. */
const MIN_FIND_LENGTH = 2;

function findHits(query: string): SearchHit[] {
  const needle = query.trim();
  if (needle.length < MIN_FIND_LENGTH) return [];
  const encoded = encodeURIComponent(needle);
  return [
    {
      id: "find-staff",
      kind: "find",
      title: `“${needle}” in staff`,
      subtitle: "Name or staff ID",
      href: `/admin/staff?q=${encoded}`,
      haystack: needle,
    },
    {
      id: "find-report",
      kind: "find",
      title: `“${needle}” in the monthly report`,
      subtitle: "Name or staff ID",
      href: `/admin/reports?q=${encoded}`,
      haystack: needle,
    },
    {
      id: "find-attendance",
      kind: "find",
      title: `Attendance for staff ID “${needle}”`,
      subtitle: "Sign-ins and sign-outs, last 7 days",
      href: `/admin/attendance?q=${encoded}`,
      haystack: needle,
    },
  ];
}

const PAGES: SearchHit[] = [
  {
    id: "page-dashboard",
    kind: "page",
    title: "Dashboard",
    subtitle: "Today’s attendance pulse",
    href: "/admin",
    haystack: "dashboard home overview",
  },
  {
    id: "page-staff",
    kind: "page",
    title: "Staff",
    subtitle: "Directory, seeding and admin invites",
    href: "/admin/staff",
    haystack: "staff directory seed invite admin register",
  },
  {
    id: "page-attendance",
    kind: "page",
    title: "Attendance",
    subtitle: "Every sign-in and sign-out",
    href: "/admin/attendance",
    haystack: "attendance sign in sign out records late",
  },
  {
    id: "page-reports",
    kind: "page",
    title: "Monthly report",
    subtitle: "Attendance and lateness per staff member",
    href: "/admin/reports",
    haystack: "reports monthly summary punctuality late absent percentage",
  },
  {
    id: "page-settings",
    kind: "page",
    title: "Settings",
    subtitle: "Office and geofence radius",
    href: "/admin/settings",
    haystack: "settings office geofence radius perimeter",
  },
  {
    id: "page-qr",
    kind: "page",
    title: "Office QR code",
    subtitle: "Print and kiosk the station poster",
    href: "/admin/settings/office-qr",
    haystack: "qr poster kiosk scan token regenerate",
  },
];

const ACTIONS: SearchHit[] = [
  {
    id: "action-qr",
    kind: "action",
    title: "Generate office QR",
    subtitle: "Open the station poster",
    href: "/admin/settings/office-qr",
    haystack: "generate qr print poster kiosk",
    badge: "Action",
  },
  {
    id: "action-kiosk",
    kind: "action",
    title: "Lobby kiosk mode",
    subtitle: "Full-screen code for the reception desk",
    href: "/admin/settings/office-qr?view=kiosk",
    haystack: "kiosk lobby display fullscreen",
    badge: "Action",
  },
  {
    id: "action-export",
    kind: "action",
    title: "Export attendance",
    subtitle: "Download records as CSV",
    href: "/admin/attendance",
    haystack: "export csv report download",
    badge: "Action",
  },
  {
    id: "action-today",
    kind: "action",
    title: "Today's attendance",
    subtitle: "Records filtered to today",
    href: "/admin/attendance?dateRange=Today",
    haystack: "today sign in late arrivals",
    badge: "Action",
  },
];

const PLACEHOLDERS = [
  "Search the portal…",
  "Find a staff ID…",
  "Find a name…",
  "Jump to QR poster",
];

const RECENT_KEY = "nysc.admin.search.recent";

function scoreHaystack(haystack: string, needle: string) {
  const hay = haystack.toLowerCase();
  const n = needle.toLowerCase().trim();
  if (!n) return 0;
  const exact = hay.indexOf(n);
  if (exact >= 0) return 120 - exact + n.length * 4;
  // Short queries are intent chips ("late", "QR"). Fuzzy subsequence
  // matching turns those into noise across half the catalog.
  if (n.length <= 4) return 0;

  let cursor = 0;
  let consecutive = 0;
  let last = -2;
  for (const char of n) {
    const found = hay.indexOf(char, cursor);
    if (found < 0) return 0;
    consecutive += found === last + 1 ? 8 : 0;
    last = found;
    cursor = found + 1;
  }
  return 36 + consecutive - last * 0.2;
}

export type TitlePart = { text: string; mark: boolean };

function titleParts(text: string, marks: number[]): TitlePart[] {
  if (marks.length === 0) return [{ text, mark: false }];
  const marked = new Set(marks);
  const parts: TitlePart[] = [];
  let buffer = "";
  let marking = marked.has(0);

  for (let index = 0; index < text.length; index += 1) {
    const mark = marked.has(index);
    if (buffer && mark !== marking) {
      parts.push({ text: buffer, mark: marking });
      buffer = "";
    }
    marking = mark;
    buffer += text[index];
  }

  if (buffer) parts.push({ text: buffer, mark: marking });
  return parts;
}

function matchIndexes(text: string, needle: string): number[] {
  const hay = text.toLowerCase();
  const n = needle.toLowerCase().trim();
  if (!n) return [];
  const exact = hay.indexOf(n);
  if (exact >= 0) return Array.from({ length: n.length }, (_, i) => exact + i);
  const indexes: number[] = [];
  let cursor = 0;
  for (const char of n) {
    const found = hay.indexOf(char, cursor);
    if (found < 0) return [];
    indexes.push(found);
    cursor = found + 1;
  }
  return indexes;
}

function readIntent(needle: string): SearchIntent | null {
  if (/\b(qr|poster|kiosk|scan)\b/i.test(needle)) return "qr";
  return null;
}

type Recent = { title: string; href: string; kind: SearchKind };

const EMPTY_RECENTS: Recent[] = [];
const recentsListeners = new Set<() => void>();
let recentsRaw: string | null = null;
let recentsCache: Recent[] = EMPTY_RECENTS;

function subscribeRecents(onStoreChange: () => void) {
  recentsListeners.add(onStoreChange);
  return () => {
    recentsListeners.delete(onStoreChange);
  };
}

function readRecents(): Recent[] {
  if (typeof window === "undefined") return EMPTY_RECENTS;
  try {
    const raw = window.sessionStorage.getItem(RECENT_KEY);
    if (raw === recentsRaw) return recentsCache;
    recentsRaw = raw;
    recentsCache = raw ? (JSON.parse(raw) as Recent[]) : EMPTY_RECENTS;
    return recentsCache;
  } catch {
    return EMPTY_RECENTS;
  }
}

function writeRecents(items: Recent[]) {
  const next = items.slice(0, 5);
  try {
    const raw = JSON.stringify(next);
    window.sessionStorage.setItem(RECENT_KEY, raw);
    recentsRaw = raw;
    recentsCache = next;
  } catch {
    recentsRaw = null;
    recentsCache = next;
  }
  recentsListeners.forEach((listener) => listener());
}

function subscribeNever() {
  return () => {};
}

function readModKey() {
  return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
}

export function useAdminSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQueryState] = useState("");
  const [active, setActive] = useState(0);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [typedPlaceholder, setTypedPlaceholder] = useState(PLACEHOLDERS[0]);
  const recents = useSyncExternalStore(subscribeRecents, readRecents, () => EMPTY_RECENTS);
  const modKey = useSyncExternalStore(subscribeNever, readModKey, () => "⌘");

  const setQuery = useCallback((value: string) => {
    setQueryState(value);
    setActive(0);
  }, []);

  useEffect(() => {
    if (open) return;
    const id = window.setInterval(() => {
      setPlaceholderIndex((value) => (value + 1) % PLACEHOLDERS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (open) return;
    const full = PLACEHOLDERS[placeholderIndex];
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setTypedPlaceholder(full.slice(0, i));
      if (i >= full.length) window.clearInterval(id);
    }, 36);
    return () => window.clearInterval(id);
  }, [open, placeholderIndex]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, [setQuery]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setOpen((isOpen) => {
        if (isOpen) {
          setQuery("");
          setActive(0);
          return false;
        }
        return true;
      });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setQuery]);

  const intent = useMemo(() => readIntent(query), [query]);

  const results = useMemo(() => {
    const needle = query.trim();
    if (!needle) return [];

    const ranked = [...PAGES, ...ACTIONS]
      .map((hit) => {
        let points = scoreHaystack(`${hit.title} ${hit.subtitle} ${hit.haystack}`, needle);
        if (!points) return null;
        if (intent === "qr" && hit.href.includes("office-qr")) points += 50;
        return {
          hit,
          points,
          titleParts: titleParts(hit.title, matchIndexes(hit.title, needle)),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => b.points - a.points);

    const best = ranked[0]?.points ?? 0;
    const shortcuts = ranked.filter((row) => row.points >= best * 0.55).slice(0, 5);
    // Always offered, after the shortcuts: any name or ID could be a match
    // on the server, and only the server can say.
    const finds = findHits(needle).map((hit) => ({
      hit,
      points: 0,
      titleParts: [{ text: hit.title, mark: false }],
    }));
    return [...shortcuts, ...finds].map((row, index, list) => ({
      ...row,
      showKind: list[index - 1]?.hit.kind !== row.hit.kind,
    }));
  }, [intent, query]);

  const go = useCallback(
    (hit: Pick<SearchHit, "title" | "href" | "kind">) => {
      writeRecents([
        { title: hit.title, href: hit.href, kind: hit.kind },
        ...recents.filter((item) => item.href !== hit.href),
      ]);
      router.push(hit.href);
      close();
    },
    [close, recents, router],
  );

  function onInputKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => Math.min(Math.max(results.length - 1, 0), value + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => Math.max(0, value - 1));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      go(results[active].hit);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  return {
    open,
    setOpen,
    query,
    setQuery,
    active,
    setActive,
    results,
    recents,
    placeholder: typedPlaceholder,
    intent,
    intentHint: intent ? INTENT_HINT[intent] : null,
    modKey,
    onInputKey,
    go,
    close,
    spark: (value: string) => {
      setOpen(true);
      setQuery(value);
    },
  };
}
