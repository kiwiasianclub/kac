export const FACULTIES = [
  "Arts",
  "Business School",
  "Creative Arts and Industries",
  "Education and Social Work",
  "Engineering",
  "Law",
  "Medical and Health Sciences",
  "Science",
  "Other",
];

// Keep these in step with client/src/constants/signup.ts
const CHOICE_FIELDS = {
  gender: {
    label: "Gender",
    options: ["Male", "Female", "Non-binary", "Other", "Prefer not to say"],
  },
  signUpMethod: {
    label: "Sign Up Method",
    options: [
      "In-person",
      "Online",
      // Answers from the old sign-up form, still on older members.
      "Clubs Expo / O-Week",
      "Social Media / Online",
      "Friend / Word of Mouth",
      "KAC Event",
      "Other",
    ],
  },
};

type UserValidationOptions = {
  // The sign-up form lets a member say they forgot their student ID or UPI.
  // They are asked to add it later.
  allowForgotIds?: boolean;
  // When a member edits their own details, an empty student ID or UPI is just
  // ignored (it never wipes a saved one).
  optionalIds?: boolean;
  allowEmail?: boolean;
  allowLatestMembershipYear?: boolean;
  allowYearOfStudy?: boolean;
  requireAll?: boolean;
  // Only the fields that are sent get checked (for example, the admin changing
  // just the admin switch). A field that is sent must still be filled in.
  partial?: boolean;
  requireYearOfStudy?: boolean;
};

type ValidatedUserFields = Partial<{
  cardNumber: string;
  email: string;
  faculties: string[];
  firstName: string;
  gender: string;
  signedUpBy: string;
  signUpMethod: string;
  lastName: string;
  latestMembershipYear: number | null;
  mobileNumber: string;
  studentId: string;
  university: string;
  upi: string;
  yearOfStudy: number;
}>;

type ValidationRule = {
  label: string;
  maxLength: number;
  pattern: RegExp;
  patternMessage: string;
  required?: boolean;
};

const DIGITS_ONLY = /^\d+$/;
const SAFE_TEXT = /^[A-Za-z0-9 ]+$/;
// Letters in any language, spaces, hyphens and apostrophes.
const SAFE_NAME = new RegExp("^[\\p{L}\\p{M} '’-]+$", "u");
const SAFE_ID = /^[A-Za-z0-9]+$/;
const SIMPLE_EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

const STRING_RULES = {
  firstName: {
    label: "First Name",
    maxLength: 60,
    pattern: SAFE_NAME,
    patternMessage: "First Name can only contain letters, spaces, - and '.",
    required: true,
  },
  lastName: {
    label: "Last Name",
    maxLength: 60,
    pattern: SAFE_NAME,
    patternMessage: "Last Name can only contain letters, spaces, - and '.",
    required: true,
  },
  mobileNumber: {
    label: "Phone Number",
    maxLength: 20,
    pattern: DIGITS_ONLY,
    patternMessage: "Phone Number can only contain numbers.",
    required: true,
  },
  studentId: {
    label: "Student Number",
    maxLength: 20,
    pattern: DIGITS_ONLY,
    patternMessage: "Student Number can only contain numbers.",
    required: false,
  },
  university: {
    label: "University",
    maxLength: 120,
    pattern: SAFE_TEXT,
    patternMessage: "University can only contain letters, numbers, and spaces.",
    required: false,
  },
  upi: {
    label: "Student Username / UPI",
    maxLength: 32,
    pattern: SAFE_ID,
    patternMessage:
      "Student Username / UPI can only contain letters and numbers.",
    required: false,
  },
} satisfies Record<string, ValidationRule>;

type StringUserField = keyof typeof STRING_RULES;

const hasOwn = (input: Record<string, unknown>, field: string) =>
  Object.prototype.hasOwnProperty.call(input, field);

const normalizeWhitespace = (value: string) =>
  value.trim().replace(/\s+/g, " ");

const isStudentDetailsRequired = (input: Record<string, unknown>) => {
  const university =
    typeof input.university === "string" ? input.university.trim() : "";

  return university === "The University of Auckland";
};

const requiresFacultySelection = (input: Record<string, unknown>) => {
  const university =
    typeof input.university === "string" ? input.university.trim() : "";

  return !!university && university !== "None";
};

const getString = (
  input: Record<string, unknown>,
  field: StringUserField,
  errors: string[]
) => {
  const value = input[field];

  if (typeof value !== "string") {
    errors.push(`${STRING_RULES[field].label} must be text.`);
    return null;
  }

  return normalizeWhitespace(value);
};

const validateStringField = (
  input: Record<string, unknown>,
  field: StringUserField,
  values: ValidatedUserFields,
  errors: string[],
  requireAll: boolean,
  partial: boolean,
  optionalId: boolean
) => {
  const rule = STRING_RULES[field];
  const isRequired = "required" in rule && rule.required === true;
  const shouldRequire =
    field === "studentId" || field === "upi"
      ? isStudentDetailsRequired(input) && !optionalId
      : isRequired || requireAll;

  if (!hasOwn(input, field)) {
    if (shouldRequire && !partial) {
      errors.push(`${rule.label} is required.`);
    }

    return;
  }

  if (input[field] === null) {
    if (shouldRequire) {
      errors.push(`${rule.label} is required.`);
    }

    return;
  }

  const value = getString(input, field, errors);

  if (value === null) {
    return;
  }

  if (!value) {
    if (shouldRequire) {
      errors.push(`${rule.label} is required.`);
      values[field] = value;
    }

    return;
  }

  if (value.length > rule.maxLength) {
    errors.push(`${rule.label} must be ${rule.maxLength} characters or fewer.`);
  }

  if (!rule.pattern.test(value)) {
    errors.push(rule.patternMessage);
  }

  values[field] = value;
};

const validateFaculties = (
  input: Record<string, unknown>,
  values: ValidatedUserFields,
  errors: string[],
  requireAll: boolean
) => {
  if (!requiresFacultySelection(input)) {
    if (requireAll && hasOwn(input, "faculties")) {
      const faculties = input.faculties;

      if (Array.isArray(faculties) && faculties.length === 0) {
        return;
      }
    }

    return;
  }

  if (input.faculties === null) {
    if (requireAll) {
      errors.push("Select at least one faculty.");
    }

    return;
  }

  if (!hasOwn(input, "faculties")) {
    if (requireAll) {
      errors.push("Select at least one faculty.");
    }

    return;
  }

  const faculties = input.faculties;

  if (!Array.isArray(faculties)) {
    errors.push("Faculties must be an array.");
    return;
  }

  const normalizedFaculties = [
    ...new Set(
      faculties
        .filter((faculty): faculty is string => typeof faculty === "string")
        .map((faculty) => faculty.trim())
    ),
  ];

  if (
    normalizedFaculties.length !== faculties.length ||
    normalizedFaculties.some((faculty) => !FACULTIES.includes(faculty))
  ) {
    errors.push("Select only valid faculties.");
    return;
  }

  if (normalizedFaculties.length === 0) {
    errors.push("Select at least one faculty.");
    return;
  }

  values.faculties = normalizedFaculties;
};

const validateYear = (
  input: Record<string, unknown>,
  field: "latestMembershipYear" | "yearOfStudy",
  label: string,
  values: ValidatedUserFields,
  errors: string[],
  options: { max: number; min: number; nullable?: boolean; required?: boolean }
) => {
  if (!hasOwn(input, field)) {
    if (options.required) {
      errors.push(`${label} is required.`);
    }

    return;
  }

  const rawValue = input[field];

  if ((rawValue === "" || rawValue === null) && options.nullable) {
    values.latestMembershipYear = null;
    return;
  }

  const value =
    typeof rawValue === "number" || typeof rawValue === "string"
      ? String(rawValue).trim()
      : "";

  if (!value) {
    errors.push(`${label} is required.`);
    return;
  }

  const numericValue = Number(value);

  if (
    !DIGITS_ONLY.test(value) ||
    !Number.isInteger(numericValue) ||
    numericValue < options.min ||
    numericValue > options.max
  ) {
    errors.push(
      `${label} must be a number between ${options.min} and ${options.max}.`
    );
    return;
  }

  if (field === "latestMembershipYear") {
    values.latestMembershipYear = numericValue;
  } else {
    values.yearOfStudy = numericValue;
  }
};

export const validateUserInput = (
  input: Record<string, unknown>,
  options: UserValidationOptions = {}
) => {
  const errors: string[] = [];
  const values: ValidatedUserFields = {};
  const requireAll = options.requireAll === true;

  (Object.keys(STRING_RULES) as StringUserField[]).forEach((field) => {
    const forgotKey = field === "studentId" ? "forgotStudentId" : "forgotUpi";
    const optionalId =
      (field === "studentId" || field === "upi") &&
      (options.optionalIds === true ||
        (options.allowForgotIds === true && input[forgotKey] === true));

    validateStringField(
      input,
      field,
      values,
      errors,
      requireAll,
      options.partial === true,
      optionalId
    );
  });

  validateFaculties(input, values, errors, requireAll);

  // Dropdown answers: all required at sign-up, optional when editing.
  (Object.keys(CHOICE_FIELDS) as (keyof typeof CHOICE_FIELDS)[]).forEach(
    (field) => {
      const { label, options: allowed } = CHOICE_FIELDS[field];
      const value = input[field];

      if (value === undefined || value === null || value === "") {
        if (requireAll) errors.push(`${label} is required.`);
      } else if (typeof value !== "string" || !allowed.includes(value)) {
        errors.push(`Select a valid ${label}.`);
      } else {
        values[field] = value;
      }
    }
  );

  const signedUpBy =
    typeof input.signedUpBy === "string"
      ? normalizeWhitespace(input.signedUpBy)
      : "";
  if (signedUpBy.length > 100) {
    errors.push("Signed up by exec is too long.");
  } else if (signedUpBy) {
    values.signedUpBy = signedUpBy;
  } else if (requireAll) {
    errors.push("Signed up by exec is required.");
  }

  // The number on the physical KAC card. Only asked of people who signed up
  // in person; online sign-ups collect their card later.
  const cardNumber =
    typeof input.cardNumber === "string" ? input.cardNumber.trim() : "";
  const inPerson = input.signUpMethod === "In-person";
  if (cardNumber && (inPerson || !requireAll)) {
    if (!/^\d{1,20}$/.test(cardNumber)) {
      errors.push("KAC card number can only contain numbers (up to 20).");
    } else {
      values.cardNumber = cardNumber;
    }
  } else if (!cardNumber && requireAll && inPerson) {
    errors.push("KAC card number is required.");
  }

  if (options.allowYearOfStudy || options.requireYearOfStudy) {
    validateYear(input, "yearOfStudy", "Year of Study", values, errors, {
      max: 20,
      min: 1,
      // Non-students have no year of study.
      required: options.requireYearOfStudy && requiresFacultySelection(input),
    });
  }

  if (options.allowLatestMembershipYear) {
    validateYear(
      input,
      "latestMembershipYear",
      "Membership Year",
      values,
      errors,
      {
        max: 2100,
        min: 2000,
        nullable: true,
      }
    );
  }

  if (options.allowEmail && hasOwn(input, "email")) {
    const email = input.email;

    if (typeof email !== "string") {
      errors.push("Email Address must be text.");
    } else {
      const normalizedEmail = email.trim().toLowerCase();

      if (!SIMPLE_EMAIL.test(normalizedEmail) || normalizedEmail.length > 254) {
        errors.push("Email Address must be a valid email.");
      } else {
        values.email = normalizedEmail;
      }
    }
  }

  return { errors, values };
};
