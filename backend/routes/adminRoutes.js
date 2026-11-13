const express = require("express");
const admin = require("../controllers/adminController");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);
router.get("/dashboard", requirePermission("dashboard.view"), admin.dashboard);
router.get("/roles", requirePermission("roles.view"), admin.listRoles);
router.post("/roles", requirePermission("roles.create"), admin.createRole);
router.patch("/roles/:roleId", requirePermission("roles.update"), admin.updateRole);
router.delete("/roles/:roleId", requirePermission("roles.delete"), admin.deleteRole);
router.get("/staff", requirePermission("staff.view"), admin.listStaff);
router.post("/staff", requirePermission("staff.create"), admin.createStaff);
router.patch("/staff/:staffId", requirePermission("staff.update"), admin.updateStaff);
router.delete("/staff/:staffId", requirePermission("staff.delete"), admin.deleteStaff);

module.exports = router;
