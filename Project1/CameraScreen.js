import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, Button, Image, Pressable } from 'react-native';
import { Camera, useCameraDevices } from 'react-native-vision-camera';
import RNFS from 'react-native-fs';
import { useIsFocused } from '@react-navigation/native';

const CameraScreen = () => {
    const isFocused = useIsFocused(); // للتأكد من عمل الحظر (Abort) وتفريغ الكاميرا عند المغادرة
    const devices = useCameraDevices();
    const cameraRef = useRef(null);

    const [cameraPosition, setCameraPosition] = useState('back');
    const [captureMode, setCaptureMode] = useState('photo'); // photo أو video
    const [isRecording, setIsRecording] = useState(false);
    const [previewUri, setPreviewUri] = useState(null);
    const [hasPermission, setHasPermission] = useState(false);

    const device = devices[cameraPosition];

    // دالة طلب الصلاحيات المنفصلة
    async function requestPermissions() {
        try {
            const cameraPermission = await Camera.requestCameraPermission();
            const microphonePermission = await Camera.requestMicrophonePermission();
            setHasPermission(cameraPermission === 'authorized' && microphonePermission === 'authorized');
        } catch (error) {
            console.error("Permission error:", error.message);
        }
    }

    useEffect(function() {
        requestPermissions();
    }, []);

    function toggleCameraPosition() {
        setCameraPosition(function(prev) { return prev === 'back' ? 'front' : 'back'; });
    }

    function toggleCaptureMode() {
        setCaptureMode(function(prev) { return prev === 'photo' ? 'video' : 'photo'; });
    }

    // توليد الاسم المطلوب ديناميكياً
    function generateFileName(extension) {
        const isoString = new Date().toISOString().replace(/:/g, '-');
        return "IbrahimAlKordi_" + isoString + "." + extension;
    }

    // معالجة الالتقاط والتشغيل
    async function handleActionPress() {
        try {
            if (!cameraRef.current) return;

            if (captureMode === 'photo') {
                const photo = await cameraRef.current.takePhoto();
                setPreviewUri("file://" + photo.path);
            } else {
                if (isRecording) {
                    await cameraRef.current.stopRecording();
                    setIsRecording(false);
                } else {
                    setIsRecording(true);
                    const videoName = generateFileName('mp4');
                    const targetPath = RNFS.DocumentDirectoryPath + "/" + videoName;

                    cameraRef.current.startRecording({
                        onRecordingFinished: function(video) {
                            setPreviewUri("file://" + video.path);
                        },
                        onRecordingError: function(error) {
                            console.error(error);
                            setIsRecording(false);
                        }
                    });
                }
            }
        } catch (error) {
            console.error("Capture error:", error.message);
        }
    }

    async function saveMedia() {
        try {
            if (!previewUri) return;
            const extension = captureMode === 'photo' ? 'jpg' : 'mp4';
            const finalName = generateFileName(extension);
            const destinationPath = RNFS.DocumentDirectoryPath + "/" + finalName;

            await RNFS.moveFile(previewUri.replace("file://", ""), destinationPath);
            setPreviewUri(null);
            alert("Saved successfully!");
        } catch (error) {
            console.error("Save error:", error.message);
        }
    }

    async function discardMedia() {
        try {
            if (!previewUri) return;
            const cleanPath = previewUri.replace("file://", "");
            const fileExists = await RNFS.exists(cleanPath);
            if (fileExists) {
                await RNFS.unlink(cleanPath);
            }
            setPreviewUri(null);
            alert("Discarded & deleted.");
        } catch (error) {
            console.error("Discard error:", error.message);
        }
    }

    if (!hasPermission) return <View style={styles.center}><Text>No Camera Permission</Text></View>;
    if (!device) return <View style={styles.center}><Text>Loading Devices...</Text></View>;

    return (
        <View style={styles.container}>
            {/* إلغاء تفعيل الكاميرا كلياً عند مغادرة الصفحة لحماية الموارد */}
            {isFocused && !previewUri ? (
                <Camera
                    ref={cameraRef}
                    style={StyleSheet.absoluteFill}
                    device={device}
                    isActive={true}
                    photo={true}
                    video={true}
                    audio={true}
                />
            ) : null}

            {previewUri && (
                <View style={styles.previewOverlay}>
                    <Image source={{ uri: previewUri }} style={styles.previewImage} />
                    <View style={styles.previewControls}>
                        <Button title="Save Media" onPress={saveMedia} color="#2ecc71" />
                        <Button title="Discard" onPress={discardMedia} color="#e74c3c" />
                    </View>
                </View>
            )}

            {!previewUri && (
                <View style={styles.actionLayer}>
                    <View style={styles.topBar}>
                        <Button title="Switch Camera" onPress={toggleCameraPosition} />
                        <Button title={"Mode: " + captureMode.toUpperCase()} onPress={toggleCaptureMode} />
                    </View>
                    <Pressable 
                        style={[styles.captureBtn, isRecording && { backgroundColor: '#e74c3c' }]} 
                        onPress={handleActionPress}
                    />
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    actionLayer: { flex: 1, justifyContent: 'space-between', padding: 20 },
    topBar: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
    captureBtn: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#fff', alignSelf: 'center', marginBottom: 20, borderWidth: 4, borderColor: '#7f8c8d' },
    previewOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', justifyContent: 'center' },
    previewImage: { width: '100%', height: '80%', resizeMode: 'contain' },
    previewControls: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 20 }
});

export default CameraScreen;