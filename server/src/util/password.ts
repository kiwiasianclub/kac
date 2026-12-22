import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { ScryptOptions } from "node:crypto";

// Passwords are stored as a salted scrypt hash, never as the password itself.
// scrypt ships with Node, so there is nothing extra to install. The cost is
// kept modest (16 MB per hash) because the Fly machines only have 256 MB.
const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const MAX_N = 131072; // refuse stored hashes that would use huge amounts of memory
const MAX_MEMORY = 256 * 1024 * 1024;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const derive = (
  password: string,
  salt: Buffer,
  options: ScryptOptions
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      { ...options, maxmem: MAX_MEMORY },
      (error, key) => (error ? reject(error) : resolve(key))
    );
  });

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N, r: R, p: P });
  return [
    "scrypt",
    N,
    R,
    P,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
};

export const verifyPassword = async (
  password: string,
  stored: string
): Promise<boolean> => {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (![n, r, p].every(Number.isInteger) || n < 2 || n > MAX_N) return false;

  const salt = Buffer.from(parts[4], "base64");
  const expected = Buffer.from(parts[5], "base64");
  if (expected.length !== KEY_LENGTH) return false;

  const actual = await derive(password, salt, { N: n, r, p });
  return timingSafeEqual(actual, expected);
};

// Used when an email has no account, so a wrong email takes as long to answer
// as a wrong password and the response does not reveal which one it was.
let dummyHash: Promise<string> | null = null;
export const spendTimeLikeAHash = async (password: string) => {
  dummyHash ??= hashPassword("not-a-real-password");
  await verifyPassword(password, await dummyHash);
};

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "12345678",
  "123456789",
  "1234567890",
  "11111111",
  "00000000",
  "qwertyui",
  "qwerty123",
  "iloveyou",
  "letmein1",
  "abcd1234",
  "kiwiasianclub",
  "kacmember",
]);

// Returns a message for the person, or null when the password is acceptable.
export const checkPasswordRules = (
  password: unknown,
  email: string
): string | null => {
  if (typeof password !== "string") return "Enter a password.";
  if (password.length < PASSWORD_MIN_LENGTH)
    return `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`;
  if (password.length > PASSWORD_MAX_LENGTH)
    return `Use at most ${PASSWORD_MAX_LENGTH} characters for your password.`;
  if (password.trim().length === 0)
    return "Your password cannot be only spaces.";

  const lowered = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lowered))
    return "That password is too easy to guess. Choose a different one.";
  if (lowered === email.toLowerCase())
    return "Your password cannot be the same as your email.";

  return null;
};
