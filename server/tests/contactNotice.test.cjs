const { test, mock, afterEach, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.CLIENT_URL = "https://www.kiwiasianclub.com";
process.env.RESEND_API_KEY = "re_test";
process.env.MAIL_FROM = "KAC <no-reply@example.com>";
delete process.env.CONTACT_NOTIFY_EMAIL;

const { Contact } = require("../src/model/contact");
const { addContact } = require("../src/controllers/contactController");

let sent;
beforeEach(() => {
  sent = [];
  mock.method(globalThis, "fetch", async (url, init) => {
    sent.push(JSON.parse(init.body));
    return { ok: true, status: 200, text: async () => "" };
  });
  mock.method(Contact.prototype, "save", async function () {
    this.createdAt = new Date("2026-12-23T01:00:00Z");
    return this;
  });
});
afterEach(() => mock.restoreAll());

function response() {
  return {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}
const request = (body, ip = "1.1.1.1") => ({ body, ip });

test("a contact form response emails the club with the details and a reply-to", async () => {
  const res = response();
  await addContact(
    request({
      name: "Ann <b>Lee</b>",
      email: "ann@example.com",
      message: "Hi!\nIs the camp open to first years?",
      resolved: true,
    }),
    res
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.resolved, false); // not taken from the request
  assert.equal(sent.length, 1);
  const mail = sent[0];
  assert.deepEqual(mail.to, ["kiwiasian@gmail.com"]);
  assert.equal(mail.reply_to, "ann@example.com");
  assert.match(mail.subject, /^New contact form message from Ann/);
  assert.match(mail.text, /Email: ann@example\.com/);
  assert.match(mail.text, /Is the camp open to first years\?/);
  assert.match(mail.html, /Ann &#60;b&#62;Lee&#60;\/b&#62;/); // escaped
  assert.doesNotMatch(mail.html, /<b>Lee/);
  assert.match(mail.text, /Wednesday, 23 December 2026/);
});

test("the response is still saved when the email cannot be sent", async () => {
  globalThis.fetch.mock.restore();
  mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 500,
    text: async () => "down",
  }));
  mock.method(console, "error", () => {});
  const res = response();
  await addContact(
    request({ name: "A", email: "a@b.com", message: "hello" }, "2.2.2.2"),
    res
  );
  assert.equal(res.statusCode, 201);
});

test("missing, wrong-type and oversized fields are refused and nothing is sent", async () => {
  for (const body of [
    {},
    { name: "A", email: "a@b.com" },
    { name: "A", email: "a@b.com", message: "   " },
    { name: "A", email: "a@b.com", message: { $ne: 1 } },
    { name: "A", email: "a@b.com", message: "x".repeat(5001) },
  ]) {
    const res = response();
    await addContact(request(body, "3.3.3.3"), res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(sent.length, 0);
});

test("one address can only send a few messages an hour", async () => {
  let last;
  for (let i = 0; i < 9; i++) {
    last = response();
    await addContact(
      request({ name: "A", email: "a@b.com", message: "hi" }, "4.4.4.4"),
      last
    );
  }
  assert.equal(last.statusCode, 429);
  assert.equal(sent.length, 8);
});
