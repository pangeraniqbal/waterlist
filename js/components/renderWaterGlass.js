import { animatePercentage } from '../animations/uiMotion.js';
import { setSafeText } from '../utils/sanitize.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const OUTER_CLIP_PATH_D =
  'M 0.03 0.04 Q 0.03 0.015 0.06 0.015 L 0.94 0.015 Q 0.97 0.015 0.97 0.04 L 0.885 0.875 Q 0.875 0.985 0.74 0.985 L 0.26 0.985 Q 0.125 0.985 0.115 0.875 Z';

const INNER_CLIP_PATH_D =
  'M 0.075 0.052 Q 0.075 0.036 0.095 0.036 L 0.905 0.036 Q 0.925 0.036 0.925 0.052 L 0.845 0.862 Q 0.836 0.945 0.72 0.945 L 0.28 0.945 Q 0.164 0.945 0.155 0.862 Z';

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, value]) => {
    el.setAttribute(key, value);
  });
  return el;
}

function createGlassClipDefs() {
  const svg = createSvgEl('svg', {
    width: '0',
    height: '0',
    'aria-hidden': 'true',
    class: 'absolute pointer-events-none',
  });

  const defs = createSvgEl('defs');

  const outerClip = createSvgEl('clipPath', {
    id: 'water-glass-outer-clip',
    clipPathUnits: 'objectBoundingBox',
  });
  outerClip.appendChild(createSvgEl('path', { d: OUTER_CLIP_PATH_D }));

  const innerClip = createSvgEl('clipPath', {
    id: 'water-glass-inner-clip',
    clipPathUnits: 'objectBoundingBox',
  });
  innerClip.appendChild(createSvgEl('path', { d: INNER_CLIP_PATH_D }));

  defs.append(outerClip, innerClip);
  svg.appendChild(defs);
  return svg;
}

function createGlassOverlaySvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 260 360',
    preserveAspectRatio: 'none',
    'aria-hidden': 'true',
    class: 'water-glass-overlay',
  });

  const defs = createSvgEl('defs');

  const leftSheen = createSvgEl('linearGradient', {
    id: 'glass-left-sheen',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '0%',
  });
  leftSheen.appendChild(
    createSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.68' })
  );
  leftSheen.appendChild(
    createSvgEl('stop', { offset: '55%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.18' })
  );
  leftSheen.appendChild(
    createSvgEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' })
  );

  const rightSheen = createSvgEl('linearGradient', {
    id: 'glass-right-sheen',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '0%',
  });
  rightSheen.appendChild(
    createSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0' })
  );
  rightSheen.appendChild(
    createSvgEl('stop', { offset: '100%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.46' })
  );

  const baseDepth = createSvgEl('linearGradient', {
    id: 'glass-base-depth',
    x1: '0%',
    y1: '0%',
    x2: '0%',
    y2: '100%',
  });
  baseDepth.appendChild(
    createSvgEl('stop', { offset: '0%', 'stop-color': '#FFFFFF', 'stop-opacity': '0.42' })
  );
  baseDepth.appendChild(
    createSvgEl('stop', { offset: '100%', 'stop-color': '#B6C4D8', 'stop-opacity': '0.28' })
  );

  defs.append(leftSheen, rightSheen, baseDepth);
  svg.appendChild(defs);

  svg.appendChild(
    createSvgEl('path', {
      d: 'M 8 14.5 Q 8 5.5 16 5.5 L 244 5.5 Q 252 5.5 252 14.5 L 230 315 Q 227.5 354.5 192 354.5 L 68 354.5 Q 32.5 354.5 30 315 Z',
      fill: 'none',
      stroke: 'rgba(255, 255, 255, 0.85)',
      'stroke-width': '2',
    })
  );

  svg.appendChild(
    createSvgEl('path', {
      d: 'M 19.5 19 Q 19.5 13 25 13 L 235 13 Q 240.5 13 240.5 19 L 219.7 310 Q 217.4 340 187 340 L 73 340 Q 42.6 340 40.3 310 Z',
      fill: 'none',
      stroke: 'rgba(163, 177, 198, 0.42)',
      'stroke-width': '1.6',
    })
  );

  svg.appendChild(
    createSvgEl('ellipse', {
      cx: '130',
      cy: '14',
      rx: '112',
      ry: '5.5',
      fill: 'rgba(255, 255, 255, 0.24)',
      stroke: 'rgba(255, 255, 255, 0.78)',
      'stroke-width': '1.4',
    })
  );

  svg.appendChild(
    createSvgEl('path', {
      d: 'M 25 32 L 45 32 L 62 310 Q 63 324 52 324 L 46 324 Q 42 324 41 310 Z',
      fill: 'url(#glass-left-sheen)',
    })
  );

  svg.appendChild(
    createSvgEl('path', {
      d: 'M 225 38 L 233 38 L 216 306 L 210 306 Z',
      fill: 'url(#glass-right-sheen)',
    })
  );

  svg.appendChild(
    createSvgEl('path', {
      d: 'M 43 322 Q 46 343 74 343 L 186 343 Q 214 343 217 322 L 222 330 Q 216 353 189 353 L 71 353 Q 44 353 38 330 Z',
      fill: 'url(#glass-base-depth)',
    })
  );

  return svg;
}

export function renderWaterGlass(container, { initialPercentage = 0 } = {}) {
  if (!container) {
    return {
      canvas: null,
      updatePercentage: () => {},
    };
  }

  container.replaceChildren();

  container.appendChild(createGlassClipDefs());

  const glassWrapper = document.createElement('div');
  glassWrapper.id = 'water-glass-vessel';
  glassWrapper.className =
    'water-glass-wrapper w-auto max-w-full aspect-[260/368] h-[240px] sm:h-[275px] lg:h-[470px] xl:h-[525px] max-h-[calc(100dvh-7.5rem)]';

  const glassOuter = document.createElement('div');
  glassOuter.className = 'water-glass-outer';

  const glassCavity = document.createElement('div');
  glassCavity.className = 'water-glass-cavity';

  const canvas = document.createElement('canvas');
  canvas.id = 'water-canvas';
  canvas.className = 'w-full h-full block cursor-pointer touch-none';
  canvas.setAttribute(
    'aria-label',
    'Gelas kaca interaktif penunjuk persentase penyelesaian tugas'
  );

  glassCavity.appendChild(canvas);
  glassOuter.appendChild(glassCavity);
  glassWrapper.appendChild(glassOuter);

  const percentageOverlay = document.createElement('div');
  percentageOverlay.className =
    'water-percentage-overlay absolute inset-0 flex items-center justify-center pointer-events-none select-none';

  const percentageText = document.createElement('p');
  percentageText.id = 'water-percentage';
  percentageText.className =
    'text-3xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] font-extrabold tracking-tight tabular-nums';
  percentageText.setAttribute('aria-live', 'polite');

  let displayedValue = Math.max(0, Math.min(100, Math.round(initialPercentage)));
  setSafeText(percentageText, `${displayedValue}%`);
  percentageOverlay.classList.toggle('water-percentage-overlay--submerged', displayedValue >= 52);

  percentageOverlay.appendChild(percentageText);
  glassWrapper.appendChild(percentageOverlay);
  glassWrapper.appendChild(createGlassOverlaySvg());

  container.appendChild(glassWrapper);

  function updatePercentage(nextPercentage) {
    const safeTarget = Math.max(0, Math.min(100, Math.round(Number(nextPercentage) || 0)));
    const prevValue = displayedValue;
    displayedValue = safeTarget;

    percentageOverlay.classList.toggle('water-percentage-overlay--submerged', safeTarget >= 52);
    animatePercentage(percentageText, prevValue, safeTarget, 0.72);
  }

  return {
    canvas,
    updatePercentage,
  };
}
