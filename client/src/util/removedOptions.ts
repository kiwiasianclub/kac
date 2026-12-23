import { useSyncExternalStore } from "react";
import { getContent, updateContent } from "../api/contentApi";

// Choices that come with the site (the standard role groups, sponsor locations
// and areas) can be taken off the admin forms. They are only hidden from the
// lists: anything already using one keeps working, and it can be put back.
export type OptionKind = "roleGroups" | "sponsorLocations" | "sponsorAreas";
export type RemovedOptions = Record<OptionKind, string[]>;

const CONTENT_ID = "removed-options";
const EMPTY: RemovedOptions = {
  roleGroups: [],
  sponsorLocations: [],
  sponsorAreas: [],
};

let current: RemovedOptions = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const publish = (next: RemovedOptions) => {
  current = next;
  listeners.forEach((listener) => listener());
};

export function parseRemovedOptions(text: unknown): RemovedOptions {
  try {
    const data = JSON.parse(typeof text === "string" ? text : "{}");
    const list = (value: unknown) =>
      Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
    return {
      roleGroups: list(data?.roleGroups),
      sponsorLocations: list(data?.sponsorLocations),
      sponsorAreas: list(data?.sponsorAreas),
    };
  } catch {
    return EMPTY;
  }
}

function load() {
  loading ??= getContent(CONTENT_ID)
    .then((data) => publish(parseRemovedOptions(data?.content)))
    .catch((error) => {
      // "Content not found" just means nothing has been removed yet.
      if (!/not found/i.test(String(error))) loading = null;
    });
  return loading;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
};

// Sponsor areas are listed per location, since names can repeat.
export const areaKey = (location: string, area: string) =>
  `${location}|${area}`;

export function useRemovedOptions() {
  const removed = useSyncExternalStore(subscribe, () => current);

  const change = async (kind: OptionKind, id: string, hide: boolean) => {
    const before = current;
    const rest = before[kind].filter((item) => item !== id);
    const next = { ...before, [kind]: hide ? [...rest, id] : rest };
    publish(next);
    try {
      await updateContent(CONTENT_ID, JSON.stringify(next));
    } catch (error) {
      publish(before);
      throw error;
    }
  };

  return {
    removed,
    remove: (kind: OptionKind, id: string) => change(kind, id, true),
    restore: (kind: OptionKind, id: string) => change(kind, id, false),
  };
}
