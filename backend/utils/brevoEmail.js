const BREVO_EMAIL_API_URL = "https://api.brevo.com/v3/smtp/email";

function isBrevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && process.env.SENDER_EMAIL);
}

async function sendBrevoEmail({ to, subject, text, html }) {
  if (!isBrevoConfigured()) {
    const error = new Error("BREVO_API_KEY and SENDER_EMAIL must be configured.");
    error.code = "BREVO_NOT_CONFIGURED";
    throw error;
  }

  const response = await fetch(BREVO_EMAIL_API_URL, {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: "Inua Jamii Campus", email: process.env.SENDER_EMAIL },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const error = new Error(`Brevo API returned HTTP ${response.status}.`);
    error.status = response.status;
    throw error;
  }
}

module.exports = { isBrevoConfigured, sendBrevoEmail };
