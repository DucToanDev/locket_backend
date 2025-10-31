const constants = require("./constants");
const fs = require("fs");
const { logInfo, logError } = require("../logger.service.js");
const crypto = require("crypto");

const videoService = require("./video-service.js");
const { decryptLoginData } = require("./security-service.js");


const login = async (email, password) => {
    logInfo("login Locket", "Start");
    

    let finalEmail = email;
    let finalPassword = password;
    
    try {
        // Check if email/password look encrypted (long strings with special chars)
        // Simple heuristic: encrypted strings are usually longer and contain base64-like chars
        const looksEncrypted = email.length > 50 || password.length > 50;
        
        if (looksEncrypted && process.env.HASH_SECRET_KEY) {
            logInfo("login Locket", "Đang cố gắng giải mã thông tin đăng nhập");
            const decrypted = decryptLoginData(email, password);
            finalEmail = decrypted.decryptedEmail;
            finalPassword = decrypted.decryptedPassword;
            logInfo("login Locket", "Đã giải mã thành công thông tin đăng nhập");
        } else {
            logInfo("login Locket", "Thông tin đăng nhập không được mã hóa");
        }
    } catch (error) {
        // If decryption fails, assume plain text
        logInfo("login Locket", "Giải mã thất bại, sử dụng thông tin đăng nhập không mã hóa: " + error.message);
        finalEmail = email;
        finalPassword = password;
    }

    const requestData = JSON.stringify({
        email: finalEmail,
        password: finalPassword,
        returnSecureToken: true,
        clientType: "CLIENT_TYPE_IOS",
    });

    try {
        const response = await fetch(constants.LOGIN_URL, {
            method: "POST",
            headers: constants.LOGIN_HEADERS,
            body: requestData,
        });

        if (!response.ok) {
            // Parse error response from Firebase
            let errorMessage = `Đăng nhập thất bại. Lỗi: ${response.statusText}`;
            try {
                const errorData = await response.json();
                if (errorData.error && errorData.error.message) {
                    errorMessage = errorData.error.message;
                } else if (errorData.message) {
                    errorMessage = errorData.message;
                }
            } catch (parseError) {
                // If JSON parse fails, use status text
                logInfo("login Locket", `Không thể phân tích lỗi đăng nhập: ${parseError.message}`);
            }
            
            const error = new Error(errorMessage);
            error.statusCode = response.status;
            throw error;
        }

        const data = await response.json();

        logInfo("login Locket", "Đăng nhập thành công");
        return data;
    } catch (error) {
        logError("login Locket", "Đăng nhập thất bại. Lỗi: " + error.message);
        throw error;
    }
};

//#region Image handlers

/**
 * Uploads an image to Firebase Storage.
 *
 * @param {string} userId
 * @param {string} idToken
 * @param {File|Buffer} image - The image to be uploaded. Can be a `File` object or a `Buffer`.
 * @returns
 */
const uploadImageToFirebaseStorage = async (userId, idToken, image) => {
    try {
        logInfo("uploadImageToFirebaseStorage", "Start");
        const imageName = `${Date.now()}_vtd182.webp`;

        // Bước 1: Khởi tạo quá trình upload
        const url = `https://firebasestorage.googleapis.com/v0/b/locket-img/o/users%2F${userId}%2Fmoments%2Fthumbnails%2F${imageName}?uploadType=resumable&name=users%2F${userId}%2Fmoments%2Fthumbnails%2F${imageName}`;
        const initHeaders = {
            "content-type": "application/json; charset=UTF-8",
            authorization: `Bearer ${idToken}`,
            "x-goog-upload-protocol": "resumable",
            accept: "*/*",
            "x-goog-upload-command": "start",
            "x-goog-upload-content-length": `${image.size || image.length}`,
            "accept-language": "vi-VN,vi;q=0.9",
            "x-firebase-storage-version": "ios/10.13.0",
            "user-agent":
                "com.locket.Locket/1.43.1 iPhone/17.3 hw/iPhone15_3 (GTMSUF/1)",
            "x-goog-upload-content-type": "image/webp",
            "x-firebase-gmpid": "1:641029076083:ios:cc8eb46290d69b234fa609",
        };

        const data = JSON.stringify({
            name: `users/${userId}/moments/thumbnails/${imageName}`,
            contentType: "image/*",
            bucket: "",
            metadata: { creator: userId, visibility: "private" },
        });

        const response = await fetch(url, {
            method: "POST",
            headers: initHeaders,
            body: data,
        });

        if (!response.ok) {
            let errorDetails = response.statusText;
            try {
                const errorBody = await response.text();
                if (errorBody) {
                    try {
                        const errorJson = JSON.parse(errorBody);
                        errorDetails = errorJson.error?.message || errorJson.message || errorBody;
                    } catch {
                        errorDetails = errorBody;
                    }
                }
            } catch (parseError) {
                logError("uploadImageToFirebaseStorage", `Failed to parse error response: ${parseError.message}`);
            }
            logError("uploadImageToFirebaseStorage", `Failed to start upload: ${response.status} ${response.statusText}. Details: ${errorDetails}. userId: ${userId}, token length: ${idToken?.length || 0}`);
            throw new Error(`Failed to start upload: ${response.statusText}`);
        }

        const uploadUrl = response.headers.get("X-Goog-Upload-URL");

        // Bước 2: Tải dữ liệu hình ảnh lên thông qua URL resumable trả về từ bước 1
        let imageBuffer;
        if (image instanceof Buffer) {
            imageBuffer = image;
        } else {
            imageBuffer = fs.readFileSync(image.path);
        }

        let uploadResponse = await fetch(uploadUrl, {
            method: "PUT",
            headers: constants.UPLOADER_HEADERS,
            body: imageBuffer,
        });

        if (!uploadResponse.ok) {
            throw new Error(
                `Failed to upload image: ${uploadResponse.statusText}`
            );
        }

        // Lấy URL tải về hình ảnh từ Firebase Storage
        const getUrl = `https://firebasestorage.googleapis.com/v0/b/locket-img/o/users%2F${userId}%2Fmoments%2Fthumbnails%2F${imageName}`;
        const getHeaders = {
            "content-type": "application/json; charset=UTF-8",
            authorization: `Bearer ${idToken}`,
        };

        const getResponse = await fetch(getUrl, {
            method: "GET",
            headers: getHeaders,
        });

        if (!getResponse.ok) {
            throw new Error(
                `Failed to get download token: ${getResponse.statusText}`
            );
        }

        const downloadToken = (await getResponse.json()).downloadTokens;
        logInfo("uploadImageToFirebaseStorage", "End");

        return `${getUrl}?alt=media&token=${downloadToken}`;
    } catch (error) {
        logError("uploadImageToFirebaseStorage", error.message);
        throw error;
    } finally {
        // Xoá file ảnh tạm
        if (image.path) {
            fs.unlinkSync(image.path);
        }
    }
};

const postImage = async (userId, idToken, image, caption, overlay = null, options = null) => {
    try {
        logInfo("postImage", "Start");
        const imageUrl = await uploadImageToFirebaseStorage(
            userId,
            idToken,
            image
        );

        // Tạo bài viết mới
        const postHeaders = {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
        };

        // Build overlay data similar to postVideoToLocket
        const postDataObj = {
            data: {
                thumbnail_url: imageUrl,
                caption: caption || "",
                sent_to_all: true,
            },
        };

        // Always build overlays array - if no overlay provided, use default
        const overlayType = options?.type || "default";
        const textColor = overlay?.text_color || "#FFFFFFE6";
        
        // Build colors array for background
        const colors = [];
        if (overlay?.color_top) colors.push(overlay.color_top);
        if (overlay?.color_bottom) colors.push(overlay.color_bottom);
        
        // Determine overlay_id based on type and colors
        // Priority: music > colors (ootd) > other types > standard
        let overlayId = "caption:standard";
        if (overlayType === "music" && options?.music) {
            overlayId = "caption:music";
        } else if (colors.length > 0) {
            // If colors are set, use "caption:ootd" instead of "caption:standard"
            overlayId = "caption:ootd";
        } else if (overlayType !== "default" && overlayType !== "standard") {
            overlayId = `caption:${overlayType}`;
        }
        
        // Build overlay data object
        const overlayData = {
            text: caption || "",
            text_color: textColor,
            type: overlayType === "default" ? "standard" : overlayType,
            max_lines: {
                "@type": "type.googleapis.com/google.protobuf.Int64Value",
                value: overlayType === "music" || overlayType === "link" ? "1" : "4",
            },
            background: {
                // CRITICAL FIX: For music type, use "ultra_thin" even if colors are empty
                // This is necessary for music playback to work with default white color
                material_blur: (overlayType === "music" && options?.music) || colors.length > 0 ? "ultra_thin" : "regular",
                colors: colors,
            },
        };
        
        // Handle music overlay with payload
        if (overlayType === "music" && options?.music) {
            const music = options.music;
            
            // Build music payload
            const payload = {
                preview_url: music.preview_url || music.audio || music.previewUrl || "",
                isrc: music.isrc || "",
                song_title: music.name || music.song_title || "",
                artist: music.artist || "",
            };
            
            // Add URL if available
            if (music.spotify_url) {
                payload.spotify_url = music.spotify_url;
            } else if (music.apple_music_url || music.appleMusicUrl) {
                payload.apple_music_url = music.apple_music_url || music.appleMusicUrl;
            }
            
            // Add payload to overlayData
            overlayData.payload = payload;
            
            // Set icon with artwork image
            overlayData.icon = {
                type: "image",
                data: music.image || "",
                source: "url"
            };
            
            logInfo("postImage", `Music payload built: ${JSON.stringify(payload)}`);
        } else {
            // Add icon if type supports it (link, time, battery)
            if (overlayType === "link" || overlayType === "time" || overlayType === "battery") {
                overlayData.icon = {
                    data: overlayType === "link" ? "link" :
                          overlayType === "time" ? "clock" :
                          overlayType === "battery" ? "battery" : "text",
                    color: "#FFFFFFCC",
                    type: "sf_symbol"
                };
            } else if (options?.icon) {
                // Use icon from options if provided
                overlayData.icon = options.icon;
            }
        }
        
        // Build data object - remove caption if colors are set
        const finalDataObj = {
            thumbnail_url: postDataObj.data.thumbnail_url,
            sent_to_all: postDataObj.data.sent_to_all,
        };
        
        // Only add caption if no colors set AND not music type
        // Music type should only have caption in overlay, not at top level
        if ((!colors.length || !colors[0]) && overlayType !== "music") {
            finalDataObj.caption = caption || "";
        }
        
        // Only add overlays if there's actual content to display
        // Skip overlays if: no caption, no music, no colors, and type is standard
        const hasContentToShow = caption || (overlayType === "music" && options?.music) || colors.length > 0;
        const shouldSkipOverlays = !hasContentToShow && overlayType === "standard";
        
        if (!shouldSkipOverlays) {
            // Add overlays array (required by Locket API when there's content)
            finalDataObj.overlays = [
                {
                    data: overlayData,
                    alt_text: caption || "",
                    overlay_id: overlayId,
                    overlay_type: "caption",
                },
            ];
        }
        
        postDataObj.data = finalDataObj;
        
        logInfo("postImage", `Overlay built: ${JSON.stringify({
            overlayId,
            overlayType,
            textColor,
            colors,
            overlayData
        })}`);

        const postData = JSON.stringify(postDataObj);

        logInfo("postImage", `Posting with caption: ${caption || ""}`);
        logInfo("postImage", `Overlay received: ${JSON.stringify(overlay)}`);
        logInfo("postImage", `Options received: ${JSON.stringify(options)}`);
        
        // Log full payload for debugging
        try {
            const payloadFormatted = JSON.stringify(postDataObj, null, 2);
            logInfo("postImage", `Full payload being sent to Locket API:\n${payloadFormatted}`);
        } catch (e) {
            logError("postImage", `Failed to format payload: ${e.message}`);
            logInfo("postImage", `Final postData (raw): ${postData}`);
        }

        const postResponse = await fetch(constants.CREATE_POST_URL, {
            method: "POST",
            headers: postHeaders,
            body: postData,
        });

        if (!postResponse.ok) {
            const errorText = await postResponse.text();
            logError("postImage", `Failed to create post: ${postResponse.statusText}`);
            logError("postImage", `Error response: ${errorText}`);
            throw new Error(
                `Failed to create post: ${postResponse.statusText}`
            );
        }

        const responseData = await postResponse.json();
        logInfo("postImage", `Locket API response: ${JSON.stringify(responseData, null, 2)}`);
        logInfo("postImage", "End");
    } catch (error) {
        logError("postImage", error.message);
        throw error;
    }
};

//#endregion

//#region Video handlers
const getMd5Hash = (str) => {
    return crypto.createHash("md5").update(str).digest("hex");
};

const uploadThumbnailFromVideo = async (userId, idToken, video) => {
    try {
        const thumbnailBytes = await videoService.thumbnailData(
            video.path,
            "jpeg",
            128,
            75
        );

        return await uploadImageToFirebaseStorage(
            userId,
            idToken,
            thumbnailBytes
        );
    } catch (error) {
        logError("uploadThumbnailFromVideo", error.message);
        return null;
    }
};

/**
 *
 * @param {*} userId
 * @param {*} idToken
 * @param {Byte} video
 */
const uploadVideoToFirebaseStorage = async (userId, idToken, video) => {
    try {
        const videoName = `${Date.now()}_vtd182.mp4`;
        const videoSize = video.length;

        // Giai đoạn 1: Khởi tạo quá trình upload, sẽ nhận lại được URL tạm thời để tải video lên
        const url = `https://firebasestorage.googleapis.com/v0/b/locket-video/o/users%2F${userId}%2Fmoments%2Fvideos%2F${videoName}?uploadType=resumable&name=users%2F${userId}%2Fmoments%2Fvideos%2F${videoName}`;
        const headers = {
            "content-type": "application/json; charset=UTF-8",
            authorization: `Bearer ${idToken}`,
            "x-goog-upload-protocol": "resumable",
            accept: "*/*",
            "x-goog-upload-command": "start",
            "x-goog-upload-content-length": `${videoSize}`,
            "accept-language": "vi-VN,vi;q=0.9",
            "x-firebase-storage-version": "ios/10.13.0",
            "user-agent":
                "com.locket.Locket/1.43.1 iPhone/17.3 hw/iPhone15_3 (GTMSUF/1)",
            "x-goog-upload-content-type": "video/mp4",
            "x-firebase-gmpid": "1:641029076083:ios:cc8eb46290d69b234fa609",
        };

        const data = JSON.stringify({
            name: `users/${userId}/moments/videos/${videoName}`,
            contentType: "video/mp4",
            bucket: "",
            metadata: { creator: userId, visibility: "private" },
        });

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: data,
        });

        if (!response.ok) {
            throw new Error(`Failed to start upload: ${response.statusText}`);
        }

        // Giai đoạn 2: Tải video lên thông qua URL resumable trả về từ bước 1
        const uploadUrl = response.headers.get("X-Goog-Upload-URL");
        const uploadResponse = await fetch(uploadUrl, {
            method: "PUT",
            headers: constants.UPLOADER_HEADERS,
            body: video,
        });

        if (!uploadResponse.ok) {
            throw new Error(
                `Failed to upload video: ${uploadResponse.statusText}`
            );
        }

        // Giai đoạn 3: Lấy URL của video đã tải lên và download token. download token này sẽ quyết định quyền truy cập vào video
        const getUrl = `https://firebasestorage.googleapis.com/v0/b/locket-video/o/users%2F${userId}%2Fmoments%2Fvideos%2F${videoName}`;
        const getHeaders = {
            "content-type": "application/json; charset=UTF-8",
            authorization: `Bearer ${idToken}`,
        };

        const getResponse = await fetch(getUrl, {
            method: "GET",
            headers: getHeaders,
        });
        const downloadToken = (await getResponse.json()).downloadTokens;

        logInfo("uploadVideoToFirebaseStorage", "End");
        return `${getUrl}?alt=media&token=${downloadToken}`;
    } catch (error) {
        logError("uploadVideoToFirebaseStorage", error.message);
        throw error;
    }
};

const postVideoToLocket = async (idToken, videoUrl, thumbnailUrl, caption, overlay = null, options = null) => {
    try {
        const postHeaders = {
            "content-type": "application/json",
            authorization: `Bearer ${idToken}`,
        };

        const data = {
            data: {
                thumbnail_url: thumbnailUrl,
                video_url: videoUrl,
                md5: getMd5Hash(videoUrl),
                recipients: [],
                analytics: {
                    experiments: {
                        flag_4: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "43",
                        },
                        flag_10: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "505",
                        },
                        flag_23: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "400",
                        },
                        flag_22: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "1203",
                        },
                        flag_19: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "52",
                        },
                        flag_18: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "1203",
                        },
                        flag_16: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "303",
                        },
                        flag_15: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "501",
                        },
                        flag_14: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "500",
                        },
                        flag_25: {
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                            value: "23",
                        },
                    },
                    amplitude: {
                        device_id: "BF5D1FD7-9E4D-4F8B-AB68-B89ED20398A6",
                        session_id: {
                            value: "1722437166613",
                            "@type":
                                "type.googleapis.com/google.protobuf.Int64Value",
                        },
                    },
                    google_analytics: {
                        app_instance_id: "5BDC04DA16FF4B0C9CA14FFB9C502900",
                    },
                    platform: "ios",
                },
                sent_to_all: true,
                caption: caption || "",
            },
        };

        // Always build overlays array - if no overlay provided, use default
        const overlayType = options?.type || "standard";
        const textColor = overlay?.text_color || "#FFFFFFE6";
        
        // Build colors array for background
        const colors = [];
        if (overlay?.color_top) colors.push(overlay.color_top);
        if (overlay?.color_bottom) colors.push(overlay.color_bottom);
        
        // Determine overlay_id based on type and colors
        // Priority: music > colors (ootd) > other types > standard
        let overlayId = "caption:standard";
        if (overlayType === "music" && options?.music) {
            overlayId = "caption:music";
        } else if (colors.length > 0) {
            // If colors are set, use "caption:ootd" instead of "caption:standard"
            overlayId = "caption:ootd";
        } else if (overlayType !== "default" && overlayType !== "standard") {
            overlayId = `caption:${overlayType}`;
        }
        
        // Build overlay data object
        const overlayData = {
            text: caption || "",
            text_color: textColor,
            type: overlayType === "default" ? "standard" : overlayType,
            max_lines: {
                "@type": "type.googleapis.com/google.protobuf.Int64Value",
                value: overlayType === "music" || overlayType === "link" ? "1" : "4",
            },
            background: {
                // CRITICAL FIX: For music type, use "ultra_thin" even if colors are empty
                // This is necessary for music playback to work with default white color
                material_blur: (overlayType === "music" && options?.music) || colors.length > 0 ? "ultra_thin" : "regular",
                colors: colors,
            },
        };
        
        // Handle music overlay with payload
        if (overlayType === "music" && options?.music) {
            const music = options.music;
            
            // Build music payload
            const payload = {
                preview_url: music.preview_url || music.audio || music.previewUrl || "",
                isrc: music.isrc || "",
                song_title: music.name || music.song_title || "",
                artist: music.artist || "",
            };
            
            // Add URL if available
            if (music.spotify_url) {
                payload.spotify_url = music.spotify_url;
            } else if (music.apple_music_url || music.appleMusicUrl) {
                payload.apple_music_url = music.apple_music_url || music.appleMusicUrl;
            }
            
            // Add payload to overlayData
            overlayData.payload = payload;
            
            // Set icon with artwork image
            overlayData.icon = {
                type: "image",
                data: music.image || "",
                source: "url"
            };
            
            logInfo("postVideoToLocket", `Music payload built: ${JSON.stringify(payload)}`);
        } else {
            // Add icon if type supports it (link, time, battery)
            if (overlayType === "link" || overlayType === "time" || overlayType === "battery") {
                overlayData.icon = {
                    data: overlayType === "link" ? "link" :
                          overlayType === "time" ? "clock" :
                          overlayType === "battery" ? "battery" : "text",
                    color: "#FFFFFFCC",
                    type: "sf_symbol"
                };
            } else if (options?.icon) {
                // Use icon from options if provided
                overlayData.icon = options.icon;
            }
        }
        
        // Build final data - remove caption if colors are set
        const finalData = {
            thumbnail_url: data.data.thumbnail_url,
            video_url: data.data.video_url,
            md5: data.data.md5,
            recipients: data.data.recipients,
            analytics: data.data.analytics,
            sent_to_all: data.data.sent_to_all,
        };
        
        // Only add caption if no colors set AND not music type
        // Music type should only have caption in overlay, not at top level
        if ((!colors.length || !colors[0]) && overlayType !== "music") {
            finalData.caption = caption || "";
        }
        
        // Only add overlays if there's actual content to display
        // Skip overlays if: no caption, no music, no colors, and type is standard
        const hasContentToShow = caption || (overlayType === "music" && options?.music) || colors.length > 0;
        const shouldSkipOverlays = !hasContentToShow && overlayType === "standard";
        
        if (!shouldSkipOverlays) {
            // Add overlays array (required by Locket API when there's content)
            finalData.overlays = [
                {
                    data: overlayData,
                    alt_text: caption || "",
                    overlay_id: overlayId,
                    overlay_type: "caption",
                },
            ];
        }
        
        data.data = finalData;
        
        logInfo("postVideoToLocket", `Overlay built: ${JSON.stringify({
            overlayId,
            overlayType,
            textColor,
            colors,
            overlayData
        })}`);

        logInfo("postVideoToLocket", `Posting with caption: ${caption || ""}`);
        logInfo("postVideoToLocket", `Overlay received: ${JSON.stringify(overlay)}`);
        logInfo("postVideoToLocket", `Options received: ${JSON.stringify(options)}`);
        
        // Log full payload for debugging
        try {
            const payloadFormatted = JSON.stringify(data, null, 2);
            logInfo("postVideoToLocket", `Full payload being sent to Locket API:\n${payloadFormatted}`);
        } catch (e) {
            logError("postVideoToLocket", `Failed to format payload: ${e.message}`);
            logInfo("postVideoToLocket", `Final postData (raw): ${JSON.stringify(data)}`);
        }

        const response = await fetch(constants.CREATE_POST_URL, {
            method: "POST",
            headers: postHeaders,
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            const errorText = await response.text();
            logError("postVideoToLocket", `Failed to create post: ${response.statusText}`);
            logError("postVideoToLocket", `Error response: ${errorText}`);
            throw new Error(`Failed to create post: ${response.statusText}`);
        }

        const responseData = await response.json();
        logInfo("postVideoToLocket", `Locket API response: ${JSON.stringify(responseData, null, 2)}`);
        logInfo("postVideoToLocket", "End");
    } catch (error) {
        logError("postVideoToLocket", error.message);
        throw error;
    }
};

const postVideo = async (userId, idToken, video, caption, overlay = null, options = null) => {
    try {
        logInfo("postVideo", "Start");
        const videoAsBuffer = fs.readFileSync(video.path);
        const thumbnailUrl = await uploadThumbnailFromVideo(
            userId,
            idToken,
            video
        );

        if (!thumbnailUrl) {
            throw new Error("Failed to upload thumbnail");
        }

        const videoUrl = await uploadVideoToFirebaseStorage(
            userId,
            idToken,
            videoAsBuffer
        );

        if (!videoUrl) {
            throw new Error("Failed to upload video");
        }

        await postVideoToLocket(idToken, videoUrl, thumbnailUrl, caption, overlay, options);

        logInfo("postVideo", "End");
    } catch (error) {
        logError("postVideo", error.message);
        throw error;
    } finally {
        fs.unlinkSync(video.path);
    }
};

//#endregion

// ===== GET USER INFO BY UID =====
const getUserInfoByUid = async (idToken, uid) => {
    try {
        // Sử dụng Locket API thay vì Firestore API (giống PHP project)
        const url = "https://api.locketcamera.com/fetchUserV2";
        const headers = {
            "Accept": "*/*",
            "Content-Type": "application/json",
            "Authorization": `Bearer ${idToken}`,
        };

        const body = JSON.stringify({
            data: {
                user_uid: uid
            }
        });

        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: body
        });
        
        if (!response.ok) {
            logError("getUserInfoByUid", `User ${uid}: HTTP ${response.status} ${response.statusText}`);
            return null;
        }
        
        const data = await response.json();
        
        // Response structure: {result: {data: {...}}}
        if (!data.result || !data.result.data) {
            logError("getUserInfoByUid", `User ${uid}: Invalid response structure`);
            return null;
        }

        const userData = data.result.data;

        // Parse user data (thay đổi format từ PHP project)
        const firstName = userData.first_name || userData.firstName || '';
        const lastName = userData.last_name || userData.lastName || '';
        const fullName = (firstName + ' ' + lastName).trim();
        
        // Determine displayName với fallback logic
        let displayName = userData.displayName || 
                        (fullName || null) ||
                        userData.name || 
                        userData.username || 
                        'Unknown';
        
        // Nếu displayName là empty string, set thành 'Unknown'
        if (displayName && displayName.trim() === '') {
            displayName = 'Unknown';
        }
        
        const userInfo = {
            uid: uid,
            localId: userData.uid || uid,
            displayName: displayName,
            username: userData.username || userData.userName || null,
            photoUrl: userData.photoUrl || 
                     userData.profilePicture || 
                     userData.profile_picture || 
                     userData.profile_picture_url || 
                     null,
            email: userData.email || null,
            firstName: firstName || null,
            lastName: lastName || null,
        };

        
        return userInfo;
    } catch (error) {
        logError("getUserInfoByUid", `Lỗi khi lấy thông tin user ${uid}: ${error.message}`);
        return null;
    }
};

// ===== GET ALL FRIENDS =====
const getAllFriends = async (idToken, localId) => {
    logInfo("getAllFriends", `Lấy danh sách bạn bè cho user: ${localId}`);
    
    const baseUrl = `${constants.GET_ACCOUNT_INFO_URL_V2}${localId}/friends`;
    const headers = {
        Authorization: `Bearer ${idToken}`,
        Accept: "application/json",
    };

    let pageToken = null;
    const allFriends = [];
    const friendUids = [];

    try {
        // Step 1: Lấy tất cả UIDs của bạn bè
        do {
            const url = pageToken
                ? `${baseUrl}?pageSize=100&pageToken=${pageToken}`
                : `${baseUrl}?pageSize=100`;

            const response = await fetch(url, { headers });
            
            if (!response.ok) {
                throw new Error(`Firestore API error: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            const documents = data.documents || [];

            documents.forEach((doc) => {
                const uid = doc.fields?.user?.stringValue;
                if (uid) {
                    friendUids.push(uid);
                }
            });

            pageToken = data.nextPageToken || null;
            
            
        } while (pageToken);


        const batchSize = 10;
        let successCount = 0;
        let errorCount = 0;
        
        for (let i = 0; i < friendUids.length; i += batchSize) {
            const batch = friendUids.slice(i, i + batchSize);
            const batchPromises = batch.map(uid => getUserInfoByUid(idToken, uid));
            const batchResults = await Promise.all(batchPromises);
            
            // Chỉ thêm các user có thông tin hợp lệ
            batchResults.forEach((friendInfo, index) => {
                if (friendInfo && friendInfo.uid) {
                    allFriends.push(friendInfo);
                    successCount++;
                } else {
                    errorCount++;
                    logError("getAllFriends", `Không thể lấy thông tin cho UID: ${batch[index]}`);
                }
            });      
        }
        return allFriends;
    } catch (error) {
        logError(
            "getAllFriends",
            `Lỗi khi lấy danh sách bạn bè: ${error.message}`
        );
        return []; 
    }
};

// ===== GET MOMENTS =====
const { normalizeMoment } = require("../../helpers/normalizeMoment");

const getMoments = async (idToken, userId, pageToken = null, userUid = null, limit = 20) => {
    logInfo("getMoments", `Lấy danh sách moments cho user: ${userId} (limit: ${limit}, pageToken: ${pageToken || 'none'})`);
    
    try {
        // Sử dụng Firestore REST API (giống code mẫu)
        const url = `https://firestore.googleapis.com/v1/projects/locket-4252a/databases/locket/documents/history/${userId}/entries`;
        
        const headers = {
            "Authorization": `Bearer ${idToken}`,
            "Accept": "application/json",
        };
        
        const params = new URLSearchParams({
            "orderBy": "date desc",
            "pageSize": pageToken ? 100 : limit.toString()
        });
        
        if (pageToken) {
            params.append("pageToken", pageToken);
        }
        
        const fullUrl = `${url}?${params.toString()}`;
        
        const response = await fetch(fullUrl, {
            method: "GET",
            headers: headers
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        const documents = data.documents || [];
        
        // ✅ Chuẩn hoá ngay tại server
        let moments = documents
            .map((doc) => {
                const moment = normalizeMoment(doc);
                // Filter by userUid if provided
                if (userUid && moment?.user !== userUid) return null;
                return moment;
            })
            .filter(Boolean);
        
        // ✅ Enrich moments với user info nếu thiếu
        const userCache = {}; // Cache để tránh fetch trùng lặp
        const uidsToFetch = new Set();
        
        // Lấy danh sách UIDs cần fetch
        moments.forEach(moment => {
            const senderId = moment.sender_id || moment.user;
            if (senderId && (!moment.sender_username || !moment.sender_display_name || !moment.sender_photo_url)) {
                uidsToFetch.add(senderId);
            }
        });
        
        // Fetch user info cho các UIDs
        if (uidsToFetch.size > 0) {
            logInfo("getMoments", `Fetching user info cho ${uidsToFetch.size} users`);
            
            const fetchPromises = Array.from(uidsToFetch).map(async (uid) => {
                try {
                    const userInfo = await getUserInfoByUid(idToken, uid);
                    if (userInfo) {
                        userCache[uid] = userInfo;
                    }
                } catch (error) {
                    logError("getMoments", `Lỗi khi fetch user info cho ${uid}: ${error.message}`);
                }
            });
            
            await Promise.all(fetchPromises);
        }
        
        // Enrich moments với user info từ cache
        moments = moments.map(moment => {
            const senderId = moment.sender_id || moment.user;
            if (senderId && userCache[senderId]) {
                const userInfo = userCache[senderId];
                // Chỉ override nếu thiếu
                if (!moment.sender_display_name && userInfo.displayName) {
                    moment.sender_display_name = userInfo.displayName;
                }
                if (!moment.sender_username && userInfo.username) {
                    moment.sender_username = userInfo.username;
                }
                if (!moment.sender_photo_url && userInfo.photoUrl) {
                    moment.sender_photo_url = userInfo.photoUrl;
                }
            }
            return moment;
        });
        
        logInfo("getMoments", `Đã lấy ${moments.length} moments từ ${documents.length} documents. NextPageToken: ${data.nextPageToken ? 'có' : 'không'}`);
        
        return {
            moments: moments,
            nextPageToken: data.nextPageToken || null,
            source: 'firestore'
        };
    } catch (error) {
        logError("getMoments", `Lỗi khi lấy danh sách moments: ${error.message}`);
        return {
            moments: [],
            nextPageToken: null,
            source: 'firestore'
        };
    }
};

// ===== REACT TO MOMENT =====
const reactToMoment = async (idToken, momentUid, ownerUid, reaction = "😍", intensity = 0) => {
    logInfo("reactToMoment", `React "${reaction}" to moment ${momentUid} by owner ${ownerUid}`);
    
    try {
        const url = constants.REACT_TO_MOMENT_URL;
        
        const headers = {
            "Accept": "*/*",
            "Content-Type": "application/json",
            "Authorization": `Bearer ${idToken}`,
            "X-Client-Version": "iOS/FirebaseSDK/10.23.1/FirebaseCore-iOS",
            "X-Firebase-GMPID": "1:641029076083:ios:cc8eb46290d69b234fa606",
            "X-Ios-Bundle-Identifier": "com.locket.Locket"
        };
        
        const body = {
            "data": {
                "analytics": {
                    "amplitude": {
                        "device_id": `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        "session_id": -1
                    },
                    "android_version": "1.207.3",
                    "android_build": "445",
                    "platform": "android"
                },
                "intensity": intensity,
                "moment_uid": momentUid,
                "reaction": reaction,
                "owner_uid": ownerUid
            }
        };
        
        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(body)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            logError("reactToMoment", `HTTP ${response.status} ${response.statusText}: ${errorText}`);
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        // Response structure: {result: {data: [...], status: 200}}
        if (!data.result || data.result.status !== 200) {
            logError("reactToMoment", `Invalid response: ${JSON.stringify(data)}`);
            throw new Error("Invalid response from reactToMoment API");
        }
        
        logInfo("reactToMoment", `Successfully reacted to moment ${momentUid}`);
        
        return {
            success: true,
            momentUids: data.result.data || [],
            status: data.result.status
        };
    } catch (error) {
        logError("reactToMoment", `Lỗi khi react to moment: ${error.message}`);
        throw error;
    }
};

// ===== GET LATEST MOMENTS V2 =====
const getLatestMoments = async (idToken, syncToken = null, lastFetch = null, excludedUsers = [], fetchStreak = false, shouldCountMissedMoments = true) => {
    logInfo("getLatestMoments", `Lấy latest moments (syncToken: ${syncToken || 'none'}, lastFetch: ${lastFetch || 'none'})`);
    
    try {
        const url = constants.GET_LATEST_MOMENT_V2_URL;
        
        const headers = {
            "Accept": "*/*",
            "Content-Type": "application/json",
            "Authorization": `Bearer ${idToken}`,
            "X-Client-Version": "iOS/FirebaseSDK/10.23.1/FirebaseCore-iOS",
            "X-Firebase-GMPID": "1:641029076083:ios:cc8eb46290d69b234fa606",
            "X-Ios-Bundle-Identifier": "com.locket.Locket"
        };
        
        const body = {
            "data": {
                "excluded_users": excludedUsers || [],
                "sync_token": syncToken || "",
                "last_fetch": lastFetch ? {
                    "@type": "type.googleapis.com/google.protobuf.Int64Value",
                    "value": lastFetch.toString()
                } : null,
                "fetch_streak": fetchStreak || false,
                "should_count_missed_moments": shouldCountMissedMoments !== false
            }
        };
        
        // Remove null last_fetch if not provided
        if (!lastFetch) {
            delete body.data.last_fetch;
        }
        
        const response = await fetch(url, {
            method: "POST",
            headers: headers,
            body: JSON.stringify(body)
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            logError("getLatestMoments", `HTTP ${response.status} ${response.statusText}: ${errorText}`);
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json();
        
        logInfo("getLatestMoments", `Successfully fetched latest moments`);
        
        return {
            success: true,
            data: data
        };
    } catch (error) {
        logError("getLatestMoments", `Lỗi khi lấy latest moments: ${error.message}`);
        throw error;
    }
};

module.exports = {
    login,
    uploadImageToFirebaseStorage,
    postImage,
    uploadVideoToFirebaseStorage,
    postVideo,
    getAllFriends,
    getUserInfoByUid,
    getMoments,
    reactToMoment,
    getLatestMoments,
};
