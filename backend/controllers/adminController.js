const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Role = require("../models/Role");
const User = require("../models/User");
const { PERMISSIONS } = require("../constants/permissions");
const { COURSE_IDS } = require("../constants/courses");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedPermissions = new Set(PERMISSIONS.map(({ key }) => key));

function serializeStaff(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    courseId: user.courseId || null,
    role: user.role ? { id: user.role._id, name: user.role.name } : null,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

function validateRoleInput(body, actorPermissions) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const permissions = body.permissions;

  if (!name || name.length > 60) {
    return { error: "Role name must be between 1 and 60 characters." };
  }
  if (description.length > 240) {
    return { error: "Role description must be 240 characters or fewer." };
  }
  if (!Array.isArray(permissions) || permissions.some((permission) => !allowedPermissions.has(permission))) {
    return { error: "Choose valid permissions for this role." };
  }
  if (name.toLowerCase() === "administrator") {
    return { error: "That role name is reserved." };
  }
  if (["student", "instructor", "bursar"].includes(name.toLowerCase())) {
    return { error: "That role name is reserved for a system role." };
  }
  if (!actorPermissions.includes("*") && permissions.some((permission) => !actorPermissions.includes(permission))) {
    return { error: "You cannot grant permissions you do not have." };
  }
  return { name, description, permissions: [...new Set(permissions)] };
}

function canAssignRole(actor, role) {
  const permissions = actor.role.permissions;
  return permissions.includes("*") || role.permissions.every((permission) => permissions.includes(permission));
}

function isAssignableRole(role) {
  return !role.isSystem || /^(student|instructor|bursar)$/i.test(role.name);
}

function isInstructorRole(role) {
  return role.isSystem && /^instructor$/i.test(role.name);
}

async function dashboard(req, res) {
  const [staffCount, activeStaffCount, roleCount, recentStaff] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    Role.countDocuments(),
    User.find().sort({ createdAt: -1 }).limit(5).populate("role"),
  ]);

  return res.json({
    stats: { staffCount, activeStaffCount, roleCount },
    recentStaff: recentStaff.map(serializeStaff),
  });
}

async function listRoles(req, res) {
  const roles = await Role.find().sort({ isSystem: -1, name: 1 }).lean();
  const counts = await User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]);
  const countByRole = new Map(counts.map(({ _id, count }) => [_id.toString(), count]));
  return res.json({
    permissions: PERMISSIONS,
    roles: roles.map((role) => ({ ...role, staffCount: countByRole.get(role._id.toString()) || 0 })),
  });
}

async function createRole(req, res) {
  const input = validateRoleInput(req.body, req.user.role.permissions);
  if (input.error) return res.status(400).json({ message: input.error });

  const role = await Role.create(input);
  return res.status(201).json({ role });
}

async function updateRole(req, res) {
  if (!mongoose.isValidObjectId(req.params.roleId)) {
    return res.status(400).json({ message: "Invalid role." });
  }
  const role = await Role.findById(req.params.roleId);
  if (!role) return res.status(404).json({ message: "Role not found." });
  if (role.isSystem) return res.status(403).json({ message: "The system administrator role cannot be changed." });

  const input = validateRoleInput(req.body, req.user.role.permissions);
  if (input.error) return res.status(400).json({ message: input.error });
  Object.assign(role, input);
  await role.save();
  return res.json({ role });
}

async function deleteRole(req, res) {
  if (!mongoose.isValidObjectId(req.params.roleId)) {
    return res.status(400).json({ message: "Invalid role." });
  }
  const role = await Role.findById(req.params.roleId);
  if (!role) return res.status(404).json({ message: "Role not found." });
  if (role.isSystem) return res.status(403).json({ message: "The system administrator role cannot be deleted." });
  if (await User.exists({ role: role._id })) {
    return res.status(409).json({ message: "Reassign staff using this role before deleting it." });
  }

  await role.deleteOne();
  return res.json({ message: "Role deleted." });
}

async function listStaff(req, res) {
  const staff = await User.find().sort({ createdAt: -1 }).populate("role");
  const roles = await Role.find({
    $or: [{ isSystem: false }, { name: /^(student|instructor|bursar)$/i, isSystem: true }],
  }).sort({ name: 1 }).lean();
  return res.json({ staff: staff.map(serializeStaff), roles });
}

async function createStaff(req, res) {
  const { name, email, password, roleId, courseId } = req.body;
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ message: "Enter a staff name of up to 100 characters." });
  }
  if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (typeof password !== "string" || password.length < 10 || password.length > 128) {
    return res.status(400).json({ message: "Password must be between 10 and 128 characters." });
  }
  if (!mongoose.isValidObjectId(roleId)) return res.status(400).json({ message: "Choose a valid account role." });

  const role = await Role.findById(roleId);
  if (!role || !isAssignableRole(role)) return res.status(400).json({ message: "Choose a valid account role." });
  if (isInstructorRole(role)) {
    if (!COURSE_IDS.includes(courseId)) return res.status(400).json({ message: "Choose a course for this instructor." });
    if (await User.exists({ courseId })) return res.status(409).json({ message: "That course already has an instructor." });
  } else if (courseId) {
    return res.status(400).json({ message: "Only instructor accounts can be assigned a course." });
  }
  if (!canAssignRole(req.user, role)) {
    return res.status(403).json({ message: "You cannot assign a role with permissions you do not have." });
  }
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: "An account with that email already exists." });
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: await bcrypt.hash(password, 12),
    role: role._id,
    ...(isInstructorRole(role) ? { courseId } : {}),
  });
  await user.populate("role");
  return res.status(201).json({ staff: serializeStaff(user) });
}

async function updateStaff(req, res) {
  if (!mongoose.isValidObjectId(req.params.staffId)) {
    return res.status(400).json({ message: "Invalid staff account." });
  }
  const user = await User.findById(req.params.staffId).populate("role");
  if (!user) return res.status(404).json({ message: "Staff account not found." });

  const { name, email, roleId, isActive, password, courseId } = req.body;
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ message: "Enter a staff name of up to 100 characters." });
    }
    user.name = name.trim();
  }
  if (email !== undefined) {
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (await User.exists({ email: normalizedEmail, _id: { $ne: user._id } })) {
      return res.status(409).json({ message: "A staff account with that email already exists." });
    }
    user.email = normalizedEmail;
  }
  let targetRole = user.role;
  if (roleId !== undefined) {
    if (user._id.equals(req.user._id)) {
      return res.status(400).json({ message: "You cannot change your own access role." });
    }
    if (!mongoose.isValidObjectId(roleId)) return res.status(400).json({ message: "Choose a valid account role." });
    const role = await Role.findById(roleId);
    if (!role || !isAssignableRole(role)) return res.status(400).json({ message: "Choose a valid account role." });
    if (!canAssignRole(req.user, role)) {
      return res.status(403).json({ message: "You cannot assign a role with permissions you do not have." });
    }
    targetRole = role;
  }
  if (isInstructorRole(targetRole)) {
    const assignedCourseId = courseId === undefined ? user.courseId : courseId;
    if (!COURSE_IDS.includes(assignedCourseId)) {
      return res.status(400).json({ message: "Choose a course for this instructor." });
    }
    if (await User.exists({ courseId: assignedCourseId, _id: { $ne: user._id } })) {
      return res.status(409).json({ message: "That course already has an instructor." });
    }
    user.courseId = assignedCourseId;
  } else {
    if (courseId) return res.status(400).json({ message: "Only instructor accounts can be assigned a course." });
    user.courseId = undefined;
  }
  user.role = targetRole._id;
  if (isActive !== undefined) {
    if (typeof isActive !== "boolean") return res.status(400).json({ message: "Account status must be active or inactive." });
    if (user._id.equals(req.user._id) && !isActive) {
      return res.status(400).json({ message: "You cannot deactivate your own account." });
    }
    user.isActive = isActive;
  }
  if (password !== undefined) {
    if (typeof password !== "string" || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: "Password must be between 10 and 128 characters." });
    }
    user.password = await bcrypt.hash(password, 12);
  }

  await user.save();
  await user.populate("role");
  return res.json({ staff: serializeStaff(user) });
}

async function deleteStaff(req, res) {
  if (!mongoose.isValidObjectId(req.params.staffId)) {
    return res.status(400).json({ message: "Invalid staff account." });
  }
  const user = await User.findById(req.params.staffId);
  if (!user) return res.status(404).json({ message: "Staff account not found." });
  if (user._id.equals(req.user._id)) {
    return res.status(400).json({ message: "You cannot delete your own account." });
  }

  await user.deleteOne();
  return res.json({ message: "Staff account deleted." });
}

module.exports = {
  dashboard,
  listRoles,
  createRole,
  updateRole,
  deleteRole,
  listStaff,
  createStaff,
  updateStaff,
  deleteStaff,
};
