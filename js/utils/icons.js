const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgRoot(className = 'w-4 h-4', viewBox = '0 0 24 24') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) {
    svg.setAttribute('class', className);
  }
  return svg;
}

function appendShape(parent, tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, value]) => {
    el.setAttribute(key, value);
  });
  parent.appendChild(el);
}

export function createIcon(name, className = 'w-4 h-4') {
  const svg = createSvgRoot(className);

  switch (name) {
    case 'grip':
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('stroke', 'none');
      [
        [9, 6],
        [15, 6],
        [9, 12],
        [15, 12],
        [9, 18],
        [15, 18],
      ].forEach(([cx, cy]) => {
        appendShape(svg, 'circle', { cx: String(cx), cy: String(cy), r: '1.45' });
      });
      break;

    case 'check':
      svg.setAttribute('stroke-width', '2.6');
      appendShape(svg, 'polyline', { points: '20 6 9 17 4 12' });
      break;

    case 'star':
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('stroke-width', '1.6');
      appendShape(svg, 'polygon', {
        points:
          '12 2.6 14.9 8.5 21.4 9.4 16.7 14 17.8 20.5 12 17.4 6.2 20.5 7.3 14 2.6 9.4 9.1 8.5 12 2.6',
      });
      break;

    case 'edit':
      svg.setAttribute('stroke-width', '1.9');
      appendShape(svg, 'path', {
        d: 'M12 20h9',
      });
      appendShape(svg, 'path', {
        d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
      });
      break;

    case 'trash':
      svg.setAttribute('stroke-width', '1.9');
      appendShape(svg, 'polyline', { points: '3 6 5 6 21 6' });
      appendShape(svg, 'path', {
        d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
      });
      appendShape(svg, 'path', { d: 'M10 11v6' });
      appendShape(svg, 'path', { d: 'M14 11v6' });
      appendShape(svg, 'path', { d: 'M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' });
      break;

    case 'plus':
      svg.setAttribute('stroke-width', '2.4');
      appendShape(svg, 'line', { x1: '12', y1: '5', x2: '12', y2: '19' });
      appendShape(svg, 'line', { x1: '5', y1: '12', x2: '19', y2: '12' });
      break;

    default:
      break;
  }

  return svg;
}
