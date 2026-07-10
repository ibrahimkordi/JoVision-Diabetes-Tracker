import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, Button, Image, Pressable } from 'react-native';
import Video from 'react-native-video';

const MediaViewerScreen = ({ route }) => {
    const { currentFile, allMedia } = route.params;

    const [currentIndex, setCurrentIndex] = useState(function() {
        return allMedia.findIndex(function(f) { return f.path === currentFile.path; });
    });
    const [isPaused, setIsPaused] = useState(true);

    const activeFile = allMedia[currentIndex];
    const isVideo = activeFile.name.endsWith('.mp4');
    const videoRef = useRef(null);

    function handlePlayPause() {
        setIsPaused(function(prev) { return !prev; });
    }

    function jumpForward() {
        try {
            if (videoRef.current) {
                videoRef.current.seek(activeFile.currentTime + 5);
            }
        } catch (e) { console.error(e.message); }
    }

    function jumpRewind() {
        try {
            if (videoRef.current) {
                videoRef.current.seek(Math.max(0, activeFile.currentTime - 5));
            }
        } catch (e) { console.error(e.message); }
    }

    function handleNext() {
        try {
            setCurrentIndex(function(prevIndex) {
                return (prevIndex + 1) % allMedia.length;
            });
            setIsPaused(true);
        } catch (e) { console.error(e.message); }
    }

    function handlePrev() {
        try {
            setCurrentIndex(function(prevIndex) {
                return prevIndex === 0 ? allMedia.length - 1 : prevIndex - 1;
            });
            setIsPaused(true);
        } catch (e) { console.error(e.message); }
    }

    return (
        <View style={styles.container}>
            <Text style={styles.topName}>{activeFile.name}</Text>

            <View style={styles.viewerZone}>
                {isVideo ? (
                    <Pressable style={styles.wrapper} onPress={handlePlayPause}>
                        <Video
                            ref={videoRef}
                            source={{ uri: "file://" + activeFile.path }}
                            style={styles.fullMedia}
                            paused={isPaused}
                            resizeMode="contain"
                            controls={false}
                        />
                        {isPaused && (
                            <View style={styles.overlay}>
                                <Text style={styles.playIcon}>▶</Text>
                            </View>
                        )}
                    </Pressable>
                ) : (
                    <Image source={{ uri: "file://" + activeFile.path }} style={styles.fullMedia} resizeMode="contain" />
                )}
            </View>

            {/* أزرار التحكم المتقدمة المتبادلة للميديا */}
            <View style={styles.controlPanel}>
                <View style={styles.row}>
                    <Button title="⏮ Prev" onPress={handlePrev} />
                    {isVideo && <Button title="⏪ -5s" onPress={jumpRewind} color="#e67e22" />}
                    {isVideo && <Button title={isPaused ? "Play" : "Pause"} onPress={handlePlayPause} color="#27ae60" />}
                    {isVideo && <Button title="5s +⏩" onPress={jumpForward} color="#e67e22" />}
                    <Button title="Next ⏭" onPress={handleNext} />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000', justifyContent: 'space-between' },
    topName: { color: '#fff', textAlign: 'center', marginTop: 20, fontSize: 13, paddingHorizontal: 10 },
    viewerZone: { flex: 1, justifyContent: 'center' },
    wrapper: { width: '100%', height: '100%', justifyContent: 'center' },
    fullMedia: { width: '100%', height: '100%' },
    overlay: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.5)', width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
    playIcon: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
    controlPanel: { backgroundColor: '#111', paddingVertical: 20, paddingHorizontal: 10 },
    row: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }
});

export default MediaViewerScreen;