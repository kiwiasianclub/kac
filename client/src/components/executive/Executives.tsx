import "../../style/common.css";
import "../../style/about.css";

import { useMemo, useEffect, useState } from "react";
import { X } from "lucide-react";

import NewExecModal from "./NewExecModal";
import EditExecModal from "./EditExecModal";

import ExecCard from "./ExecCard";
import SortableList from "../SortableList";
import { useAuth } from "../../auth/useAuth";
import { reorderExecs } from "../../api/execsApi";
import { getData, peekData } from "../../api/earlyData";
import { ImageBlock } from "../image_block/ImageBlock";
import execPlaceholder from "../../images/exec-placeholder.png";

import { photoPositionStyle } from "../../util/photoPosition";

interface Executive {
  id: string;
  imageURL: string;
  displayName: string;
  execRole: string;
  roleGroup?: string;
  description: string;
  fullName: string;
  ethnicity: string;
  degree: string;
  mbti: string;
  fact: string;
  sponsor: string;
  greenFlag: string;
  redFlag: string;
  emojis: string;
  imageX?: number;
  imageY?: number;
  imageZoom?: number;
}

interface RoleGroup {
  id: string;
  label: string;
}

const ROLE_GROUPS: RoleGroup[] = [
  {
    id: "president",
    label: "PRESIDENT:",
  },
  {
    id: "admin",
    label: "ADMIN:",
  },
  {
    id: "events",
    label: "EVENTS:",
  },
  {
    id: "public-relations",
    label: "PUBLIC RELATIONS:",
  },
  {
    id: "marketing",
    label: "MARKETING:",
  },
  {
    id: "aesir-representative",
    label: "AESIR REPRESENTATIVE:",
  },
];

const normaliseRoleKey = (value?: string) =>
  (value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");

const groupIdOf = (exec: Executive) =>
  normaliseRoleKey(exec.roleGroup).replaceAll(" ", "-") || "other";

const Executives = () => {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [saving, setSaving] = useState(false);
  const [reorderError, setReorderError] = useState("");
  // Show what this browser saw last time straight away; the fresh list
  // replaces it as soon as it arrives.
  const [execs, setExecs] = useState<Executive[] | null>(
    () => peekData<Executive[]>("/executives") ?? null
  );
  const [loading, setLoading] = useState(() => execs === null);
  const [selectedExec, setSelectedExec] = useState<Executive | null>(null);
  const [editingExec, setEditingExec] = useState<Executive | null>(null);
  const [imageVersion, setImageVersion] = useState(0);

  const loadExecs = async () => {
    try {
      setExecs(await getData<Executive[]>("/executives"));
    } catch (error) {
      console.error("Error fetching executives data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExecs();
  }, []);

  const groupedExecs = useMemo(() => {
    if (!execs) return [] as Array<[RoleGroup, Executive[]]>;

    const groupedMap = new Map<string, Executive[]>();

    for (const exec of execs) {
      const groupId = groupIdOf(exec);

      if (!groupedMap.has(groupId)) groupedMap.set(groupId, []);
      groupedMap.get(groupId)!.push(exec);
    }

    const predefined = ROLE_GROUPS.map((group): [RoleGroup, Executive[]] => [
      group,
      [...(groupedMap.get(group.id) || [])],
    ]).filter(([, roleExecs]) => roleExecs.length > 0);

    const knownGroupIds = new Set(ROLE_GROUPS.map((group) => group.id));
    const customGroups = Array.from(groupedMap.entries())
      .filter(
        ([groupId, roleExecs]) =>
          !knownGroupIds.has(groupId) && roleExecs.length
      )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([groupId, roleExecs]): [RoleGroup, Executive[]] => [
        {
          id: groupId,
          label: `${groupId.replace(/[-_]/g, " ").toUpperCase()}:`,
        },
        [...roleExecs],
      ]);

    return [...predefined, ...customGroups];
  }, [execs]);

  // How many executives are in each group, so the form knows which are in use.
  const groupCounts = useMemo(
    () =>
      Object.fromEntries(
        groupedExecs.map(([group, members]) => [group.id, members.length])
      ),
    [groupedExecs]
  );

  // Groups beyond the standard ones, so the form can offer them again.
  const customGroupIds = useMemo(
    () =>
      groupedExecs
        .map(([group]) => group.id)
        .filter((id) => !ROLE_GROUPS.some((group) => group.id === id)),
    [groupedExecs]
  );

  // Executives are ordered within their group. The saved order covers everyone,
  // so the group's new order goes into the slots its members already held.
  const reorderGroup = async (groupId: string, next: Executive[]) => {
    if (!execs || saving) return;

    const merged = [...execs];
    let k = 0;
    execs.forEach((exec, index) => {
      if (groupIdOf(exec) === groupId) merged[index] = next[k++];
    });

    setExecs(merged);
    setSaving(true);
    setReorderError("");
    try {
      await reorderExecs(merged.map((exec) => exec.id));
    } catch (error) {
      console.error("Error saving executive order:", error);
      setReorderError(
        typeof error === "string"
          ? error
          : "Could not save the new order. It has been put back."
      );
      await loadExecs();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        className="loading"
        style={{ textAlign: "center", marginTop: "2rem" }}
      >
        Loading executives...
      </div>
    );
  }

  if (!execs) {
    return (
      <div className="error" style={{ textAlign: "center", marginTop: "2rem" }}>
        Failed to load executives.
      </div>
    );
  }

  return (
    <div className="executives-container">
      {isAdmin && reorderError && (
        <p className="exec-reorder-error" role="alert">
          {reorderError}
        </p>
      )}
      {groupedExecs.map(([group, roleExecs]) => (
        <section key={group.id} className="exec-role-section">
          <h2 className="exec-role-title font-monospace">{group.label}</h2>
          <div className="exec-role-grid">
            <SortableList
              items={roleExecs}
              getKey={(exec) => `${exec.id}-${imageVersion}`}
              onReorder={(next) => void reorderGroup(group.id, next)}
              disabled={!isAdmin || saving}
              renderItem={(exec, _index, { rowProps, controls }) => (
                <ExecCard
                  id={exec.id}
                  imageURL={exec.imageURL}
                  displayName={exec.displayName}
                  execRole={exec.execRole}
                  imageX={exec.imageX}
                  imageY={exec.imageY}
                  imageZoom={exec.imageZoom}
                  rowProps={isAdmin ? rowProps : undefined}
                  controls={isAdmin ? controls : undefined}
                  onDelete={loadExecs}
                  onOpen={() => setSelectedExec(exec)}
                  onEdit={() => setEditingExec(exec)}
                />
              )}
            />
          </div>
        </section>
      ))}

      {selectedExec && (
        <div className="modal-overlay exec-preview-overlay">
          <button
            type="button"
            className="exec-preview-dismiss"
            onClick={() => setSelectedExec(null)}
            aria-label="Close executive preview"
          />

          <div className="exec-preview-dialog relative w-[64vw] h-[80vh] max-h-150 max-w-254 bg-yellow-dark z-1 overflow-hidden flex rounded-4xl shadow-[10px_10px] shadow-yellow-medium">
            <div
              className="exec-preview-dialog__close absolute right-8 top-10 z-10 flex size-10 items-center justify-center rounded-full text-blue-medium transition hover:scale-120 hover:cursor-pointer"
              onClick={() => setSelectedExec(null)}
              aria-label="Close executive preview"
            >
              <X size={40} strokeWidth={2} />
            </div>

            <div className="exec-preview-dialog__layout flex flex-row gap-8 text-blue-medium items-center w-full p-12">
              <ImageBlock
                pageKey={selectedExec.imageURL}
                alt={selectedExec.displayName}
                fallbackSrc={execPlaceholder}
                className="exec-preview-dialog__image exec-photo"
                style={photoPositionStyle(selectedExec)}
                editable={false}
                onImageUpdated={() => setImageVersion((version) => version + 1)}
              />

              <div className="exec-preview-dialog__copy flex flex-col gap-8 2xl:gap-10 px-4 py-2 h-full justify-center">
                <div className="exec-preview-dialog__heading flex flex-col gap-1">
                  <h4 className="font-monospace font-semibold text-[20px] uppercase">
                    {selectedExec.execRole}
                  </h4>
                  <h3 className="text-4xl uppercase">
                    {selectedExec.displayName}
                  </h3>
                </div>
                <div className="exec-preview-dialog__details flex flex-col gap-2 2xl:gap-8 font-alan-sans">
                  <div>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🌏 Ethnicity:</strong> {selectedExec.ethnicity}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🎓 Degree:</strong> {selectedExec.degree}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🌟 MBTI:</strong> {selectedExec.mbti}
                    </p>
                  </div>
                  <div className="pb-6 md:pb-0">
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🧩 Fun Fact:</strong> {selectedExec.fact}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>💰 Favourite KAC Sponsor:</strong>{" "}
                      {selectedExec.sponsor}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>✅ Green Flag:</strong> {selectedExec.greenFlag}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🚩 Red Flag:</strong> {selectedExec.redFlag}
                    </p>
                    <p className="text-md! 2xl:text-xl!">
                      <strong>🤩 Fav Emojis:</strong> {selectedExec.emojis}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingExec && (
        <EditExecModal
          exec={editingExec}
          customGroups={customGroupIds}
          groupCounts={groupCounts}
          onClose={() => setEditingExec(null)}
          onEdited={() => {
            void loadExecs();
            setImageVersion((version) => version + 1);
          }}
        />
      )}

      <NewExecModal
        onCreated={loadExecs}
        customGroups={customGroupIds}
        groupCounts={groupCounts}
      />
    </div>
  );
};

export default Executives;
