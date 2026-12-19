import { setSafeText } from '../utils/sanitize.js';

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function getGsap() {
  if (typeof window === 'undefined' || !window.gsap || prefersReducedMotion()) {
    return null;
  }
  return window.gsap;
}

export function animateModalOpen(panel) {
  if (!panel) {
    return;
  }

  const gsap = getGsap();
  if (!gsap) {
    return;
  }

  gsap.killTweensOf(panel);
  gsap.fromTo(
    panel,
    { opacity: 0, y: 12, scale: 0.94 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.25,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    }
  );
}

export function animateModalClose(panel, onComplete) {
  const gsap = getGsap();
  if (!panel || !gsap) {
    onComplete();
    return;
  }

  gsap.killTweensOf(panel);
  gsap.to(panel, {
    opacity: 0,
    y: 8,
    scale: 0.95,
    duration: 0.17,
    ease: 'power2.in',
    onComplete: () => {
      gsap.set(panel, { clearProps: 'transform,opacity' });
      onComplete();
    },
  });
}

export function animateTaskEnter(cardEl) {
  if (!cardEl) {
    return;
  }

  const gsap = getGsap();
  if (!gsap) {
    return;
  }

  gsap.killTweensOf(cardEl);
  gsap.fromTo(
    cardEl,
    { opacity: 0, y: 10, scale: 0.975 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.3,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
    }
  );
}

export function animateTaskRemove(cardEl, onComplete) {
  const gsap = getGsap();
  if (!cardEl || !gsap) {
    onComplete();
    return;
  }

  const currentHeight = cardEl.getBoundingClientRect().height;
  gsap.killTweensOf(cardEl);
  gsap.set(cardEl, {
    height: currentHeight,
    overflow: 'hidden',
    pointerEvents: 'none',
  });

  gsap.to(cardEl, {
    opacity: 0,
    scale: 0.96,
    height: 0,
    paddingTop: 0,
    paddingBottom: 0,
    marginTop: 0,
    marginBottom: 0,
    borderTopWidth: 0,
    borderBottomWidth: 0,
    duration: 0.26,
    ease: 'power2.inOut',
    onComplete,
  });
}

const percentageTrackers = new WeakMap();

export function animatePercentage(element, fromValue, toValue, duration = 0.7) {
  if (!element) {
    return;
  }

  const target = Math.max(0, Math.min(100, Math.round(Number(toValue) || 0)));
  const start = Math.max(0, Math.min(100, Math.round(Number(fromValue) || 0)));

  const gsap = getGsap();
  if (!gsap || start === target) {
    setSafeText(element, `${target}%`);
    return;
  }

  let tracker = percentageTrackers.get(element);
  if (tracker) {
    gsap.killTweensOf(tracker);
  } else {
    tracker = { val: start };
    percentageTrackers.set(element, tracker);
  }

  gsap.to(tracker, {
    val: target,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      setSafeText(element, `${Math.round(tracker.val)}%`);
    },
    onComplete: () => {
      tracker.val = target;
      setSafeText(element, `${target}%`);
    },
  });
}
