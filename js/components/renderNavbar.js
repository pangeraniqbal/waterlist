import { setSafeText } from '../utils/sanitize.js';

export function renderNavbar(container) {
  if (!container) {
    return;
  }

  container.className = 'w-full bg-transparent px-4 sm:px-6 lg:px-8 pt-5 pb-3 shrink-0';
  container.replaceChildren();

  const title = document.createElement('h1');
  title.className =
    'text-2xl sm:text-[28px] lg:text-[32px] font-extrabold tracking-tight text-inkBlue select-none leading-none';
  setSafeText(title, 'To Do List');

  container.appendChild(title);
}
