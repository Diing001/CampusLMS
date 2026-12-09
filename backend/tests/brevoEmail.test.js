const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { isBrevoConfigured, sendBrevoEmail } = require("../utils/brevoEmail");

const originalFetch = global.fetch;
const originalApiKey = process.env.BREVO_API_KEY;
const originalSenderEmail = process.env.SENDER_EMAIL;

afterEach(() => {
  global.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.BREVO_API_KEY;
  else process.env.BREVO_API_KEY = originalApiKey;
  if (originalSenderEmail === undefined) delete process.env.SENDER_EMAIL;
  else process.env.SENDER_EMAIL = originalSenderEmail;
});

test("Brevo is configured only when both credentials are present", () => {
  delete process.env.BREVO_API_KEY;
  process.env.SENDER_EMAIL = "sender@example.com";
  assert.equal(isBrevoConfigured(), false);

  process.env.BREVO_API_KEY = "test-api-key";
  assert.equal(isBrevoConfigured(), true);
});

test("sends a transactional email through the Brevo API", async () => {
  process.env.BREVO_API_KEY = "test-api-key";
  process.env.SENDER_EMAIL = "sender@example.com";
  let request;
  global.fetch = async (...args) => {
    request = args;
    return { ok: true, status: 201 };
  };

  await sendBrevoEmail({
    to: "recipient@example.com",
    subject: "Sign-in code",
    text: "Your code is 123456.",
    html: "<p>Your code is <strong>123456</strong>.</p>",
  });

  assert.equal(request[0], "https://api.brevo.com/v3/smtp/email");
  assert.equal(request[1].headers["api-key"], "test-api-key");
  assert.deepEqual(JSON.parse(request[1].body), {
    sender: { name: "Inua Jamii Campus", email: "sender@example.com" },
    to: [{ email: "recipient@example.com" }],
    subject: "Sign-in code",
    textContent: "Your code is 123456.",
    htmlContent: "<p>Your code is <strong>123456</strong>.</p>",
  });
});

test("reports Brevo API failures with their HTTP status", async () => {
  process.env.BREVO_API_KEY = "test-api-key";
  process.env.SENDER_EMAIL = "sender@example.com";
  global.fetch = async () => ({ ok: false, status: 401 });

  await assert.rejects(
    sendBrevoEmail({ to: "recipient@example.com", subject: "Test", text: "Test", html: "<p>Test</p>" }),
    (error) => error.status === 401,
  );
});
