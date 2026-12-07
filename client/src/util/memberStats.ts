import type { Member } from "../components/admin/MemberColumns";
import {
  GENDERS,
  NO_EXEC,
  SIGN_UP_METHODS,
  UNIVERSITIES,
  YEARS_OF_STUDY,
} from "../constants/signup";
import { FACULTIES } from "../constants/faculties";

export interface Slice {
  label: string;
  count: number;
}

export interface MemberChart {
  id: string;
  title: string;
  /** Shown under the title when the numbers need a word of explanation. */
  note?: string;
  slices: Slice[];
}

const NOT_GIVEN = "Not given";
/** Most slices a pie shows; the rest are folded into "Other". */
const MAX_SLICES = 6;

/**
 * Counts how often each answer comes up. Answers in `order` come first, in that
 * order, then anything else (old sign-ups, typos) from most to least common.
 */
function tally(
  answers: (string | undefined | null)[],
  order: string[] = []
): Slice[] {
  const counts = new Map<string, number>();
  for (const answer of answers) {
    const label = answer?.trim() || NOT_GIVEN;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const known = order.filter((label) => counts.has(label));
  const rest = [...counts.keys()]
    .filter((label) => !known.includes(label) && label !== NOT_GIVEN)
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  const labels = [
    ...known,
    ...rest,
    ...(counts.has(NOT_GIVEN) ? [NOT_GIVEN] : []),
  ];

  return labels.map((label) => ({ label, count: counts.get(label) ?? 0 }));
}

/** Keeps the biggest slices and folds the tail into one "Other" slice. */
export function foldTail(slices: Slice[], max = MAX_SLICES): Slice[] {
  if (slices.length <= max) return slices;
  const byCount = [...slices].sort((a, b) => b.count - a.count);
  const keep = new Set(byCount.slice(0, max - 1));
  const kept = slices.filter((slice) => keep.has(slice));
  const otherCount = byCount
    .slice(max - 1)
    .reduce((sum, slice) => sum + slice.count, 0);
  const existingOther = kept.find((slice) => slice.label === "Other");
  if (existingOther) {
    return kept.map((slice) =>
      slice === existingOther
        ? { ...slice, count: slice.count + otherCount }
        : slice
    );
  }
  return [...kept, { label: "Other", count: otherCount }];
}

export function buildMemberCharts(members: Member[]): MemberChart[] {
  const yearLabels = YEARS_OF_STUDY.map((option) => option.label);

  return [
    {
      id: "year",
      title: "Year of study",
      slices: tally(
        members.map((member) =>
          member.yearOfStudy
            ? (YEARS_OF_STUDY.find(
                (option) => option.value === String(member.yearOfStudy)
              )?.label ?? String(member.yearOfStudy))
            : null
        ),
        yearLabels
      ),
    },
    {
      id: "gender",
      title: "Gender",
      slices: foldTail(
        tally(
          members.map((member) => member.gender),
          GENDERS
        )
      ),
    },
    {
      id: "university",
      title: "University",
      slices: foldTail(
        tally(
          members.map((member) => member.university),
          UNIVERSITIES
        )
      ),
    },
    {
      id: "faculty",
      title: "Faculty",
      note: "Members can pick more than one faculty, so these add up to more than the member count. Members with no faculty are left out.",
      slices: foldTail(
        tally(
          members.flatMap((member) => member.faculties ?? []),
          FACULTIES
        ),
        8
      ),
    },
    {
      id: "method",
      title: "How they found KAC",
      slices: foldTail(
        tally(
          members.map((member) => member.signUpMethod),
          SIGN_UP_METHODS
        )
      ),
    },
    {
      id: "signed-up-by",
      title: "Signed up by",
      note: "The exec who signed each member up. The smallest are grouped under Other.",
      slices: foldTail(
        tally(
          members.map((member) => member.signedUpBy),
          [NO_EXEC]
        ),
        8
      ),
    },
  ];
}
