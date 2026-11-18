const nodemailer = require("nodemailer");

async function sendLoginOtp(email, otp) {
  const user = process.env.SMTP_USER || process.env.ADMIN_EMAIL;
  const password = process.env.APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !password) {
    throw new Error("Set SMTP_USER (or ADMIN_EMAIL) and APP_PASSWORD in the backend .env file to send sign-in codes.");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: password },
  });

  await transporter.sendMail({
    from: `"Arel Campus" <${user}>`,
    to: email,
    subject: "Your Arel Campus sign-in code",
    text: `Your Arel Campus sign-in code is ${otp}. It expires in 5 minutes. If you did not try to sign in, you can ignore this email.`,
    html: `<p>Your Arel Campus sign-in code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>It expires in 5 minutes. If you did not try to sign in, you can ignore this email.</p>`,
  });
}

module.exports = { sendLoginOtp };
