import express from "express";
import {
  getGalleryImagesByTagAndYear,
  getImageById,
  getImageByTag,
  listImages,
  getCurrentProfileImage,
  uploadCurrentProfileImage,
  uploadImage,
  updateImagePositionByTag,
  updateCurrentProfileImagePosition,
  deleteGalleryImage,
  downloadGalleryImage,
  downloadGalleryZip,
  deleteGalleryImages,
} from "../controllers/imageController";
import { upload } from "../middlewares/upload";
import { adminGuard } from "../middlewares/adminGuard";
import { addMissingCopiesOnceConnected } from "../util/imageCopies";

const router = express.Router();

addMissingCopiesOnceConnected();

router.get("/profile/me", getCurrentProfileImage);
router.post("/profile/me", upload.single("image"), uploadCurrentProfileImage);
router.get("/tag/:tag", getImageByTag);
router.patch("/tag/:tag/position", adminGuard, updateImagePositionByTag);
router.patch("/profile/me/position", updateCurrentProfileImagePosition);
router.get("/gallery", getGalleryImagesByTagAndYear);
router.post(
  "/gallery/zip",
  express.urlencoded({ extended: false, limit: "1mb" }),
  downloadGalleryZip
);
router.post("/gallery/delete", adminGuard, deleteGalleryImages);
router.get("/", listImages);
router.get("/:id/download", downloadGalleryImage);
router.get("/:id", getImageById);
router.post("/", adminGuard, upload.single("image"), uploadImage);

router.delete("/:id", adminGuard, deleteGalleryImage);

export default router;
