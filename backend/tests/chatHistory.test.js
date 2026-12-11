const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const CourseContent = require("../models/CourseContent");
const ChatHistory = require("../models/ChatHistory");
const { chat, getHistory, mergeConversation } = require("../controllers/chatController");

const originalFetch = global.fetch;
const originalApiKey = process.env.OPEN_ROUTER_API_KEY;
const originalFindContent = CourseContent.find;
const originalFindHistory = ChatHistory.findOne;
const originalUpdateHistory = ChatHistory.findOneAndUpdate;

afterEach(() => {
  global.fetch = originalFetch;
  CourseContent.find = originalFindContent;
  ChatHistory.findOne = originalFindHistory;
  ChatHistory.findOneAndUpdate = originalUpdateHistory;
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

test("keeps existing history when the submitted messages do not overlap", () => {
  const history = [{ role: "user", content: "An older conversation" }];
  const incoming = [{ role: "user", content: "A new conversation" }];

  assert.deepEqual(mergeConversation(history, incoming), [...history, ...incoming]);
});

test("loads history for the authenticated account only", async () => {
  let filter;
  const savedMessages = [{ role: "user", content: "My saved question" }];
  ChatHistory.findOne = (query) => {
    filter = query;
    return {
      select() { return this; },
      lean: async () => ({ messages: savedMessages }),
    };
  };
  const res = createResponse();

  await getHistory({
    user: { _id: "student-1", role: { name: "student" } },
  }, res);

  assert.deepEqual(filter, { userId: "student-1" });
  assert.deepEqual(res.body, { messages: savedMessages });
});

test("saves the assistant exchange to the authenticated account history", async () => {
  process.env.OPEN_ROUTER_API_KEY = "test-key";
  CourseContent.find = () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => [],
  });
  const existingMessages = [
    { role: "user", content: "Earlier question" },
    { role: "assistant", content: "Earlier answer" },
  ];
  ChatHistory.findOne = () => ({
    select() { return this; },
    lean: async () => ({ messages: existingMessages }),
  });
  let savedFilter;
  let savedUpdate;
  ChatHistory.findOneAndUpdate = async (filter, update) => {
    savedFilter = filter;
    savedUpdate = update;
  };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: "A useful answer" } }] }),
  });
  const res = createResponse();

  await chat({
    user: { _id: "student-1", role: { name: "student" } },
    body: {
      messages: [
        ...existingMessages,
        { role: "user", content: "Continue from here" },
      ],
    },
  }, res);

  assert.deepEqual(savedFilter, { userId: "student-1" });
  assert.deepEqual(savedUpdate.$set.messages, [
    ...existingMessages,
    { role: "user", content: "Continue from here" },
    { role: "assistant", content: "A useful answer" },
  ]);
  assert.deepEqual(res.body, { answer: "A useful answer" });
});
