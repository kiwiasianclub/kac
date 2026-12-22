import express from "express";
import {
  addFreeMembers,
  listFreeMembers,
  removeFreeMember,
} from "../controllers/freeMemberController";
import { adminGuard } from "../middlewares/adminGuard";

const router = express.Router();

router.get("/", adminGuard, listFreeMembers);
router.post("/", adminGuard, addFreeMembers);
router.delete("/:id", adminGuard, removeFreeMember);

export default router;
