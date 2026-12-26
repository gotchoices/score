// What browsers, Node and React Native all provide. The build uses this instead of any one platform's types.
declare function setTimeout(handler: () => void, ms: number): unknown;
declare function setInterval(handler: () => void, ms: number): unknown;
declare function clearInterval(timer: unknown): void;
declare const console: Record<'info' | 'warn' | 'error', (...values: unknown[]) => void>;
interface AbortSignal { readonly aborted: boolean }
declare const AbortSignal: { timeout(ms: number): AbortSignal };
