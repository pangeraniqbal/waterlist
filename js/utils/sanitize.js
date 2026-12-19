export const MAX_TASK_TITLE_LENGTH = 160;

const CONTROL_AND_BIDI_REGEX = /[\u0000-\u001F\u007F\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const DANGEROUS_BLOCK_REGEX = /<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_REGEX = /<\/?[a-zA-Z!/?][^>]*>?/g;

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
});

export function sanitizeTaskTitle(rawInput, maxLength = MAX_TASK_TITLE_LENGTH) {
  if (typeof rawInput !== 'string') {
    return '';
  }

  const cleaned = rawInput
    .replace(CONTROL_AND_BIDI_REGEX, ' ')
    .replace(DANGEROUS_BLOCK_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned.slice(0, maxLength).trim();
}

export function validateTaskTitle(rawInput) {
  const value = sanitizeTaskTitle(rawInput);

  if (!value) {
    return {
      valid: false,
      value: '',
      error: 'Nama tugas tidak boleh kosong.',
    };
  }

  return {
    valid: true,
    value,
    error: '',
  };
}

export function escapeHtml(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.replace(/[&<>"'`]/g, (char) => HTML_ESCAPE_MAP[char]);
}

export function setSafeText(element, value) {
  if (!element) {
    return;
  }

  element.textContent = typeof value === 'string' ? value : String(value ?? '');
}
