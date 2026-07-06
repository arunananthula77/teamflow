const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.SMTP_HOST) {
    // Dev fallback: no SMTP configured, so "sending" just logs. This keeps
    // the notification pipeline exercisable locally/in tests without real
    // credentials, while still going through the same code path.
    transporter = {
      sendMail: async (opts) => {
        console.log(`[email:dev-fallback] to=${opts.to} subject="${opts.subject}"`);
        return { messageId: 'dev-fallback' };
      },
    };
    return transporter;
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

async function sendEmail({ to, subject, text }) {
  const t = getTransporter();
  return t.sendMail({ from: process.env.EMAIL_FROM || 'TeamFlow <no-reply@teamflow.dev>', to, subject, text });
}

module.exports = { sendEmail };
