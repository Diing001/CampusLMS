const PERMISSIONS = [
  { key: "dashboard.view", label: "View dashboard", group: "Dashboard" },
  { key: "staff.view", label: "View accounts", group: "Accounts" },
  { key: "staff.create", label: "Create accounts", group: "Accounts" },
  { key: "staff.update", label: "Update accounts", group: "Accounts" },
  { key: "staff.delete", label: "Delete accounts", group: "Accounts" },
  { key: "roles.view", label: "View roles", group: "Roles" },
  { key: "roles.create", label: "Create roles", group: "Roles" },
  { key: "roles.update", label: "Update roles", group: "Roles" },
  { key: "roles.delete", label: "Delete roles", group: "Roles" },
  { key: "fees.view", label: "View fee ledger", group: "Finance" },
];

module.exports = { PERMISSIONS };
