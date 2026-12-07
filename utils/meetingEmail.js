// Builds the subject/text/html for a meeting notification email.
//
// Default layout:
//   Title of meeting
//   Meeting description
//   Start time & End time
//   Meeting date
//
// Callers can override the layout with a `template` string that uses
// placeholders: {{title}}, {{description}}, {{startTime}}, {{endTime}},
// {{date}}, {{message}}. An optional `message` is shown above the details.

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
};

const formatTime = (value, timeZone) => {
  const date = toDate(value);
  if (!date) return value || '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
};

const formatDate = (value, timeZone) => {
  const date = toDate(value);
  if (!date) return value || '';
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone
  });
};

const validateMeeting = (meeting) => {
  if (!meeting || typeof meeting !== 'object') {
    return 'meeting must be an object';
  }
  if (!meeting.title) {
    return 'meeting.title is required';
  }
  if (!meeting.start_time || !meeting.end_time) {
    return 'meeting.start_time and meeting.end_time are required';
  }
  const start = toDate(meeting.start_time);
  const end = toDate(meeting.end_time);
  if (start && end && start >= end) {
    return 'meeting.start_time must be before meeting.end_time';
  }
  return null;
};

const buildMeetingEmail = (meeting, options = {}) => {
  const timeZone = meeting.timezone || process.env.EMAIL_TIMEZONE || undefined;

  const fields = {
    title: meeting.title,
    description: meeting.description || '',
    startTime: formatTime(meeting.start_time, timeZone),
    endTime: formatTime(meeting.end_time, timeZone),
    date: formatDate(meeting.date || meeting.start_time, timeZone),
    message: options.message || ''
  };

  const subject = options.subject || `Meeting: ${fields.title}`;

  // Custom template supplied by the user
  if (options.template) {
    const fill = (escape) =>
      options.template.replace(/{{\s*(\w+)\s*}}/g, (match, key) =>
        key in fields ? (escape ? escapeHtml(fields[key]) : fields[key]) : match
      );

    const text = fill(false);
    const html = fill(true).replace(/\n/g, '<br>');
    return { subject, text, html };
  }

  // Default format
  const textLines = [];
  if (fields.message) textLines.push(fields.message, '');
  textLines.push(fields.title);
  if (fields.description) textLines.push(fields.description);
  textLines.push(`${fields.startTime} - ${fields.endTime}`);
  textLines.push(fields.date);

  const e = {};
  Object.keys(fields).forEach((key) => { e[key] = escapeHtml(fields[key]); });

  const html = `
<div style="font-family: Arial, sans-serif; color: #222; max-width: 600px;">
  ${e.message ? `<p>${e.message.replace(/\n/g, '<br>')}</p>` : ''}
  <h2 style="margin: 0 0 8px;">${e.title}</h2>
  ${e.description ? `<p style="margin: 0 0 12px;">${e.description.replace(/\n/g, '<br>')}</p>` : ''}
  <p style="margin: 0 0 4px;"><strong>Time:</strong> ${e.startTime} &ndash; ${e.endTime}</p>
  <p style="margin: 0;"><strong>Date:</strong> ${e.date}</p>
</div>`.trim();

  return { subject, text: textLines.join('\n'), html };
};

module.exports = {
  buildMeetingEmail,
  validateMeeting
};
