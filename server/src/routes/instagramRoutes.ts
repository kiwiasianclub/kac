import express from "express";
import { Content } from "../model/content";
import {
  FEED_ID_CONTENT_ID,
  loadInstagramPosts,
  parseFeedId,
} from "../util/instagram";

const router = express.Router();

router.get("/", async (_req, res) => {
  try {
    const setting = await Content.findById(FEED_ID_CONTENT_ID).lean();
    const feedId = parseFeedId(setting?.content);

    res.json({
      feedId,
      posts: feedId ? await loadInstagramPosts(feedId) : [],
    });
  } catch (error) {
    console.error("Error fetching Instagram posts:", error);
    res.status(500).json({ message: "Failed to fetch Instagram posts" });
  }
});

export default router;
