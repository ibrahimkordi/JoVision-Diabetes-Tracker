import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, Image, RefreshControl, Alert } from 'react-native';
import RNFS from 'react-native-fs';
import { useIsFocused } from '@react-navigation/native';

const GalleryScreen = ({ navigation }) => {
    const isFocused = useIsFocused();
    const [mediaFiles, setMediaFiles] = useState([]);
    const [refreshing, setRefreshing] = useState(false);

    // دالة منفصلة لقراءة الملفات المحفوظة داخل مجلد المستندات الخاص بالتطبيق
    async function fetchSavedMedia() {
        try {
            const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
            // تصفية الملفات لتشمل الصور والفيديوهات التي تبدأ باسمك فقط
            const filtered = files.filter(function(file) {
                return file.isFile() && (file.name.endsWith('.jpg') || file.name.endsWith('.mp4'));
            });
            setMediaFiles(filtered);
        } catch (error) {
            console.error("Read gallery error:", error.message);
        }
    }

    useEffect(function() {
        if (isFocused) {
            fetchSavedMedia();
        }
    }, [isFocused]);

    function handleRefresh() {
        setRefreshing(true);
        fetchSavedMedia().then(function() { setRefreshing(false); });
    }

    // العمليات المطلوبة عند الضغط على عنصر الاستوديو (Stage II)
    function handleMediaPress(item) {
        Alert.alert(
            "Media Operations",
            "Choose an action for: " + item.name,
            [
                { text: "Full Screen", onPress: function() { 
                    navigation.navigate('MediaViewer', { currentFile: item, allMedia: mediaFiles });
                }},
                { text: "Rename", onPress: function() { triggerRenameFlow(item); }},
                { text: "Delete", onPress: function() { triggerDeleteFlow(item.path); }},
                { text: "Cancel", style: "cancel" }
            ]
        );
    }

    function triggerDeleteFlow(path) {
        try {
            RNFS.unlink(path).then(function() {
                alert("Deleted successfully.");
                fetchSavedMedia();
            });
        } catch (e) { console.error(e.message); }
    }

    function triggerRenameFlow(item) {
        // طلب اسم جديد من المستخدم عبر نافذة الإدخال
        Alert.prompt("Rename File", "Enter a new custom name:", [
            { text: "Cancel", style: "cancel" },
            { text: "OK", onPress: async function(newName) {
                try {
                    if (!newName) return;
                    const extension = item.name.endsWith('.jpg') ? '.jpg' : '.mp4';
                    const newPath = RNFS.DocumentDirectoryPath + "/" + newName + extension;
                    await RNFS.moveFile(item.path, newPath);
                    fetchSavedMedia();
                } catch (err) { alert("Rename failed: " + err.message); }
            }}
        ]);
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>App Media Gallery</Text>
            <FlatList
                data={mediaFiles}
                keyExtractor={function(item) { return item.path; }}
                numColumns={3}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                renderItem={function({ item }) {
                    const isVideo = item.name.endsWith('.mp4');
                    return (
                        <Pressable style={styles.gridCard} onPress={function() { handleMediaPress(item); }}>
                            {isVideo ? (
                                <View style={styles.videoPlaceholder}>
                                    <Text style={styles.videoText}>🎬 VIDEO</Text>
                                </View>
                            ) : (
                                <Image source={{ uri: "file://" + item.path }} style={styles.thumb} />
                            )}
                            <Text numberOfLines={1} style={styles.fileName}>{item.name}</Text>
                        </Pressable>
                    );
                }}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff', padding: 10 },
    title: { fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginVertical: 10 },
    gridCard: { flex: 1/3, margin: 5, backgroundColor: '#f8f9fa', borderRadius: 6, padding: 4, alignItems: 'center' },
    thumb: { width: '100%', height: 100, borderRadius: 4 },
    videoPlaceholder: { width: '100%', height: 100, backgroundColor: '#2c3e50', justifyContent: 'center', alignItems: 'center', borderRadius: 4 },
    videoText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
    fileName: { fontSize: 10, marginTop: 4, color: '#555' }
});

export default GalleryScreen;