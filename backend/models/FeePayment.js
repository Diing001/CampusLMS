const mongoose = require("mongoose");

const feePaymentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 1, validate: Number.isInteger },
    phoneNumber: { type: String, required: true },
    status: { type: String, enum: ["pending", "completed", "failed"], default: "pending" },
    merchantRequestId: { type: String, trim: true },
    checkoutRequestId: { type: String, trim: true, unique: true, sparse: true },
    mpesaReceiptNumber: { type: String, trim: true },
    failureReason: { type: String, trim: true, maxlength: 200 },
    paidAt: { type: Date },
  },
  { timestamps: true },
);

feePaymentSchema.index({ student: 1, status: 1, createdAt: -1 });
feePaymentSchema.index({ student: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });

module.exports = mongoose.model("FeePayment", feePaymentSchema);
