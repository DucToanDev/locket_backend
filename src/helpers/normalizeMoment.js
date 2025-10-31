// ===== NORMALIZE MOMENT FROM FIRESTORE DOCUMENT =====
function normalizeMoment(doc) {
    if (!doc || !doc.fields) return null;
    
    const fields = doc.fields;
    
    // Helper function to get field value
    const getField = (fieldName, defaultValue = null) => {
        const field = fields[fieldName];
        if (!field) return defaultValue;
        
        // Firestore returns different types: stringValue, integerValue, etc.
        return field.stringValue || 
               field.integerValue || 
               field.doubleValue ||
               field.booleanValue ||
               (field.timestampValue ? new Date(field.timestampValue).toISOString() : null) ||
               (field.arrayValue ? field.arrayValue.values || [] : null) ||
               (field.mapValue ? field.mapValue.fields || {} : null) ||
               defaultValue;
    };
    
    // Extract document ID
    const docId = doc.name ? doc.name.split('/').pop() : null;
    
    // Normalize moment data
    const moment = {
        id: docId,
        user: getField('user'),
        date: getField('date'),
        timestamp: getField('timestamp', getField('date')),
        created_at: getField('created_at', getField('date')),
        
        // Media
        photo_url: getField('photo_url') || getField('photoUrl'),
        thumbnail_url: getField('thumbnail_url') || getField('thumbnailUrl') || getField('photo_url'),
        video_url: getField('video_url') || getField('videoUrl'),
        
        // Caption
        caption: getField('caption') || '',
        
        // Sender info
        sender_id: getField('sender_id') || getField('senderId') || getField('user'),
        sender_display_name: getField('sender_display_name') || getField('senderDisplayName'),
        sender_username: getField('sender_username') || getField('senderUsername'),
        sender_photo_url: getField('sender_photo_url') || getField('senderPhotoUrl'),
        
        // Reactions and views (if available)
        reactions: getField('reactions', []),
        views: getField('views', []),
    };
    
    return moment;
}

module.exports = { normalizeMoment };

