import { useEffect, useState } from "react";

import { useAuth } from "../auth/useAuth";
import { updateSponsor } from "../api/sponsorsApi";
import { getImageByTag, postImage, saveImagePosition } from "../api/imageApi";
import {
  defaultPositionValues,
  toPositionValues,
  type PositionValues,
} from "../util/photoPosition";
import { sponsorPageKey, type Sponsor } from "../util/sponsors";
import { sponsorKind, sponsorPlace } from "../util/sponsorGroups";
import { readSponsorForm } from "../util/sponsorForm";
import SponsorFormModal, {
  emptySponsorFormValues,
  type SponsorFormValues,
} from "./SponsorFormModal";

interface EditableSponsor extends Sponsor {
  _id: string;
}

interface ModalProps {
  sponsor: EditableSponsor | null;
  sponsors: Sponsor[];
  onClose: () => void;
  onEdited?: () => void;
}

export default function EditSponsorModal({
  sponsor,
  sponsors,
  onClose,
  onEdited,
}: Readonly<ModalProps>) {
  const { role } = useAuth();
  const [form, setForm] = useState<SponsorFormValues>(emptySponsorFormValues);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [position, setPosition] = useState(defaultPositionValues);
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    if (sponsor) {
      getImageByTag(sponsorPageKey(sponsor.name))
        .then((data) => {
          if (!active || !data?.signedUrl) return;
          setImageSrc(data.signedUrl);
          setPosition(toPositionValues(data));
        })
        .catch(() => {
          // No logo saved yet.
        });
    }

    return () => {
      active = false;
    };
  }, [sponsor]);

  const changeImage = (file: File | null) => {
    setImageFile(file);
    setPosition(defaultPositionValues);
    setMoved(false);
  };

  const changePosition = (field: keyof PositionValues, value: string) => {
    setPosition((current) => ({ ...current, [field]: value }));
    setMoved(true);
  };

  useEffect(() => {
    if (!sponsor) return;

    setImageFile(null);
    setError("");
    const place = sponsorPlace(sponsor);
    setForm({
      name: sponsor.name ?? "",
      description: sponsor.description ?? "",
      kind: sponsorKind(sponsor),
      category: place.location,
      area: place.area,
    });
  }, [sponsor]);

  const updateForm = (field: keyof SponsorFormValues, value: string): void => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  const handleSubmit = async () => {
    if (!sponsor || isSubmitting) return;

    const { sponsor: details, error: missing } = readSponsorForm(form);
    setError(missing ?? "");
    if (!details) return;

    setIsSubmitting(true);

    try {
      if (imageFile) {
        await postImage(imageFile, sponsorPageKey(form.name));
      }

      if (moved) {
        const name = imageFile ? form.name : sponsor.name;
        await saveImagePosition(sponsorPageKey(name), position);
      }

      const edited = await updateSponsor(sponsor._id, details);
      console.log("Sponsor updated successfully!", edited);

      onEdited?.();
      onClose();
    } catch (error) {
      console.error("Error occurred while submitting the sponsor form:", error);
      setError(`Could not save: ${String(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!sponsor || role !== "admin") return null;

  return (
    <SponsorFormModal
      isOpen
      title="Edit Sponsor"
      submitLabel="Confirm"
      values={form}
      onChange={updateForm}
      onClose={handleClose}
      onSubmit={handleSubmit}
      onImageChange={changeImage}
      imageFile={imageFile}
      imageSrc={imageSrc}
      position={position}
      onPositionChange={changePosition}
      isSubmitting={isSubmitting}
      sponsors={sponsors}
      error={error}
    />
  );
}
