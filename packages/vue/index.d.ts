/**
 * santycss/vue — composables and components over santy.js.
 *
 *   import SantyCSS, { useModal, SantyModal } from 'santycss/vue';
 *   app.use(SantyCSS);
 *
 * Needs `vue` 3 and dist/santy.js loaded on the page.
 */
import type { App, ComputedRef, DefineComponent, Ref, ShallowRef } from 'vue';
import type santy = require('../../index');
import type { ClassValue } from '../merge/santy-merge';

export declare function cn(...inputs: ClassValue[]): string;

/** The global `Santy` object; `.value` is null until santy.js has loaded. */
export declare function useSanty(): ShallowRef<santy.SantyRuntime | null>;

export interface OverlayOptions {
  defaultOpen?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface OverlayHandle {
  /** Bind with `ref="el"` on the overlay element. */
  el: Ref<HTMLElement | null>;
  isOpen: Ref<boolean>;
  open(): void;
  close(): void;
  toggle(): void;
}

/** Unmounting the element while open releases the scroll lock, inert and focus trap. */
export declare function useModal(options?: OverlayOptions): OverlayHandle;
export declare function useDrawer(options?: OverlayOptions): OverlayHandle;
export declare function useBottomSheet(options?: OverlayOptions): OverlayHandle;

export interface ThemeHandle {
  theme: Ref<string>;
  isDark: ComputedRef<boolean>;
  setTheme(name: string): void;
  toggle(): void;
  system(): void;
}
export declare function useTheme(): ThemeHandle;

type ToastFn = (message: string, options?: santy.ToastOptions) => santy.ToastHandle | { dismiss(): void };
export interface ToastShow extends ToastFn {
  success: ToastFn;
  error: ToastFn;
  warning: ToastFn;
  info: ToastFn;
}
export declare function useToast(): ToastShow;

export interface Disclosure {
  isOpen: Ref<boolean>;
  open(): void;
  close(): void;
  toggle(): void;
}
export declare function useDisclosure(defaultOpen?: boolean): Disclosure;

type AnyComponent = DefineComponent<{}, {}, any>;

export declare const SantyButton: DefineComponent<{ variant?: string; size?: string; ripple?: boolean }, {}, any>;
export declare const SantyCard: AnyComponent;
export declare const SantyCardHeader: AnyComponent;
export declare const SantyCardBody: AnyComponent;
export declare const SantyCardFooter: AnyComponent;
export declare const SantyAlert: AnyComponent;
export declare const SantyBadge: AnyComponent;
export declare const SantyProse: AnyComponent;
/** `<SantyModal v-model="open">`. Unmounting it while open releases page state. */
export declare const SantyModal: DefineComponent<{ modelValue?: boolean; staticBackdrop?: boolean }, {}, any>;
export declare const SantyModalBox: AnyComponent;

export interface SantyPlugin {
  install(app: App): void;
}
/** `app.use(plugin)` registers every component globally. */
export declare const plugin: SantyPlugin;
/** Same as `plugin.install`, so the default import is itself installable. */
export declare function install(app: App): void;
declare const _default: SantyPlugin;
export default _default;
