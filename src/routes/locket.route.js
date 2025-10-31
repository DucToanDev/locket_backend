const Router = require("express");
const router = Router();
const handleUpload = require("../middlewares/multipart-upload-support.middleware.js");
const MAX_IMAGE_COUNT = 1;
const MAX_VIDEO_COUNT = 1;

const locketController = require("../controllers/locket.controller.js");

// Health check endpoint
router.get("/health", (req, res) => {
    res.status(200).json({ 
        status: "ok", 
        message: "Backend is running",
        timestamp: new Date().toISOString()
    });
});

router.post("/login", locketController.login);

router.post(
    "/upload-media",
    handleUpload(MAX_IMAGE_COUNT, MAX_VIDEO_COUNT),
    locketController.uploadMedia
);

router.post("/get-allFriends", locketController.getAllFriends);

router.post("/get-moments", locketController.getMoments);

router.post("/react-to-moment", locketController.reactToMoment);

router.post("/get-latest-moments", locketController.getLatestMoments);

module.exports = router;
