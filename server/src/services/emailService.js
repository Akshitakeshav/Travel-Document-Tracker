import env from '../config/env.js';
import { formatDateLabel } from '../utils/dates.js';
import { DOCUMENT_TYPE_LABELS } from '../utils/labels.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReminderEmail({
  recipientName,
  documentTitle,
  documentType,
  expiryDate,
  daysRemaining,
}) {
  const typeLabel = DOCUMENT_TYPE_LABELS[documentType] || 'Document';
  const expiryLabel = formatDateLabel(expiryDate);
  const dayText = `${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`;
  const subject = `Reminder: ${documentTitle} expires in ${dayText}`;

  const text = [
    `Hello ${recipientName},`,
    '',
    `Your ${typeLabel.toLowerCase()} "${documentTitle}" expires on ${expiryLabel} (${dayText} from today).`,
    '',
    'Sign in to Smart Visa & Travel Document Tracker to review the record, update it after renewal, or change your reminder settings.',
    '',
    'Do not reply to this email. For help, use the Support page in the app.',
  ].join('\n');

  const html = `
  <div style="margin:0;padding:24px;background:#FFF8EE;font-family:Arial,Helvetica,sans-serif;color:#2B211C;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #F1E3D0;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(59,36,24,0.08);">
      <div style="background:#3B2418;padding:24px 28px;color:#FFF8EE;">
        <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#E8D3B9;">Smart Visa &amp; Travel Document Tracker</div>
        <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#FFF8EE;">Document expiry reminder</h1>
      </div>
      <div style="padding:28px;">
        <p style="margin:0 0 14px;font-size:15px;">Hello ${escapeHtml(recipientName)},</p>
        <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">Your ${escapeHtml(typeLabel.toLowerCase())} <strong>${escapeHtml(documentTitle)}</strong> expires on <strong>${escapeHtml(expiryLabel)}</strong>.</p>
        <div style="background:#F1E3D0;border-radius:12px;padding:16px 18px;margin:0 0 20px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#6B4A36;">Time remaining</div>
          <div style="font-size:26px;font-weight:700;color:#B4490F;margin-top:4px;">${escapeHtml(dayText)}</div>
        </div>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;">Sign in to review the record, update it after renewal, or change your reminder schedule.</p>
        <p style="margin:0;font-size:13px;line-height:1.6;color:#6B574A;">This is an automated reminder. For help, use the Support page in the app.</p>
      </div>
      <div style="background:#3B2418;padding:14px 28px;color:#F1E3D0;font-size:12px;">Keep this reminder for your records.</div>
    </div>
  </div>`.trim();

  return { subject, text, html };
}

async function sendViaBrevo({ to, toName, subject, text, html }) {
  if (!env.brevoApiKey || !env.emailFrom) {
    throw new Error('Email is not configured. Set BREVO_API_KEY and EMAIL_FROM.');
  }
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': env.brevoApiKey,
    },
    body: JSON.stringify({
      sender: { name: env.emailFromName, email: env.emailFrom },
      to: [{ email: to, name: toName }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.message || raw.slice(0, 180) || response.statusText;
    throw new Error(`Brevo API error (${response.status}): ${detail}`);
  }
  return { messageId: data?.messageId || '' };
}

async function sendViaSendGrid({ to, toName, subject, text, html }) {
  if (!env.sendgridApiKey || !env.emailFrom) {
    throw new Error('Email is not configured. Set SENDGRID_API_KEY and EMAIL_FROM.');
  }
  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.sendgridApiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to, name: toName }], subject }],
      from: { email: env.emailFrom, name: env.emailFromName },
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const raw = await response.text();
    let detail = raw.slice(0, 180);
    try {
      const parsed = JSON.parse(raw);
      detail = parsed?.errors?.map((item) => item.message).filter(Boolean).join('; ') || detail;
    } catch {
      // Keep the raw response snippet.
    }
    throw new Error(`SendGrid API error (${response.status}): ${detail || response.statusText}`);
  }

  return { messageId: response.headers.get('x-message-id') || '' };
}

export async function sendEmail(message) {
  if (env.emailProvider === 'sendgrid') return sendViaSendGrid(message);
  if (env.emailProvider === 'brevo') return sendViaBrevo(message);
  throw new Error(`Unsupported email provider: ${env.emailProvider}`);
}

export async function sendReminderEmail({
  to,
  recipientName,
  documentTitle,
  documentType,
  expiryDate,
  daysRemaining,
}) {
  const { subject, text, html } = buildReminderEmail({
    recipientName,
    documentTitle,
    documentType,
    expiryDate,
    daysRemaining,
  });
  return sendEmail({ to, toName: recipientName, subject, text, html });
}
