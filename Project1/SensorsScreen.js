import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { accelerometer, setUpdateIntervalForType, SensorTypes } from 'react-native-sensors';
import Geolocation from '@react-native-community/geolocation';
import { useIsFocused } from '@react-navigation/native';

const SensorsScreen = () => {
    const isFocused = useIsFocused();

    // حالات الموقع (Stage I)
    const [location, setLocation] = useState({ latitude: 0, longitude: 0, altitude: 0, speed: 0 });
    // حالات الاتجاه الحركي $X,Y,Z$ (Stage I)
    const [orientation, setOrientation] = useState({ x: 0, y: 0, z: 0 });
    // حالة اسم التوجيه الهيكلي للشاشة (Stage II)
    const [layoutName, setLayoutName] = useState('Portrait');

    // دالة تحديث الموقع المنفصلة
    function fetchCurrentLocation() {
        Geolocation.getCurrentPosition(
            function(position) {
                const { latitude, longitude, altitude, speed } = position.coords;
                setLocation({ latitude, longitude, altitude: altitude || 0, speed: speed || 0 });
            },
            function(error) { console.error(error.message); },
            { enableHighAccuracy: true }
        );
    }

    // دالة احتساب توجيه الشاشة بناء على الحساسات (Stage II)
    function calculateLayout(x, y) {
        if (Math.abs(x) > Math.abs(y)) {
            return x > 0 ? 'Right Landscape' : 'Left Portrait';
        } else {
            return y > 0 ? 'Portrait' : 'Upside Down';
        }
    }

    useEffect(function() {
        if (!isFocused) return;

        // 1. تحديث الموقع كل 10 ثوانٍ (10000ms)
        fetchCurrentLocation();
        const locationInterval = setInterval(fetchCurrentLocation, 10000);

        // 2. تحديث الحساسات كل 500 ميلي ثانية (500ms)
        setUpdateIntervalForType(SensorTypes.accelerometer, 500);
        const subscription = accelerometer.subscribe(function({ x, y, z }) {
            setOrientation({ x: x.toFixed(2), y: y.toFixed(2), z: z.toFixed(2) });
            setLayoutName(calculateLayout(x, y));
        });

        // حظر (Abort) وإيقاف الحساسات فوراً عند مغادرة الصفحة لمنع تسريب الذاكرة
        return function() {
            clearInterval(locationInterval);
            subscription.unsubscribe();
        };
    }, [isFocused]);

    // دالة إرجاع أيقونة الحالة بناء على السرعة X و Y (Stage II)
    function renderSpeedIcon() {
        const speed = location.speed;
        if (speed > 15) return "🚗 [Car - Fast Moving]";
        if (speed > 2 && speed <= 15) return "🚶 [Person Walking]";
        return "🪑 [Person Sitting - Stationary]";
    }

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.header}>Device Sensors & Location</Text>

            <View style={styles.section}>
                <Text style={styles.secTitle}>GPS Location (Updates every 10s)</Text>
                <Text>Latitude: {location.latitude}</Text>
                <Text>Longitude: {location.longitude}</Text>
                <Text>Altitude: {location.altitude} m</Text>
                <Text>Speed: {location.speed} m/s</Text>
                <Text style={styles.dynamicText}>Activity Status: {renderSpeedIcon()}</Text>
            </View>

            <View style={styles.section}>
                <Text style={styles.secTitle}>Orientation Sensors (Updates every 500ms)</Text>
                <Text>X Axis: {orientation.x}</Text>
                <Text>Y Axis: {orientation.y}</Text>
                <Text>Z Axis: {orientation.z}</Text>
                <Text style={styles.dynamicText}>Detected Device View: 📱 {layoutName}</Text>
            </View>
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: { padding: 20, backgroundColor: '#f5f6fa' },
    header: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
    section: { backgroundColor: '#fff', padding: 15, borderRadius: 8, marginBottom: 20, elevation: 2 },
    secTitle: { fontSize: 14, fontWeight: 'bold', color: '#2980b9', marginBottom: 10 },
    dynamicText: { marginTop: 12, fontWeight: 'bold', color: '#27ae60', fontSize: 15 }
});

export default SensorsScreen;