/// <reference types="vite/client" />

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
      };
      tabs?: {
        create: (createProperties: Record<string, unknown>) => Promise<unknown>;
      };
    }
  | undefined;
