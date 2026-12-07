import { useState } from "react";
import { Plus } from "lucide-react";

import { useAuth } from "../auth/useAuth";
import { createSponsor, deleteSponsor } from "../api/sponsorsApi";
import { postImage, saveImagePosition } from "../api/imageApi";
import { defaultPositionValues } from "../util/photoPosition";
import { sponsorPageKey, type Sponsor } from "../util/sponsors";
import { readSponsorForm } from "../util/sponsorForm";
import SponsorFormModal, {
  emptySponsorFormValues,
  type SponsorFormValues,
} from "./SponsorFormModal";

interface ModalProps {
  sponsors: Sponsor[];
  onCreated?: () => void;
}

export default function NewSponsorModal({
  sponsors,
  onCreated,
}: Readonly<ModalProps>) {
  const { role } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<SponsorFormValues>(emptySponsorFormValues);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [position, setPosition] = useState(defaultPositionValues);
  const [error, setError] = useState("");

  const closeModal = (): void => {
    if (isSubmitting) return;

    setIsOpen(false);
    setForm(emptySponsorFormValues);
    setImageFile(null);
    setError("");
  };

  const updateForm = (field: keyof SponsorFormValues, value: string): void => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const { sponsor, error: missing } = readSponsorForm(form);
    setError(missing ?? "");
    if (!sponsor) return;

    setIsSubmitting(true);

    try {
      const created = await createSponsor(sponsor);
      console.log("Sponsor created successfully!", created);

      if (imageFile) {
        try {
          await postImage(imageFile, sponsorPageKey(created.name));
          await saveImagePosition(sponsorPageKey(created.name), position);
        } catch (uploadError) {
          const createdId = created._id ?? created.id;

          if (createdId) {
            try {
              await deleteSponsor(createdId);
            } catch (cleanupError) {
              console.error("Failed to clean up sponsor:", cleanupError);
            }
          }

          throw uploadError;
        }
      }

      onCreated?.();
      setForm(emptySponsorFormValues);
      setImageFile(null);
      setIsOpen(false);
    } catch (error) {
      console.error("Error occurred while submitting the sponsor form:", error);
      setError(`Could not save: ${String(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (role !== "admin") return null;

  return (
    <div className="my-10 sm:my-0 flex justify-center">
      <button
        className="flex flex-col items-center justify-center cursor-pointer aspect-square max-w-[40vw] lg:max-w-[14vw] 2xl:max-w-[10vw] rounded-[10px] font-bold text-lg text-blue-medium border-4! border-dashed border-yellow-dark! opacity-70 hover:opacity-100 transition-opacity duration-200"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        <Plus className="size-[2.2rem] my-1" />
        <span>New Sponsor</span>
      </button>

      <SponsorFormModal
        isOpen={isOpen}
        title="New Sponsor"
        submitLabel="Create"
        values={form}
        onChange={updateForm}
        onClose={closeModal}
        onSubmit={handleSubmit}
        onImageChange={(file) => {
          setImageFile(file);
          setPosition(defaultPositionValues);
        }}
        imageFile={imageFile}
        position={position}
        onPositionChange={(field, value) =>
          setPosition((current) => ({ ...current, [field]: value }))
        }
        isSubmitting={isSubmitting}
        sponsors={sponsors}
        error={error}
      />
    </div>
  );
}
