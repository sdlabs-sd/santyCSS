// A component-library theme object: class lists live in plain strings.
export const theme = {
  modal: {
    root: {
      base: 'fixed inset-x-0 top-0 z-50 h-screen overflow-y-auto overflow-x-hidden md:inset-0 md:h-full',
      show: { on: 'flex bg-gray-900/50 dark:bg-gray-900/80', off: 'hidden' },
      sizes: { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl', '2xl': 'max-w-2xl' },
      positions: { 'top-left': 'items-start justify-start', center: 'items-center justify-center' },
    },
    content: {
      base: 'relative h-full w-full p-4 md:h-auto',
      inner: 'relative flex max-h-[90dvh] flex-col rounded-lg bg-white shadow-sm dark:bg-gray-700',
    },
    header: {
      base: 'flex items-start justify-between rounded-t border-b p-5 dark:border-gray-600',
      title: 'text-xl font-medium text-gray-900 dark:text-white',
      close: 'ms-auto inline-flex items-center rounded-lg bg-transparent p-1.5 text-sm text-gray-400 hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-gray-600 dark:hover:text-white',
    },
    footer: 'flex items-center space-x-2 rounded-b border-gray-200 p-6 dark:border-gray-600',
  },
  tooltip: {
    target: 'w-fit',
    arrow: 'absolute z-10 h-2 w-2 rotate-45',
    style: { dark: 'bg-gray-900 text-white dark:bg-gray-700', light: 'border border-gray-200 bg-white text-gray-900' },
    hidden: 'invisible opacity-0',
  },
  // Not classes: an alignment value, a position, and a CSS display value.
  align: 'center',
  position: 'top-right',
  display: 'inline-block',
};

export function toggle(el: HTMLElement, open: boolean) {
  el.classList.toggle('opacity-100', open);
  el.classList.add('transition-opacity', 'duration-300');
  el.innerHTML = open ? '<svg class="size-4 shrink-0 text-gray-500" viewBox="0 0 24 24"></svg>' : '';
}
