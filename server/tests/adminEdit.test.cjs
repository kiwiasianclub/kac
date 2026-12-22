const { test, mock, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const stripePath = require.resolve("stripe");
require(stripePath);
const originalStripe = require.cache[stripePath].exports;
require.cache[stripePath].exports = class Stripe {
  constructor() {
    return {};
  }
};
const controller = require("../src/controllers/userController");
require.cache[stripePath].exports = originalStripe;

const { User } = require("../src/model/user");
const { Credential } = require("../src/model/credential");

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

const target = (extra = {}) => ({
  _id: "u1",
  googleUid: "g1",
  email: "ann@example.com",
  isAdmin: false,
  ...extra,
});

test("an admin can change any member detail", async () => {
  mock.method(User, "findById", async () => target());
  let update;
  mock.method(User, "findByIdAndUpdate", async (id, doc) => {
    update = doc;
    return { _id: id };
  });

  const res = response();
  await controller.updateUser(
    {
      params: { id: "u1" },
      body: {
        firstName: "Anna",
        lastName: "Lee",
        mobileNumber: "0211234567",
        gender: "Female",
        university: "The University of Auckland",
        studentId: "123456789",
        upi: "alee123",
        yearOfStudy: 3,
        faculties: ["Engineering", "Science"],
        latestMembershipYear: 2027,
        signUpMethod: "In-person",
        signedUpBy: "Olivia",
        cardNumber: "42",
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(update.$set.firstName, "Anna");
  assert.equal(update.$set.yearOfStudy, 3);
  assert.deepEqual(update.$set.faculties, ["Engineering", "Science"]);
  assert.equal(update.$set.cardNumber, "42");
  // How they signed up is a record, so it is never changed.
  assert.equal(update.$set.signUpMethod, undefined);
  assert.equal(update.$set.signedUpBy, undefined);
  assert.equal(update.$unset, undefined);
});

test("blank optional details are removed instead of rejected", async () => {
  mock.method(User, "findById", async () => target());
  let update;
  mock.method(User, "findByIdAndUpdate", async (id, doc) => {
    update = doc;
    return { _id: id };
  });

  const res = response();
  await controller.updateUser(
    {
      params: { id: "u1" },
      body: {
        firstName: "Ann",
        university: "None",
        faculties: [],
        studentId: "",
        upi: "",
        yearOfStudy: "",
        cardNumber: "",
      },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(update.$set.faculties, []);
  assert.deepEqual(Object.keys(update.$unset).sort(), [
    "cardNumber",
    "studentId",
    "upi",
    "yearOfStudy",
  ]);
});

test("bad details are rejected", async () => {
  const res = response();
  await controller.updateUser(
    { params: { id: "u1" }, body: { mobileNumber: "abc", gender: "Robot" } },
    res
  );
  assert.equal(res.statusCode, 400);
});

test("changing the email of a password account changes its login too", async () => {
  mock.method(User, "findById", async () => target({ googleUid: "pw:abc123" }));
  mock.method(User, "findByIdAndUpdate", async (id) => ({ _id: id }));
  mock.method(Credential, "exists", async () => null);
  let credential;
  mock.method(Credential, "findByIdAndUpdate", async (id, doc) => {
    credential = { id, doc };
  });

  const res = response();
  await controller.updateUser(
    { params: { id: "u1" }, body: { email: "New@Example.com" } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(credential, {
    id: "abc123",
    doc: { email: "new@example.com" },
  });
});

test("an email already used by another login is refused", async () => {
  mock.method(User, "findById", async () => target({ googleUid: "pw:abc123" }));
  mock.method(Credential, "exists", async () => ({ _id: "other" }));
  const update = mock.method(User, "findByIdAndUpdate", async () => ({}));

  const res = response();
  await controller.updateUser(
    { params: { id: "u1" }, body: { email: "taken@example.com" } },
    res
  );

  assert.equal(res.statusCode, 409);
  assert.equal(update.mock.callCount(), 0);
});

test("a duplicate student ID gives a clear message", async () => {
  mock.method(User, "findById", async () => target());
  mock.method(User, "findByIdAndUpdate", async () => {
    const error = new Error("dup");
    error.code = 11000;
    error.keyPattern = { studentId: 1 };
    throw error;
  });

  const res = response();
  await controller.updateUser(
    { params: { id: "u1" }, body: { studentId: "123456789" } },
    res
  );

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /student ID/);
});
