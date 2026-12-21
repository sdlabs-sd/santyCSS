/**
 * santycss/react — hooks and components over santy.js.
 *
 *   import { useModal, Modal, cn } from 'santycss/react';
 *
 * Needs `react` (and `@types/react` for these types) and dist/santy.js
 * loaded on the page.
 */
import type * as React from 'react';
import type santy = require('../../index');
import type { ClassValue } from '../merge/santy-merge';

/** Conflict-aware class merging (the same function as `santycss/merge`). */
export declare function cn(...inputs: ClassValue[]): string;

/** The global `Santy` object, or null until santy.js has loaded (and on the server). */
export declare function useSanty(): santy.SantyRuntime | null;

export interface OverlayOptions {
  /** Open as soon as santy.js is available. */
  defaultOpen?: boolean;
  /** Called after the overlay has opened (santy:shown on the overlay itself). */
  onOpen?: () => void;
  /** Called after the overlay has closed (santy:hidden on the overlay itself). */
  onClose?: () => void;
}

export interface OverlayHandle<T extends HTMLElement = HTMLElement> {
  /** Attach to the overlay element (.modal-overlay, .drawer-overlay, .bottom-sheet). */
  ref: React.MutableRefObject<T | null>;
  isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
}

/** Unmounting the element while open releases the scroll lock, inert and focus trap. */
export declare function useModal<T extends HTMLElement = HTMLDivElement>(options?: OverlayOptions): OverlayHandle<T>;
export declare function useDrawer<T extends HTMLElement = HTMLDivElement>(options?: OverlayOptions): OverlayHandle<T>;
export declare function useBottomSheet<T extends HTMLElement = HTMLDivElement>(options?: OverlayOptions): OverlayHandle<T>;

export interface ThemeHandle {
  theme: string;
  isDark: boolean;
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
  isOpen: boolean;
  open(): void;
  close(): void;
  toggle(): void;
}
export declare function useDisclosure(defaultOpen?: boolean): Disclosure;

type DivProps = React.HTMLAttributes<HTMLElement> & {
  innerRef?: React.Ref<HTMLElement>;
  children?: React.ReactNode;
};
type SimpleComponent = ((props: DivProps) => React.ReactElement | null) & { displayName?: string };

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Adds `btn-{variant}`, e.g. "primary". */
  variant?: string;
  /** Adds `btn-{size}`, e.g. "lg". */
  size?: string;
  /** Material-style press ripple. */
  ripple?: boolean;
}
export declare const Button: ((props: ButtonProps) => React.ReactElement | null) & { displayName?: string };

export declare const Card: SimpleComponent;
export declare const CardHeader: SimpleComponent;
export declare const CardBody: SimpleComponent;
export declare const CardFooter: SimpleComponent;
export declare const Alert: SimpleComponent;
export declare const Badge: SimpleComponent;
export declare const Prose: SimpleComponent;

export interface ModalProps {
  isOpen?: boolean;
  /** Called when the modal closes (Esc, backdrop, a dismiss button). */
  onClose?: () => void;
  /** Clicking the backdrop does not close the modal. */
  staticBackdrop?: boolean;
  className?: string;
  children?: React.ReactNode;
}
/** Controlled modal. Unmounting it while open releases scroll lock, inert and focus trap. */
export declare const Modal: ((props: ModalProps) => React.ReactElement | null) & { displayName?: string };
export declare const ModalBox: SimpleComponent;
export declare const ModalHeader: SimpleComponent;
export declare const ModalBody: SimpleComponent;
export declare const ModalFooter: SimpleComponent;
