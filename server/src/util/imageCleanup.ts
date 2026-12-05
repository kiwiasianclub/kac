import { Image } from "../model/image";
import { deleteImageFiles } from "./imageCopies";

// Deletes every image stored under a given tag from S3 and Mongo.
// Returns how many S3 deletions failed; those Mongo records are kept so a retry can clean them up later.
export const deleteImagesByTag = async (tag: string): Promise<number> => {
  const images = await Image.find({ tag }).lean();
  const deletedImageIds = [];
  let failedDeletes = 0;

  for (const image of images) {
    try {
      await deleteImageFiles(image);
      deletedImageIds.push(image._id);
    } catch (error) {
      failedDeletes += 1;
      console.error("Failed to delete image from S3:", error);
    }
  }

  if (deletedImageIds.length > 0) {
    await Image.deleteMany({ _id: { $in: deletedImageIds } });
  }

  return failedDeletes;
};

export const renameImagesByTag = async (
  fromTag: string,
  toTag: string
): Promise<void> => {
  if (fromTag === toTag) return;

  await Image.updateMany({ tag: fromTag }, { $set: { tag: toTag } });
};
