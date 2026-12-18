import express from "express";

import {
  create,
  getAll,
  update,
  remove,
} from "./comment.controller.js";

const router = express.Router({
  mergeParams: true,
});

router.post("/", create);

router.get("/", getAll);

router.patch("/:commentId", update);

router.delete("/:commentId", remove);

export default router;