// Builds the one-click communication links. Nothing is sent automatically:
// each link opens the user's phone dialer, WhatsApp, or mail client with a
// pre-filled draft, and the user decides whether to send it.

export const CHANNELS = Object.freeze({
  CALL: 'CALL',
  WHATSAPP: 'WHATSAPP',
  EMAIL: 'EMAIL',
  BULK_EMAIL: 'BULK_EMAIL',
});

export const CHANNEL_LABELS = {
  CALL: 'Phone call',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Auto-Mail',
  BULK_EMAIL: 'Bulk alert',
};

export function digitsOnly(phone) {
  return String(phone || '').replace(/[^0-9]/g, '');
}

export function telLink(phone) {
  const cleaned = String(phone || '').replace(/[^0-9+]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}

function pct(value) {
  return value === null || value === undefined ? 'N/A' : `${value}%`;
}

export function progressMessage(student, { senderName = 'Program Team', cohortName = '' } = {}) {
  const lines = [
    `Hello ${student.guardianName || student.name},`,
    `This is a progress update for ${student.name} (${student.id})${cohortName ? ` in ${cohortName}` : ''}.`,
    `Attendance: ${pct(student.attendance?.percentage)}`,
    `Submission completion: ${pct(student.submission?.percentage)}`,
  ];
  if (student.evaluationScore !== null && student.evaluationScore !== undefined) lines.push(`Evaluation: ${student.evaluationScore}/100`);
  if (student.vivaScore !== null && student.vivaScore !== undefined) lines.push(`Viva: ${student.vivaScore}/20`);
  if (student.atRisk) lines.push(`Needs attention: ${student.reasons.join('; ')}.`);
  else lines.push('Status: On track. Keep it up!');
  lines.push(`- ${senderName}`);
  return lines.join('\n');
}

export function whatsappLink(phone, message) {
  const digits = digitsOnly(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function warningEmail(student, { senderName = 'Program Team', cohortName = '' } = {}) {
  const subject = student.atRisk
    ? `Academic warning: ${student.name} (${student.id}) needs attention`
    : `Progress update: ${student.name} (${student.id})`;
  const body = [
    `Dear ${student.name},`,
    '',
    student.atRisk
      ? `Our records for ${cohortName || 'your cohort'} show that you currently meet the following at-risk condition(s):`
      : `Here is your current progress summary for ${cohortName || 'your cohort'}:`,
    ...(student.atRisk ? student.reasons.map((r) => `  - ${r}`) : []),
    '',
    `Attendance: ${pct(student.attendance?.percentage)} (minimum 75%)`,
    `Submission completion: ${pct(student.submission?.percentage)} (minimum 60%)`,
    '',
    student.atRisk
      ? 'Please reply to this email or contact the program team this week so we can plan support together.'
      : 'Keep up the good work.',
    '',
    'Regards,',
    senderName,
  ].join('\n');
  return { subject, body };
}

function mailto({ to = [], cc = [], bcc = [], subject = '', body = '' }) {
  const params = [];
  if (cc.length) params.push(`cc=${encodeURIComponent(cc.join(','))}`);
  if (bcc.length) params.push(`bcc=${encodeURIComponent(bcc.join(','))}`);
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${to.map(encodeURIComponent).join(',')}${params.length ? `?${params.join('&')}` : ''}`;
}

// Warning email to the student with the guardian CC'd.
export function warningMailto(student, options) {
  const { subject, body } = warningEmail(student, options);
  return mailto({
    to: student.email ? [student.email] : [],
    cc: student.guardianEmail ? [student.guardianEmail] : [],
    subject,
    body,
  });
}

// Bulk alert: one draft addressed to every at-risk student (BCC so students do
// not see each other's addresses) with guardians also BCC'd.
export function bulkWarningMailto(students, { senderName = 'Program Team', cohortName = '' } = {}) {
  const bcc = [];
  for (const s of students) {
    if (s.email) bcc.push(s.email);
    if (s.guardianEmail) bcc.push(s.guardianEmail);
  }
  const subject = `Attendance and submission alert${cohortName ? ` - ${cohortName}` : ''}`;
  const body = [
    'Dear student and guardian,',
    '',
    'Our records show that the student currently has attendance below 75% or submission completion below 60%.',
    'Please contact the program team this week so we can agree on a support plan.',
    '',
    'Regards,',
    senderName,
  ].join('\n');
  return { href: mailto({ bcc, subject, body }), recipients: bcc.length };
}
