import {
  Briefcase,
  Cog,
  Ellipsis,
  FlaskConical,
  GraduationCap,
  Mars,
  Minus,
  Music,
  NonBinary,
  Palette,
  Scale,
  Stethoscope,
  Tally1,
  Tally2,
  Tally3,
  Tally4,
  Tally5,
  Venus,
  type LucideIcon,
} from "lucide-react";
import { FACULTIES } from "../../constants/faculties";
import { GENDERS, UNIVERSITIES, YEARS_OF_STUDY } from "../../constants/signup";
import type { DropdownOption } from "./FormDropdown";

const GENDER_ICONS: Record<string, LucideIcon> = {
  Male: Mars,
  Female: Venus,
  "Non-binary": NonBinary,
  Other: Ellipsis,
  "Prefer not to say": Minus,
};

const FACULTY_ICONS: Record<string, LucideIcon> = {
  Arts: Palette,
  "Business School": Briefcase,
  "Creative Arts and Industries": Music,
  "Education and Social Work": GraduationCap,
  Engineering: Cog,
  Law: Scale,
  "Medical and Health Sciences": Stethoscope,
  Science: FlaskConical,
  Other: Ellipsis,
};

const YEAR_ICONS = [Tally1, Tally2, Tally3, Tally4, Tally5, GraduationCap];

export const toOptions = (
  values: string[],
  icons: Record<string, LucideIcon> = {}
): DropdownOption[] =>
  values.map((value) => ({ value, label: value, icon: icons[value] }));

export const GENDER_OPTIONS = toOptions(GENDERS, GENDER_ICONS);
export const UNIVERSITY_OPTIONS = toOptions(UNIVERSITIES);
export const FACULTY_OPTIONS = toOptions(FACULTIES, FACULTY_ICONS);
export const YEAR_OPTIONS: DropdownOption[] = YEARS_OF_STUDY.map(
  (year, index) => ({ ...year, icon: YEAR_ICONS[index] })
);
