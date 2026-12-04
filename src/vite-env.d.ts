/// <reference types="vite/client" />

interface ChromeTabInfo {
  id?: number;
  windowId: number;
  title?: string;
  url?: string;
  lastAccessed?: number;
}

interface ChromeBookmarkNode {
  id: string;
  title: string;
  url?: string;
  dateAdded?: number;
}

interface ChromeHistoryItem {
  id: string;
  url?: string;
  title?: string;
  lastVisitTime?: number;
  visitCount?: number;
}

declare const chrome:
  | {
      storage?: {
        local?: {
          get: (keys: string | string[]) => Promise<Record<string, unknown>>;
          set: (items: Record<string, unknown>) => Promise<void>;
        };
        onChanged?: {
          addListener: (
            cb: (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void,
          ) => void;
        };
      };
      runtime?: {
        sendMessage?: (message: unknown) => Promise<unknown>;
        getURL?: (path: string) => string;
        onInstalled?: { addListener: (cb: () => void) => void };
        onStartup?: { addListener: (cb: () => void) => void };
        onMessage?: {
          addListener: (
            cb: (
              message: unknown,
              sender: unknown,
              sendResponse: (response?: unknown) => void,
            ) => boolean | void,
          ) => void;
        };
      };
      alarms?: {
        clearAll: () => Promise<boolean>;
        create: (name: string, alarmInfo: { when: number }) => void;
        onAlarm: { addListener: (cb: (alarm: { name: string }) => void) => void };
      };
      notifications?: {
        create: (
          notificationId: string,
          options: {
            type: "basic";
            iconUrl: string;
            title: string;
            message: string;
            priority?: number;
          },
        ) => void;
      };
      action?: {
        onClicked: { addListener: (cb: () => void) => void };
      };
      permissions?: {
        request: (permissions: { origins?: string[]; permissions?: string[] }) => Promise<boolean>;
        contains?: (permissions: { origins?: string[]; permissions?: string[] }) => Promise<boolean>;
      };
      tabs?: {
        create: (createProperties: Record<string, unknown>) => Promise<unknown>;
        query?: (queryInfo: Record<string, unknown>) => Promise<ChromeTabInfo[]>;
        update?: (tabId: number, updateProperties: { active?: boolean }) => Promise<unknown>;
        getCurrent?: () => Promise<ChromeTabInfo | undefined>;
        remove?: (tabId: number) => Promise<void>;
      };
      windows?: {
        update: (windowId: number, updateInfo: { focused?: boolean }) => Promise<unknown>;
      };
      bookmarks?: {
        search: (query: string) => Promise<ChromeBookmarkNode[]>;
        getRecent: (numberOfItems: number) => Promise<ChromeBookmarkNode[]>;
      };
      history?: {
        search: (query: { text: string; maxResults?: number; startTime?: number }) => Promise<ChromeHistoryItem[]>;
      };
    }
  | undefined;
