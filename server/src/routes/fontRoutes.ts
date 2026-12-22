import express from "express";
import {
  deleteFont,
  getFontFile,
  listFonts,
  uploadFont,
} from "../controllers/fontController";
import { adminGuard } from "../middlewares/adminGuard";

const router = express.Router();

// Everyone needs these, to show the site in the fonts an admin chose.
router.get("/", listFonts);
router.get("/:id/file", getFontFile);

router.post("/", adminGuard, uploadFont);
router.delete("/:id", adminGuard, deleteFont);

export default router;
