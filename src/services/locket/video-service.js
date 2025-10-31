const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegPath = require("ffmpeg-static");
const ffprobePath = require("ffprobe-static").path;
const { logInfo, logError } = require("../logger.service.js");
const { createFolderIfNotExist } = require("../../helpers/utils.js");

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const unlinkFile = (filePath) => {
    fs.unlink(filePath, (err) => {
        if (err) {
            logError("unlinkFile", err);
        }
    });
};

const thumbnailData = async (
    videoPath,
    imageFormat = "jpeg",
    maxWidth = 640,
    quality = 75
) => {
    return new Promise((resolve, reject) => {
        try {
            createFolderIfNotExist(path.join(__dirname, "thumbnails"));
            const tempFilePath = path.join(
                __dirname,
                "thumbnails",
                `thumbnail_${Date.now()}.${imageFormat}`
            );

            // First, try to get video duration, then use percentage or fixed timestamp
            ffmpeg.ffprobe(videoPath, (err, metadata) => {
                if (err) {
                    logError("thumbnailData", `Failed to get video metadata: ${err.message}`);
                    // Fallback: use fixed timestamp (0.5 second)
                    createThumbnailWithFixedTime(videoPath, tempFilePath, maxWidth, quality, resolve, reject, 0.5);
                    return;
                }

                const duration = metadata.format?.duration;
                if (duration && duration > 0) {
                    if (duration < 1) {
                        // Video quá ngắn, dùng frame đầu tiên (0.5s hoặc nhỏ hơn)
                        createThumbnailWithFixedTime(videoPath, tempFilePath, maxWidth, quality, resolve, reject, Math.min(0.5, duration / 2));
                    } else {
                        // Use percentage if duration is available
                        createThumbnailWithPercentage(videoPath, tempFilePath, maxWidth, quality, resolve, reject);
                    }
                } else {
                    // Fallback: use fixed timestamp (1 second or 0.5 if video might be short)
                    logInfo("thumbnailData", "Video duration not available, using fixed timestamp");
                    createThumbnailWithFixedTime(videoPath, tempFilePath, maxWidth, quality, resolve, reject, 0.5);
                }
            });

            function createThumbnailWithPercentage(videoPath, tempFilePath, maxWidth, quality, resolve, reject) {
                ffmpeg(videoPath)
                    .on("end", () => {
                        fs.readFile(tempFilePath, (err, data) => {
                            if (err) {
                                logError("thumbnailData", err);
                                reject(err);
                                return;
                            }

                            unlinkFile(tempFilePath);
                            logInfo("thumbnailData", "Thumbnail created successfully");
                            resolve(data);
                        });
                    })
                    .on("error", (err) => {
                        logError("thumbnailData", `Error creating thumbnail with percentage: ${err.message}`);
                        // Fallback to fixed time on error
                        createThumbnailWithFixedTime(videoPath, tempFilePath, maxWidth, quality, resolve, reject);
                    })
                    .screenshots({
                        timestamps: ["50%"],
                        filename: path.basename(tempFilePath),
                        folder: path.join(__dirname, "thumbnails"),
                        size: `${maxWidth}x?`,
                        quality: quality,
                    });
            }

            function createThumbnailWithFixedTime(videoPath, tempFilePath, maxWidth, quality, resolve, reject, timestamp = 0.5) {
                // Use first frame if timestamp is 0 or very small
                const timeToUse = timestamp <= 0 ? 0.5 : timestamp;
                
                ffmpeg(videoPath)
                    .on("end", () => {
                        fs.readFile(tempFilePath, (err, data) => {
                            if (err) {
                                logError("thumbnailData", err);
                                reject(err);
                                return;
                            }

                            unlinkFile(tempFilePath);
                            logInfo("thumbnailData", `Thumbnail created successfully with fixed timestamp: ${timeToUse}s`);
                            resolve(data);
                        });
                    })
                    .on("error", (err) => {
                        logError("thumbnailData", err);
                        reject(err);
                    })
                    .screenshots({
                        timestamps: [timeToUse],
                        filename: path.basename(tempFilePath),
                        folder: path.join(__dirname, "thumbnails"),
                        size: `${maxWidth}x?`,
                        quality: quality,
                    });
            }
        } catch (e) {
            logError("thumbnailData", e);
            reject(e);
        }
    });
};

module.exports = {
    thumbnailData,
};
