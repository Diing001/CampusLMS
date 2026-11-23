const express = require("express");
const fees = require("../controllers/feesController");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();

router.post("/mpesa/callback", fees.mpesaCallback);
router.use(authenticate);
router.get("/me", fees.getMyFees);
router.post("/me/stk", fees.startPayment);
router.post("/me/refresh", fees.refreshPaymentStatus);
router.get("/ledger", requirePermission("fees.view"), fees.getFeeLedger);

module.exports = router;
