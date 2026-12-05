// Dropdown choices for the join page. The server checks the same lists
// (server/src/util/userValidation.ts), so change both together.
export const UNIVERSITIES = [
  "The University of Auckland",
  "Auckland University of Technology",
  "Other",
  "None",
];

export const GENDERS = [
  "Male",
  "Female",
  "Non-binary",
  "Other",
  "Prefer not to say",
];

export const YEARS_OF_STUDY = [
  { value: "1", label: "First Year" },
  { value: "2", label: "Second Year" },
  { value: "3", label: "Third Year" },
  { value: "4", label: "Fourth Year" },
  { value: "5", label: "Fifth Year or above" },
  { value: "6", label: "Postgraduate" },
];

export const SIGN_UP_METHODS = [
  "Clubs Expo / O-Week",
  "Social Media / Online",
  "Friend / Word of Mouth",
  "KAC Event",
  "Other",
];

export const NO_EXEC = "None/Signed Up Online";

export const yearOfStudyLabel = (year?: number | string | null) =>
  YEARS_OF_STUDY.find((option) => option.value === String(year))?.label ?? "";
