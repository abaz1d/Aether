/// <reference types="vite/client" />

declare const chrome:
  | {
      storage?: {
        local?: {
          get: (keys: string | string[]) => Promise<Record<string, unknown>>;
          set: (items: Record<string, unknown>) => Promise<void>;
        };
      };
      runtime?: {
        sendMessage?: (message: unknown) => Promise<unknown>;
      };
    }
  | undefined;
