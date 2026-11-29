import { writable } from 'svelte/store';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export type Toast = {
  id: string;
  message: string;
  title?: string;
  variant: ToastVariant;
  dismissible: boolean;
};

export type ToastOptions = {
  title?: string;
  variant?: ToastVariant;
  duration?: number;
  dismissible?: boolean;
};

const DEFAULT_DURATION = 5000;
const toastStore = writable<Toast[]>([]);
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let nextId = 0;

export const toasts = { subscribe: toastStore.subscribe };

function dismiss(id: string) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  toastStore.update((items) => items.filter((item) => item.id !== id));
}

function show(message: string, options: ToastOptions = {}) {
  const id = `toast-${Date.now()}-${++nextId}`;
  const duration = options.duration ?? DEFAULT_DURATION;

  toastStore.update((items) => [
    ...items,
    {
      id,
      message,
      title: options.title,
      variant: options.variant ?? 'info',
      dismissible: options.dismissible ?? true,
    },
  ]);

  if (duration > 0) {
    timers.set(id, setTimeout(() => dismiss(id), duration));
  }

  return id;
}

function clear() {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  toastStore.set([]);
}

type VariantOptions = Omit<ToastOptions, 'variant'>;

export const toast = {
  show,
  dismiss,
  clear,
  info: (message: string, options?: VariantOptions) => show(message, { ...options, variant: 'info' }),
  success: (message: string, options?: VariantOptions) => show(message, { ...options, variant: 'success' }),
  warning: (message: string, options?: VariantOptions) => show(message, { ...options, variant: 'warning' }),
  error: (message: string, options?: VariantOptions) => show(message, { ...options, variant: 'error' }),
};
