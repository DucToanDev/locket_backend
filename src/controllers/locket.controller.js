const locketService = require("../services/locket/locket-service.js");

class LocketController {
    async login(req, res, next) {
        try {
            const { email, password } = req.body;
            
            if (!email || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Email và mật khẩu là bắt buộc"
                });
            }
            
            const user = await locketService.login(email, password);
            
            return res.status(200).json({
                success: true,
                message: "Đăng nhập thành công",
                user: user
            });
        } catch (error) {
            // Map Firebase error messages to Vietnamese
            let errorMessage = error.message || "Đăng nhập thất bại";
            let statusCode = error.statusCode || 400;
            
            // Firebase error codes mapping
            if (error.message.includes("EMAIL_NOT_FOUND")) {
                errorMessage = "Email không tồn tại trong hệ thống";
                statusCode = 404;
            } else if (error.message.includes("INVALID_PASSWORD")) {
                errorMessage = "Mật khẩu không đúng";
                statusCode = 401;
            } else if (error.message.includes("INVALID_LOGIN_CREDENTIALS")) {
                errorMessage = "Email hoặc mật khẩu không đúng";
                statusCode = 401;
            } else if (error.message.includes("INVALID_EMAIL")) {
                errorMessage = "Email không hợp lệ";
                statusCode = 400;
            } else if (error.message.includes("USER_DISABLED")) {
                errorMessage = "Tài khoản đã bị khóa";
                statusCode = 403;
            } else if (error.message.includes("TOO_MANY_ATTEMPTS_TRY_LATER")) {
                errorMessage = "Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau";
                statusCode = 429;
            }
            
            return res.status(statusCode).json({
                success: false,
                message: errorMessage,
                error: error.message
            });
        }
    }

    async uploadMedia(req, res, next) {
        try {
            const { userId, idToken, caption } = req.body;
            const { images, videos } = req.files;

            if (!images && !videos) {
                return res.status(400).json({
                    message: "No media found",
                });
            }

            if (images && videos) {
                return res.status(400).json({
                    message: "Only one type of media is allowed",
                });
            }

            // Parse overlay and options from request body
            let overlay = null;
            let options = null;
            
            try {
                if (req.body.overlay) {
                    if (typeof req.body.overlay === 'string') {
                        overlay = JSON.parse(req.body.overlay);
                    } else if (typeof req.body.overlay === 'object') {
                        overlay = req.body.overlay;
                    }
                }
                
                if (req.body.options) {
                    if (typeof req.body.options === 'string') {
                        options = JSON.parse(req.body.options);
                    } else if (typeof req.body.options === 'object') {
                        options = req.body.options;
                    }
                }
                
                // Debug log
                console.log('[Upload Controller] Received overlay:', JSON.stringify(overlay));
                console.log('[Upload Controller] Received options:', JSON.stringify(options));
            } catch (parseError) {
                console.error('Failed to parse overlay/options:', parseError);
                console.error('Raw overlay:', req.body.overlay);
                console.error('Raw options:', req.body.options);
            }

            if (images) {
                await locketService.postImage(
                    userId,
                    idToken,
                    images[0],
                    caption,
                    overlay,
                    options
                );
            } else {
                if (videos[0].size > 10 * 1024 * 1024) {
                    return res.status(400).json({
                        message: "Video size exceeds 10MB",
                    });
                }

                await locketService.postVideo(
                    userId,
                    idToken,
                    videos[0],
                    caption,
                    overlay,
                    options
                );
            }

            return res.status(200).json({
                message: "Upload image successfully",
            });
        } catch (error) {
            next(error);
        }
    }

    async getAllFriends(req, res, next) {
        try {
            const { idToken, localId } = req.body;
            
            if (!idToken || !localId) {
                return res.status(400).json({
                    success: false,
                    message: "idToken và localId là bắt buộc"
                });
            }
            
            const friends = await locketService.getAllFriends(idToken, localId);
            
            return res.status(200).json({
                success: true,
                friends: friends,
                totalCount: friends.length,
                loadedCount: friends.length
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: "Không thể lấy danh sách bạn bè",
                error: error.message
            });
        }
    }

    async getMoments(req, res, next) {
        try {
            const { idToken, localId, pageSize, pageToken, userUid } = req.body;
            
            if (!idToken || !localId) {
                return res.status(400).json({
                    success: false,
                    message: "idToken và localId là bắt buộc"
                });
            }
            
            const result = await locketService.getMoments(
                idToken,
                localId, // userId
                pageToken || null,
                userUid || null,
                pageSize || 20
            );
            
            return res.status(200).json({
                success: true,
                moments: result.moments,
                nextPageToken: result.nextPageToken,
                source: result.source,
                totalCount: result.moments.length
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: "Không thể lấy danh sách khoảnh khắc",
                error: error.message
            });
        }
    }

    async reactToMoment(req, res, next) {
        try {
            const { idToken, momentUid, ownerUid, reaction, intensity } = req.body;
            
            if (!idToken || !momentUid || !ownerUid) {
                return res.status(400).json({
                    success: false,
                    message: "idToken, momentUid và ownerUid là bắt buộc"
                });
            }
            
            const result = await locketService.reactToMoment(
                idToken,
                momentUid,
                ownerUid,
                reaction || "😍",
                intensity || 0
            );
            
            return res.status(200).json({
                success: true,
                message: "Đã thêm cảm xúc thành công",
                data: result
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: "Không thể thêm cảm xúc",
                error: error.message
            });
        }
    }

    async getLatestMoments(req, res, next) {
        try {
            const { idToken, syncToken, lastFetch, excludedUsers, fetchStreak, shouldCountMissedMoments } = req.body;
            
            if (!idToken) {
                return res.status(400).json({
                    success: false,
                    message: "idToken là bắt buộc"
                });
            }
            
            const result = await locketService.getLatestMoments(
                idToken,
                syncToken || null,
                lastFetch || null,
                excludedUsers || [],
                fetchStreak || false,
                shouldCountMissedMoments !== false
            );
            
            return res.status(200).json({
                success: true,
                message: "Đã lấy latest moments thành công",
                data: result.data
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: "Không thể lấy latest moments",
                error: error.message
            });
        }
    }
}

module.exports = new LocketController();
