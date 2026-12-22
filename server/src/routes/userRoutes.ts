import express from "express";
import {
  addMissingIds,
  checkSignup,
  createUser,
  deleteUser,
  getCurrentDigitalCardLink,
  getCurrentUser,
  getUsers,
  renewCurrentUser,
  updateCurrentUser,
  updateUser,
} from "../controllers/userController";
import { adminGuard } from "../middlewares/adminGuard";

const router = express.Router();

router.get("/me", getCurrentUser);
router.get("/me/digital-card", getCurrentDigitalCardLink);
router.put("/me", updateCurrentUser);
router.patch("/me/ids", addMissingIds);
router.post("/me/renew", renewCurrentUser);
router.get("/", adminGuard, getUsers);
router.put("/:id", adminGuard, updateUser);
router.delete("/:id", adminGuard, deleteUser);
router.post("/signup/check", checkSignup);
router.post("/signup", createUser);

export default router;
