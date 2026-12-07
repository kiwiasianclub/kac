import { useEffect, useMemo, useState } from "react";
import { fetchMembers } from "../../api/usersApi";
import { buildMemberCharts } from "../../util/memberStats";
import { getCurrentMembershipYear, type Member } from "./MemberColumns";
import PieChart from "./PieChart";

const getErrorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
};

type Scope = "all" | "current";

export default function StatisticsSection() {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [scope, setScope] = useState<Scope>("all");
  const membershipYear = getCurrentMembershipYear();

  useEffect(() => {
    let cancelled = false;
    fetchMembers()
      .then((next: Member[]) => {
        if (!cancelled) setMembers(next);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) setError(getErrorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const inScope = useMemo(
    () =>
      scope === "all"
        ? members
        : members.filter(
            (member) => member.latestMembershipYear === membershipYear
          ),
    [members, membershipYear, scope]
  );
  const charts = useMemo(() => buildMemberCharts(inScope), [inScope]);

  if (isLoading) {
    return <p className="!m-0 text-slate-500">Loading statistics...</p>;
  }
  if (error) {
    return (
      <p className="!m-0 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </p>
    );
  }

  const choices: { label: string; value: Scope }[] = [
    { label: "All members", value: "all" },
    { label: `${membershipYear} members`, value: "current" },
  ];

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          aria-label="Which members to include"
          className="inline-flex rounded-md border border-slate-200 bg-white p-1 shadow-sm"
          role="group"
        >
          {choices.map((choice) => (
            <button
              aria-pressed={scope === choice.value}
              className={`!w-auto rounded px-3 py-1.5 text-sm font-semibold transition ${
                scope === choice.value
                  ? "bg-blue-medium! text-white!"
                  : "bg-transparent! text-slate-600! hover:bg-slate-100!"
              }`}
              key={choice.value}
              onClick={() => setScope(choice.value)}
              type="button"
            >
              {choice.label}
            </button>
          ))}
        </div>
        <p className="!m-0 text-sm font-semibold text-slate-600">
          Showing {inScope.length} {inScope.length === 1 ? "member" : "members"}
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {charts.map((chart) => (
          <article
            className="min-w-0 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            key={chart.id}
          >
            <h3 className="!m-0 !text-lg font-bold text-slate-950">
              {chart.title}
            </h3>
            {chart.note ? (
              <p className="!mb-0 !mt-1 !text-xs !leading-4 text-slate-500">
                {chart.note}
              </p>
            ) : null}
            <div className="mt-4">
              <PieChart slices={chart.slices} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
