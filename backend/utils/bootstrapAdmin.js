const bcrypt = require("bcryptjs");
const Role = require("../models/Role");
const User = require("../models/User");

async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in the backend .env file.");
  }

  let adminRole = await Role.findOne({ name: "Administrator" });
  if (!adminRole) {
    adminRole = await Role.create({
      name: "Administrator",
      description: "Full access to campus administration.",
      permissions: ["*"],
      isSystem: true,
    });
  } else if (!adminRole.isSystem || !adminRole.permissions.includes("*")) {
    throw new Error("The Administrator role exists but is not configured as a system administrator role.");
  }

  let studentRole = await Role.findOne({ name: /^student$/i });
  if (studentRole && !studentRole.isSystem) {
    throw new Error("The Student role exists but is not configured as a system role.");
  }
  if (!studentRole) {
    studentRole = await Role.create({
      name: "Student",
      description: "Default role for student accounts.",
      permissions: [],
      isSystem: true,
    });
  } else if (studentRole.permissions.length > 0) {
    studentRole.permissions = [];
    await studentRole.save();
  }

  let instructorRole = await Role.findOne({ name: /^instructor$/i });
  if (instructorRole && !instructorRole.isSystem) {
    throw new Error("The Instructor role exists but is not configured as a system role.");
  }
  if (!instructorRole) {
    instructorRole = await Role.create({
      name: "Instructor",
      description: "Teaches one of the courses offered at Inua Jamii Campus.",
      permissions: [],
      isSystem: true,
    });
  } else {
    let instructorRoleChanged = false;
    if (instructorRole.permissions.length > 0) {
      instructorRole.permissions = [];
      instructorRoleChanged = true;
    }
    if (instructorRole.description !== "Teaches one of the courses offered at Inua Jamii Campus.") {
      instructorRole.description = "Teaches one of the courses offered at Inua Jamii Campus.";
      instructorRoleChanged = true;
    }
    if (instructorRoleChanged) await instructorRole.save();
  }

  let bursarRole = await Role.findOne({ name: /^bursar$/i });
  if (bursarRole && !bursarRole.isSystem) {
    throw new Error("The Bursar role exists but is not configured as a system role.");
  }
  if (!bursarRole) {
    bursarRole = await Role.create({
      name: "Bursar",
      description: "Reviews student fee balances and payment records.",
      permissions: ["fees.view"],
      isSystem: true,
    });
  } else if (bursarRole.permissions.length !== 1 || bursarRole.permissions[0] !== "fees.view") {
    bursarRole.permissions = ["fees.view"];
    await bursarRole.save();
  }

  const existingAdmin = await User.findOne({ email }).populate("role");
  if (existingAdmin) {
    if (!existingAdmin.role?.isSystem) {
      throw new Error("ADMIN_EMAIL is already assigned to a non-administrator account.");
    }
    return;
  }

  await User.create({
    name: process.env.ADMIN_NAME?.trim() || "Campus Administrator",
    email,
    password: await bcrypt.hash(password, 12),
    role: adminRole._id,
  });
  console.log("Initial administrator account is ready.");
}

module.exports = bootstrapAdmin;
