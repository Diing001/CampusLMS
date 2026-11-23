const environments = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};

class DarajaConfigurationError extends Error {}

function getDarajaConfig() {
  const environment = (process.env.MPESA_ENV || "sandbox").trim().toLowerCase();
  if (!environments[environment]) {
    throw new DarajaConfigurationError("MPESA_ENV must be set to sandbox or production.");
  }

  const required = [
    "MPESA_CONSUMER_KEY",
    "MPESA_CONSUMER_SECRET",
    "MPESA_SHORTCODE",
    "MPESA_PASSKEY",
    "MPESA_CALLBACK_URL",
  ];
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    throw new DarajaConfigurationError(`Configure the following backend environment variables: ${missing.join(", ")}.`);
  }

  let callbackUrl;
  try {
    callbackUrl = new URL(process.env.MPESA_CALLBACK_URL);
  } catch {
    throw new DarajaConfigurationError("MPESA_CALLBACK_URL must be an absolute HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(callbackUrl.protocol)) {
    throw new DarajaConfigurationError("MPESA_CALLBACK_URL must be an absolute HTTP or HTTPS URL.");
  }
  if (environment === "production" && callbackUrl.protocol !== "https:") {
    throw new DarajaConfigurationError("MPESA_CALLBACK_URL must use HTTPS in production.");
  }

  return {
    environment,
    baseUrl: environments[environment],
    consumerKey: process.env.MPESA_CONSUMER_KEY.trim(),
    consumerSecret: process.env.MPESA_CONSUMER_SECRET.trim(),
    shortcode: process.env.MPESA_SHORTCODE.trim(),
    passkey: process.env.MPESA_PASSKEY.trim(),
    callbackUrl: callbackUrl.toString(),
  };
}

async function requestJson(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error(`Daraja returned an invalid response (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      const errorCode = typeof data.errorCode === "string" ? data.errorCode : "";
      const errorMessage = typeof data.errorMessage === "string" ? data.errorMessage.slice(0, 200) : "";
      const details = [errorCode, errorMessage].filter(Boolean).join(": ");
      throw new Error(`Daraja rejected the request (HTTP ${response.status}${details ? `; ${details}` : ""}).`);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function getAccessToken(config) {
  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString("base64");
  const result = await requestJson(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${credentials}` } },
  );
  if (!result.access_token) throw new Error("Daraja did not return an access token.");
  return result.access_token;
}

function getTimestamp() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

async function initiateStkPush(config, { amount, phoneNumber }) {
  const timestamp = getTimestamp();
  const password = Buffer.from(`${config.shortcode}${config.passkey}${timestamp}`).toString("base64");
  const accessToken = await getAccessToken(config);
  return requestJson(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phoneNumber,
      PartyB: config.shortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: config.callbackUrl,
      AccountReference: "Campus Fees",
      TransactionDesc: "Campus fee payment",
    }),
  });
}

async function queryStkPush(config, checkoutRequestId) {
  const timestamp = getTimestamp();
  const password = Buffer.from(`${config.shortcode}${config.passkey}${timestamp}`).toString("base64");
  const accessToken = await getAccessToken(config);
  return requestJson(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
}

module.exports = {
  DarajaConfigurationError,
  getDarajaConfig,
  initiateStkPush,
  queryStkPush,
};
