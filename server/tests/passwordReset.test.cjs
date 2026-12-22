const { test, mock, afterEach, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.CLIENT_URL = "https://www.kiwiasianclub.com";
process.env.RESEND_API_KEY = "re_test";
process.env.MAIL_FROM = "KAC <no-reply@example.com>";

const { Credential } = require("../src/model/credential");
const { User } = require("../src/model/user");
const {
  requestPasswordReset,
  resetPassword,
} = require("../src/util/passwordReset");
const mongoose = require("mongoose");

let sent;
beforeEach(() => {
  sent = [];
  mock.method(globalThis, "fetch", async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body), headers: init.headers });
    return { ok: true, status: 200, text: async () => "" };
  });
});
afterEach(() => mock.restoreAll());

const account = (extra = {}) => ({
  _id: "c1",
  email: "ann@example.com",
  ...extra,
});

test("an account gets an email with a one hour link, and only the hash is stored", async () => {
  mock.method(Credential, "findOne", async () => account());
  mock.method(User, "findOne", async () => null);
  let update;
  mock.method(Credential, "updateOne", async (filter, doc) => {
    update = doc;
    return { modifiedCount: 1 };
  });

  await requestPasswordReset("ann@example.com");

  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://api.resend.com/emails");
  assert.equal(sent[0].headers.Authorization, "Bearer re_test");
  assert.deepEqual(sent[0].body.to, ["ann@example.com"]);
  const link = sent[0].body.text.match(/https:\/\/\S+/)[0];
  const token = new URL(link).searchParams.get("token");
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.equal(new URL(link).pathname, "/login");
  assert.equal(new URL(link).searchParams.get("mode"), "reset");
  assert.notEqual(update.$set.resetTokenHash, token);
  assert.match(update.$set.resetTokenHash, /^[0-9a-f]{64}$/);
  const minutes = (update.$set.resetExpires - Date.now()) / 60000;
  assert.ok(minutes > 58 && minutes <= 60);
});

test("no email is sent for an unknown address, an unfinished sign-up, or a Google member", async () => {
  mock.method(Credential, "updateOne", async () => ({ modifiedCount: 1 }));
  mock.method(User, "findOne", async () => null);

  mock.method(Credential, "findOne", async () => null);
  await requestPasswordReset("nobody@example.com");

  Credential.findOne.mock.restore();
  mock.method(Credential, "findOne", async () =>
    account({ pendingUntil: new Date() })
  );
  await requestPasswordReset("ann@example.com");

  Credential.findOne.mock.restore();
  mock.method(Credential, "findOne", async () => account());
  User.findOne.mock.restore();
  mock.method(User, "findOne", async () => ({ googleUid: "google-123" }));
  await requestPasswordReset("ann@example.com");

  assert.equal(sent.length, 0);
});

test("a failing email provider is reported", async () => {
  mock.method(Credential, "findOne", async () => account());
  mock.method(User, "findOne", async () => null);
  mock.method(Credential, "updateOne", async () => ({ modifiedCount: 1 }));
  globalThis.fetch.mock.restore();
  mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 403,
    text: async () => "domain not verified",
  }));
  await assert.rejects(requestPasswordReset("ann@example.com"), /403/);
});

test("a valid link sets the new password once and signs old sessions out", async () => {
  const token = "a".repeat(64);
  let filter;
  mock.method(Credential, "findOne", async (f) => {
    filter = f;
    return account();
  });
  let update;
  mock.method(Credential, "updateOne", async (f, doc) => {
    update = doc;
    return { modifiedCount: 1 };
  });
  let sessionFilter;
  mock.method(mongoose.connection, "collection", () => ({
    deleteMany: async (f) => {
      sessionFilter = f;
    },
  }));

  const result = await resetPassword(token, "a brand new passphrase");

  assert.deepEqual(result, { ok: true, email: "ann@example.com" });
  assert.match(filter.resetTokenHash, /^[0-9a-f]{64}$/);
  assert.notEqual(filter.resetTokenHash, token);
  assert.ok(filter.resetExpires.$gt instanceof Date);
  assert.match(update.$set.passwordHash, /^scrypt\$/);
  assert.deepEqual(update.$unset, { resetTokenHash: 1, resetExpires: 1 });
  assert.equal(sessionFilter["session.passport.user.id"], "pw:c1");
});

test("bad, expired, used or malformed links change nothing", async () => {
  let updated = false;
  mock.method(Credential, "updateOne", async () => {
    updated = true;
    return { modifiedCount: 0 };
  });
  mock.method(Credential, "findOne", async () => null);

  for (const token of [undefined, "short", "z".repeat(64), "a".repeat(64)]) {
    const result = await resetPassword(token, "a brand new passphrase");
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.match(result.message, /expired or was already used/);
  }
  assert.equal(updated, false);
});

test("a weak password is refused and the link stays usable", async () => {
  mock.method(Credential, "findOne", async () => account());
  let updated = false;
  mock.method(Credential, "updateOne", async () => {
    updated = true;
    return { modifiedCount: 1 };
  });

  const result = await resetPassword("a".repeat(64), "short");
  assert.equal(result.ok, false);
  assert.match(result.message, /at least 8/);
  assert.equal(updated, false);
});

test("a link used twice at the same time only works once", async () => {
  mock.method(Credential, "findOne", async () => account());
  mock.method(Credential, "updateOne", async () => ({ modifiedCount: 0 }));
  const result = await resetPassword("a".repeat(64), "a brand new passphrase");
  assert.equal(result.ok, false);
});
