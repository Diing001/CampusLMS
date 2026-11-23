const FeePayment = require("../models/FeePayment");
const Role = require("../models/Role");
const User = require("../models/User");
const {
  DarajaConfigurationError,
  getDarajaConfig,
  initiateStkPush,
  queryStkPush,
} = require("../utils/daraja");

const TOTAL_FEES = 30000;

function isStudent(user) {
  return user.role?.name?.toLowerCase() === "student";
}

function normalizePhoneNumber(value) {
  if (typeof value !== "string") return null;
  const phone = value.trim().replace(/[\s()-]/g, "").replace(/^\+/, "");
  if (/^0[17]\d{8}$/.test(phone)) return `254${phone.slice(1)}`;
  if (/^254[17]\d{8}$/.test(phone)) return phone;
  if (/^[17]\d{8}$/.test(phone)) return `254${phone}`;
  return null;
}

function getCallbackMetadata(callback) {
  const items = callback?.Body?.stkCallback?.CallbackMetadata?.Item;
  return Array.isArray(items)
    ? Object.fromEntries(items.filter((item) => item?.Name).map((item) => [item.Name, item.Value]))
    : {};
}

async function getStudentSummary(studentId) {
  const [paidResult, payments] = await Promise.all([
    FeePayment.aggregate([
      { $match: { student: studentId, status: "completed" } },
      { $group: { _id: null, amountPaid: { $sum: "$amount" } } },
    ]),
    FeePayment.find({ student: studentId })
      .sort({ createdAt: -1 })
      .limit(20)
      .select("amount status phoneNumber mpesaReceiptNumber failureReason createdAt paidAt")
      .lean(),
  ]);
  const amountPaid = paidResult[0]?.amountPaid || 0;
  return {
    totalFees: TOTAL_FEES,
    amountPaid,
    balance: Math.max(TOTAL_FEES - amountPaid, 0),
    payments,
  };
}

async function completePayment(payment, receiptNumber) {
  const completedPayment = await FeePayment.findOneAndUpdate(
    { _id: payment._id, status: "pending" },
    {
      $set: {
        status: "completed",
        paidAt: new Date(),
        ...(receiptNumber ? { mpesaReceiptNumber: receiptNumber } : {}),
      },
      $unset: { failureReason: 1 },
    },
    { new: true },
  );
  if (!completedPayment && receiptNumber) {
    await FeePayment.updateOne(
      {
        _id: payment._id,
        status: "completed",
        $or: [{ mpesaReceiptNumber: { $exists: false } }, { mpesaReceiptNumber: null }],
      },
      { $set: { mpesaReceiptNumber: receiptNumber } },
    );
  }
}

function handleDarajaError(error, res) {
  if (error instanceof DarajaConfigurationError) {
    return res.status(503).json({ message: error.message });
  }
  console.error("M-Pesa request failed:", error.message);
  return res.status(502).json({ message: "M-Pesa could not process the request. Please try again later." });
}

async function getMyFees(req, res) {
  if (!isStudent(req.user)) {
    return res.status(403).json({ message: "Fee arrears are available to student accounts only." });
  }
  return res.json({ summary: await getStudentSummary(req.user._id) });
}

async function startPayment(req, res) {
  if (!isStudent(req.user)) {
    return res.status(403).json({ message: "Only students can start a fee payment." });
  }

  const amount = Number(req.body.amount);
  const phoneNumber = normalizePhoneNumber(req.body.phoneNumber);
  if (!Number.isSafeInteger(amount) || amount < 1) {
    return res.status(400).json({ message: "Enter a whole amount in Kenyan shillings." });
  }
  if (!phoneNumber) {
    return res.status(400).json({ message: "Enter a valid Kenyan M-Pesa phone number." });
  }

  const summary = await getStudentSummary(req.user._id);
  if (summary.balance <= 0) {
    return res.status(400).json({ message: "Your fees are fully paid." });
  }
  if (amount > summary.balance) {
    return res.status(400).json({ message: "The payment cannot exceed your outstanding balance." });
  }
  if (await FeePayment.exists({ student: req.user._id, status: "pending" })) {
    return res.status(409).json({ message: "A fee payment is already awaiting confirmation. Refresh the fee page before starting another." });
  }

  let config;
  try {
    config = getDarajaConfig();
  } catch (error) {
    return handleDarajaError(error, res);
  }

  let payment;
  try {
    payment = await FeePayment.create({
      student: req.user._id,
      amount,
      phoneNumber,
      status: "pending",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A fee payment is already awaiting confirmation. Refresh the fee page before starting another." });
    }
    throw error;
  }

  try {
    const result = await initiateStkPush(config, { amount, phoneNumber });
    if (String(result.ResponseCode) !== "0" || !result.CheckoutRequestID || !result.MerchantRequestID) {
      const responseCode = typeof result.ResponseCode === "string" ? result.ResponseCode : "missing";
      const description = typeof result.ResponseDescription === "string"
        ? result.ResponseDescription.slice(0, 200)
        : "";
      throw new Error(`Daraja did not accept the STK push (response code ${responseCode}${description ? `: ${description}` : ""}).`);
    }
    payment.checkoutRequestId = result.CheckoutRequestID;
    payment.merchantRequestId = result.MerchantRequestID;
    await payment.save();
    return res.status(202).json({
      message: "M-Pesa prompt sent. Enter your PIN on your phone to complete payment.",
      summary: await getStudentSummary(req.user._id),
    });
  } catch (error) {
    payment.status = "failed";
    payment.failureReason = "M-Pesa could not start this payment.";
    await payment.save();
    return handleDarajaError(error, res);
  }
}

async function refreshPaymentStatus(req, res) {
  if (!isStudent(req.user)) {
    return res.status(403).json({ message: "Fee arrears are available to student accounts only." });
  }

  const payment = await FeePayment.findOne({ student: req.user._id, status: "pending" }).sort({ createdAt: -1 });
  if (!payment?.checkoutRequestId) {
    return res.json({ summary: await getStudentSummary(req.user._id) });
  }

  try {
    const result = await queryStkPush(getDarajaConfig(), payment.checkoutRequestId);
    if (String(result.ResultCode) === "0") await completePayment(payment);
    return res.json({ summary: await getStudentSummary(req.user._id) });
  } catch (error) {
    return handleDarajaError(error, res);
  }
}

async function mpesaCallback(req, res) {
  const callback = req.body?.Body?.stkCallback;
  const checkoutRequestId = callback?.CheckoutRequestID;
  const resultCode = Number(callback?.ResultCode);
  if (typeof checkoutRequestId !== "string" || !checkoutRequestId || !Number.isInteger(resultCode)) {
    return res.status(400).json({ message: "Invalid M-Pesa callback." });
  }

  const payment = await FeePayment.findOne({ checkoutRequestId });
  if (!payment) {
    return res.status(404).json({ message: "Payment request not found." });
  }
  if (payment.status === "failed") return res.json({ ResultCode: 0, ResultDesc: "Callback received." });
  if (resultCode !== 0) {
    if (payment.status === "completed") return res.json({ ResultCode: 0, ResultDesc: "Callback received." });
    payment.status = "failed";
    payment.failureReason = "M-Pesa payment was not completed.";
    await payment.save();
    return res.json({ ResultCode: 0, ResultDesc: "Callback received." });
  }

  const metadata = getCallbackMetadata({ Body: { stkCallback: callback } });
  const amount = Number(metadata.Amount);
  const callbackPhone = normalizePhoneNumber(String(metadata.PhoneNumber || ""));
  if (amount !== payment.amount || callbackPhone !== payment.phoneNumber) {
    return res.status(400).json({ message: "M-Pesa callback details do not match the payment request." });
  }

  if (payment.status === "completed") {
    if (typeof metadata.MpesaReceiptNumber === "string") {
      await FeePayment.updateOne(
        {
          _id: payment._id,
          status: "completed",
          $or: [{ mpesaReceiptNumber: { $exists: false } }, { mpesaReceiptNumber: null }],
        },
        { $set: { mpesaReceiptNumber: metadata.MpesaReceiptNumber } },
      );
    }
    return res.json({ ResultCode: 0, ResultDesc: "Callback received." });
  }

  try {
    const result = await queryStkPush(getDarajaConfig(), checkoutRequestId);
    if (String(result.ResultCode) === "0") {
      await completePayment(payment, typeof metadata.MpesaReceiptNumber === "string" ? metadata.MpesaReceiptNumber : null);
    }
    return res.json({ ResultCode: 0, ResultDesc: "Callback received." });
  } catch (error) {
    console.error("Unable to verify M-Pesa callback:", error.message);
    return res.status(502).json({ message: "Unable to verify the M-Pesa callback." });
  }
}

async function getFeeLedger(req, res) {
  const studentRole = await Role.findOne({ name: /^student$/i, isSystem: true });
  if (!studentRole) throw new Error("The system Student role is not configured.");

  const students = await User.find({ role: studentRole._id })
    .select("name email createdAt")
    .sort({ name: 1 })
    .lean();
  const studentIds = students.map(({ _id }) => _id);
  const [totals, payments] = await Promise.all([
    FeePayment.aggregate([
      { $match: { student: { $in: studentIds }, status: "completed" } },
      {
        $group: {
          _id: "$student",
          amountPaid: { $sum: "$amount" },
          lastPaymentAt: { $max: "$paidAt" },
        },
      },
    ]),
    FeePayment.find({ student: { $in: studentIds } })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("student", "name email")
      .lean(),
  ]);
  const totalsByStudent = new Map(totals.map((entry) => [entry._id.toString(), entry]));

  return res.json({
    students: students.map((student) => {
      const total = totalsByStudent.get(student._id.toString());
      const amountPaid = total?.amountPaid || 0;
      return {
        id: student._id,
        name: student.name,
        email: student.email,
        totalFees: TOTAL_FEES,
        amountPaid,
        balance: Math.max(TOTAL_FEES - amountPaid, 0),
        lastPaymentAt: total?.lastPaymentAt || null,
      };
    }),
    payments,
  });
}

module.exports = { getMyFees, startPayment, refreshPaymentStatus, mpesaCallback, getFeeLedger };
