export function sanitizeFilename(input) {
  const base = String(input || 'document')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .replace(/[\u0000-\u001f\u007f"]/g, '')
    .replace(/[^A-Za-z0-9._ ()-]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  const cleaned = base.replace(/^\.+/, '').slice(0, 120);
  return cleaned || 'document';
}

export function safeContentDisposition(filename, disposition = 'attachment') {
  const safe = sanitizeFilename(filename);
  return `${disposition}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}
