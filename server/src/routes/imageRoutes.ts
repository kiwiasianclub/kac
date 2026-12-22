import express from "express";
import {
  getGalleryImagesByEvent,
  getGalleryImagesByTagAndYear,
  getImageById,
  getImageByTag,
  getSiteImages,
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
  pinGalleryImages,
} from "../controllers/imageController";
import { upload, uploadWithCopies } from "../middlewares/upload";
import { adminGuard } from "../middlewares/adminGuard";
import { addMissingCopiesOnceConnected } from "../util/imageCopies";

const router = express.Router();

addMissingCopiesOnceConnected();

router.get("/profile/me", getCurrentProfileImage);
router.post("/profile/me", upload.single("image"), uploadCurrentProfileImage);
router.get("/site", getSiteImages);
router.get("/tag/:tag", getImageByTag);
router.patch("/tag/:tag/position", adminGuard, updateImagePositionByTag);
router.patch("/profile/me/position", updateCurrentProfileImagePosition);
router.get("/gallery", getGalleryImagesByTagAndYear);
router.get("/gallery/event/:eventId", getGalleryImagesByEvent);
router.post(
  "/gallery/zip",
  express.urlencoded({ extended: false, limit: "1mb" }),
  downloadGalleryZip
);
router.post("/gallery/delete", adminGuard, deleteGalleryImages);
router.post("/gallery/pin", adminGuard, pinGalleryImages);
router.get("/", listImages);
router.get("/:id/download", downloadGalleryImage);
router.get("/:id", getImageById);
router.post("/", adminGuard, ...uploadWithCopies, uploadImage);

router.delete("/:id", adminGuard, deleteGalleryImage);

export default router;
