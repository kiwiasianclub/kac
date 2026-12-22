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
const controller = require("../src/controllers/cashSignupController");
require.cache[stripePath].exports = originalStripe;

const { User } = require("../src/model/user");
const { Payment } = require("../src/model/payment");
const { CashSignup } = require("../src/model/cashSignup");
const { MembershipPrice } = require("../src/model/membershipPrice");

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

const goodBody = {
  firstName: "Ann",
  lastName: "Lee",
  mobileNumber: "0211234567",
  gender: "Female",
  university: "The University of Auckland",
  studentId: "123456789",
  upi: "alee123",
  yearOfStudy: 2,
  faculties: ["Engineering"],
  signUpMethod: "Online",
  signedUpBy: "No exec",
};

const memberReq = (body = goodBody, id = "g1") => ({
  isAuthenticated: () => true,
  user: { id, emails: [{ value: "ann@example.com" }] },
  body,
  params: {},
});

test("creating a cash sign-up stores the details and returns a token", async () => {
  mock.method(User, "exists", async () => null);
  mock.method(MembershipPrice, "findById", () => ({
    lean: async () => ({ amountCents: 600 }),
  }));
  let update;
  mock.method(CashSignup, "findOneAndUpdate", async (filter, doc, opts) => {
    update = { filter, doc, opts };
    return { token: "tok123" };
  });

  const res = response();
  await controller.createCashSignup(memberReq(), res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { token: "tok123", amountCents: 600 });
  assert.deepEqual(update.filter, { googleUid: "g1", status: "pending" });
  assert.equal(update.opts.upsert, true);
  assert.equal(update.doc.$set.values.firstName, "Ann");
  assert.ok(update.doc.$setOnInsert.token.length >= 30);
});

test("a cash sign-up with missing details is rejected", async () => {
  const res = response();
  await controller.createCashSignup(
    memberReq({ ...goodBody, firstName: "" }),
    res
  );
  assert.equal(res.statusCode, 400);
});

test("a cash sign-up is refused when the student ID is already a member's", async () => {
  mock.method(User, "exists", async (query) => (query.studentId ? {} : null));
  const res = response();
  await controller.createCashSignup(memberReq(), res);
  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /student ID/);
});

test("confirming creates the member and a payment record, once", async () => {
  const request = {
    _id: "r1",
    googleUid: "g1",
    email: "ann@example.com",
    amountCents: 600,
    values: {
      firstName: "Ann",
      lastName: "Lee",
      mobileNumber: "0211234567",
      university: "The University of Auckland",
      yearOfStudy: 2,
      faculties: ["Engineering"],
    },
  };
  let claimed = false;
  mock.method(CashSignup, "findOneAndUpdate", async () => {
    if (claimed) return null;
    claimed = true;
    return request;
  });
  mock.method(CashSignup, "findOne", async () => ({ status: "confirmed" }));
  mock.method(CashSignup, "updateOne", async () => ({}));
  let created;
  mock.method(User, "create", async (doc) => {
    created = doc;
    return { _id: "u1" };
  });
  let payment;
  mock.method(Payment, "create", async (doc) => {
    payment = doc;
    return doc;
  });

  const adminReq = { user: { id: "admin1" }, params: { token: "tok123" } };
  const first = response();
  await controller.confirmCashSignup(adminReq, first);
  assert.equal(first.statusCode, 200);
  assert.equal(created.googleUid, "g1");
  assert.equal(created.email, "ann@example.com");
  assert.equal(payment.stripePaymentIntentId, "cash_r1");
  assert.equal(payment.amount, 600);

  const second = response();
  await controller.confirmCashSignup(adminReq, second);
  assert.equal(second.statusCode, 409);
});

test("a clash while confirming puts the request back to pending", async () => {
  mock.method(CashSignup, "findOneAndUpdate", async () => ({
    _id: "r1",
    googleUid: "g1",
    email: "a@b.com",
    amountCents: 600,
    values: {},
  }));
  let reverted;
  mock.method(CashSignup, "updateOne", async (_f, update) => {
    reverted = update;
    return {};
  });
  mock.method(User, "create", async () => {
    const error = new Error("dup");
    error.code = 11000;
    error.keyPattern = { upi: 1 };
    throw error;
  });

  const res = response();
  await controller.confirmCashSignup(
    { user: { id: "admin1" }, params: { token: "t" } },
    res
  );
  assert.equal(res.statusCode, 409);
  assert.equal(reverted.$set.status, "pending");
});

test("status says confirmed once the account exists", async () => {
  mock.method(User, "exists", async () => ({}));
  const res = response();
  await controller.getMyCashSignupStatus(memberReq(), res);
  assert.deepEqual(res.body, { status: "confirmed" });
});
