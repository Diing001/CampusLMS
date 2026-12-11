const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const CourseContent = require("../models/CourseContent");
const ChatHistory = require("../models/ChatHistory");
const ChatConversation = require("../models/ChatConversation");
const {
  chat,
  createConversation,
  getConversation,
  getConversations,
  getConversationTitle,
  mergeConversation,
} = require("../controllers/chatController");

const originalFetch = global.fetch;
const originalApiKey = process.env.OPEN_ROUTER_API_KEY;
const originalFindContent = CourseContent.find;
const originalFindHistory = ChatHistory.findOne;
const originalFindConversation = ChatConversation.findOne;
const originalFindConversations = ChatConversation.find;
const originalUpdateConversation = ChatConversation.findOneAndUpdate;
const originalCreateConversation = ChatConversation.create;

afterEach(() => {
  global.fetch = originalFetch;
  CourseContent.find = originalFindContent;
  ChatHistory.findOne = originalFindHistory;
  ChatConversation.findOne = originalFindConversation;
  ChatConversation.find = originalFindConversations;
  ChatConversation.findOneAndUpdate = originalUpdateConversation;
  ChatConversation.create = originalCreateConversation;
  if (originalApiKey === undefined) delete process.env.OPEN_ROUTER_API_KEY;
  else process.env.OPEN_ROUTER_API_KEY = originalApiKey;
});

function createResponse() {
  return {
    statusCode: 200,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function queryResult(value) {
  return {
    select() { return this; },
    sort() { return this; },
    lean: async () => value,
  };
}

test("extends saved history without duplicating the submitted overlap", () => {
  const history = [
    { role: "user", content: "First question" },
    { role: "assistant", content: "First answer" },
  ];
  const incoming = [
    ...history,
    { role: "user", content: "Follow-up question" },
  ];

  assert.deepEqual(mergeConversation(history, incoming), incoming);
});

test("keeps conversations separately titled from the first user message", () => {
  assert.equal(getConversationTitle([
    { role: "assistant", content: "Welcome" },
    { role: "user", content: "Help me study biology" },
  ]), "Help me study biology");
  assert.equal(getConversationTitle([]), "New conversation");
});

test("lists conversations only for the authenticated account and migrates legacy history", async () => {
  const legacyId = "64b000000000000000000001";
  let migrationQuery;
  let migrationUpdate;
  let listFilter;
  ChatHistory.findOne = () => queryResult({
    _id: legacyId,
    messages: [{ role: "user", content: "A saved legacy question" }],
  });
  ChatConversation.findOneAndUpdate = async (filter, update) => {
    migrationQuery = filter;
    migrationUpdate = update;
  };
  ChatConversation.find = (filter) => {
    listFilter = filter;
    return queryResult([{
      _id: "64b000000000000000000002",
      title: "A saved legacy question",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    }]);
  };
  const res = createResponse();

  await getConversations({
    user: { _id: "64b000000000000000000003", role: { name: "student" } },
  }, res);

  assert.deepEqual(migrationQuery, { legacyHistoryId: legacyId });
  assert.equal(migrationUpdate.$setOnInsert.title, "A saved legacy question");
  assert.deepEqual(listFilter, { userId: "64b000000000000000000003" });
  assert.equal(res.body.conversations[0].id, "64b000000000000000000002");
});

test("creates a new conversation for the authenticated account", async () => {
  ChatHistory.findOne = () => queryResult(null);
  let createInput;
  ChatConversation.create = async (input) => {
    createInput = input;
    return {
      ...input,
      _id: "64b000000000000000000004",
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    };
  };
  const res = createResponse();

  await createConversation({
    user: { _id: "64b000000000000000000003", role: { name: "student" } },
  }, res);

  assert.equal(res.statusCode, 201);
  assert.equal(createInput.userId, "64b000000000000000000003");
  assert.equal(res.body.conversation.title, "New conversation");
});

test("does not allow a user to open another account's conversation", async () => {
  let filter;
  ChatConversation.findOne = (query) => {
    filter = query;
    return { lean: async () => null };
  };
  const res = createResponse();

  await getConversation({
    params: { conversationId: "64b000000000000000000002" },
    user: { _id: "64b000000000000000000003", role: { name: "student" } },
  }, res);

  assert.deepEqual(filter, {
    _id: "64b000000000000000000002",
    userId: "64b000000000000000000003",
  });
  assert.equal(res.statusCode, 404);
});

test("saves each assistant exchange in its selected conversation", async () => {
  process.env.OPEN_ROUTER_API_KEY = "test-key";
  CourseContent.find = () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => [],
  });
  const conversation = {
    _id: "64b000000000000000000002",
    userId: "64b000000000000000000003",
    title: "New conversation",
    messages: [],
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    save: async function save() {},
  };
  let filter;
  ChatConversation.findOne = async (query) => {
    filter = query;
    return conversation;
  };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: "A useful answer" } }] }),
  });
  const res = createResponse();

  await chat({
    user: { _id: "64b000000000000000000003", role: { name: "student" } },
    body: {
      conversationId: "64b000000000000000000002",
      messages: [{ role: "user", content: "Continue from here" }],
    },
  }, res);

  assert.deepEqual(filter, {
    _id: "64b000000000000000000002",
    userId: "64b000000000000000000003",
  });
  assert.equal(conversation.title, "Continue from here");
  assert.deepEqual(conversation.messages, [
    { role: "user", content: "Continue from here" },
    { role: "assistant", content: "A useful answer" },
  ]);
  assert.equal(res.body.conversation.id, "64b000000000000000000002");
});
