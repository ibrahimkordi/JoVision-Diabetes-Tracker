import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, Pressable, Alert, Modal, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { validateReading, getBadgeStyle } from './diabetesUtils';

const STORAGE_KEY = '@diabetes_readings';
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000; // 90 يوماً بالملي ثانية

const DiabetesScreen = () => {
    const [readings, setReadings] = useState([]);
    const [inputValue, setInputValue] = useState('');
    
    // حالات الـ Stage III
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [aiResult, setAiResult] = useState(null);

    useEffect(() => { loadData(); }, []);

    const saveData = async (updatedReadings) => {
        try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedReadings)); } 
        catch (e) { console.error(e); }
    };

    const loadData = async () => {
        try {
            const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
            if (jsonValue != null) {
                const parsed = JSON.parse(jsonValue);
                const now = Date.now();
                
                // === Data Retention Policy (Stage II) ===
                // فلترة البيانات وحذف أي قراءة أقدم من 90 يوم تلقائياً
                const filteredReadings = parsed.filter(item => {
                    const itemTime = item.createdAt || Date.parse(item.timestamp);
                    if (!itemTime) return true; 
                    return (now - itemTime) <= NINETY_DAYS_MS;
                });

                setReadings(filteredReadings);
                
                // تحديث الذاكرة إذا تم حذف بيانات قديمة
                if (filteredReadings.length !== parsed.length) {
                    saveData(filteredReadings);
                }
            }
        } catch (e) { console.error(e); }
    };

    function handleSubmit() {
        if (!validateReading(inputValue)) {
            Alert.alert("Invalid Input", "Please enter a valid number between 20 and 600 mg/dL.");
            return;
        }

        const generateUUID = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

        const newEntry = {
            id: generateUUID(),
            value: parseFloat(inputValue),
            timestamp: new Date().toLocaleString(),
            createdAt: Date.now() // إضافة طابع زمني دقيق لسياسة الحذف
        };
        const updated = [newEntry, ...readings];
        setReadings(updated);
        saveData(updated);
        setInputValue('');
    }

    function handleDelete(id) {
        const updated = readings.filter(item => item.id !== id);
        setReadings(updated);
        saveData(updated);
    }

    const fetchAIAssessment = async () => {
        if (readings.length === 0) {
            Alert.alert("No Data", "Please log at least one blood sugar reading before requesting an AI assessment.");
            return;
        }

        setLoading(true);
        try {
            const rawValues = readings.map(r => r.value);
            const response = await fetch('http://10.0.2.2:5000/assess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ readings: rawValues })
            });

            const result = await response.getJson ? await response.getJson() : await response.json();

            if (response.status === 200) {
                setAiResult(result);
                setModalVisible(true);
            } else {
                Alert.alert("API Error", result.error || "Failed to process data.");
            }
        } catch (error) {
            Alert.alert("Connection Failed", "Could not reach the AI Server. Make sure app.py is running.");
        } finally {
            setLoading(false);
        }
    };

    // === حسابات الإحصائيات السريرية المحسنة (Stage I & II) ===
    const stats = useMemo(() => {
        const total = readings.length;
        if (total === 0) return { highest: 0, lowest: 0, average: 0, tir: 0, cv: 0, total: 0 };

        const values = readings.map(r => r.value);
        const highest = Math.max(...values);
        const lowest = Math.min(...values);
        
        const sum = values.reduce((acc, curr) => acc + curr, 0);
        const average = sum / total;

        // حساب Time-in-Range (TIR) - الهدف الطبي 70-180
        const inRangeCount = readings.filter(r => r.value >= 70 && r.value <= 180).length;
        const tir = ((inRangeCount / total) * 100).toFixed(1);

        // حساب Coefficient of Variation (%CV) - استقرار السكر
        const variance = readings.reduce((acc, r) => acc + Math.pow(r.value - average, 2), 0) / total;
        const stdDev = Math.sqrt(variance);
        const cv = average > 0 ? ((stdDev / average) * 100).toFixed(1) : 0;

        return { highest, lowest, average: average.toFixed(1), tir, cv, total };
    }, [readings]);

    const chartData = useMemo(() => {
        const last7 = readings.slice(0, 7);
        const max = last7.length > 0 ? Math.max(...last7.map(r => r.value)) : 1;
        return { last7Readings: last7, maxInLast7: max };
    }, [readings]);

    const getRiskColor = (risk) => {
        if (risk === 'High') return '#e74c3c';
        if (risk === 'Moderate') return '#e67e22';
        return '#2ecc71';
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Diabetes Tracker & Stats</Text>

            <View style={styles.inputSection}>
                <TextInput
                    style={styles.input}
                    placeholder="Enter mg/dL reading"
                    keyboardType="numeric"
                    value={inputValue}
                    onChangeText={setInputValue}
                />
                <Button title="Submit" onPress={handleSubmit} color="#2980b9" />
            </View>

            {/* لوحة الإحصائيات السريرية */}
            <View style={styles.statsPanel}>
                <Text style={styles.sectionTitle}>📊 Clinical Statistics (90-Day Retention)</Text>
                <View style={styles.statsGrid}>
                    <Text style={styles.statsText}>Avg: <Text style={styles.bold}>{stats.average}</Text></Text>
                    <Text style={styles.statsText}>High: <Text style={[styles.bold, {color: '#e74c3c'}]}>{stats.highest}</Text></Text>
                    <Text style={styles.statsText}>TIR (70-180): <Text style={[styles.bold, {color: '#2ecc71'}]}>{stats.tir}%</Text></Text>
                    <Text style={styles.statsText}>CV (Stability): <Text style={[styles.bold, {color: stats.cv > 36 ? '#e74c3c' : '#f39c12'}]}>{stats.cv}%</Text></Text>
                </View>
            </View>

            {chartData.last7Readings.length > 0 && (
                <View style={styles.chartPanel}>
                    <Text style={styles.sectionTitle}>📈 Glucose Trends (Last 7 Entries)</Text>
                    {chartData.last7Readings.map((item) => {
                        const badge = getBadgeStyle(item.value);
                        const barWidth = `${(item.value / chartData.maxInLast7) * 75}%`;
                        return (
                            <View key={item.id} style={styles.chartRow}>
                                <Text style={styles.chartValueText}>{item.value}</Text>
                                <View style={[styles.chartBar, { width: barWidth, backgroundColor: badge.color }]} />
                            </View>
                        );
                    })}
                </View>
            )}

            <View style={styles.aiSection}>
                {loading ? (
                    <ActivityIndicator size="large" color="#9b59b6" />
                ) : (
                    <Button title="🤖 Get AI Risk Assessment" onPress={fetchAIAssessment} color="#9b59b6" />
                )}
            </View>

            <View style={styles.listHeader}>
                <Text style={styles.listTitle}>History (Total: {stats.total})</Text>
            </View>

            <FlatList
                data={readings}
                keyExtractor={item => item.id}
                renderItem={({ item }) => {
                    const badge = getBadgeStyle(item.value);
                    return (
                        <View style={styles.row}>
                            <View style={styles.rowLeft}>
                                <Text style={styles.readingText}>{item.value} mg/dL</Text>
                                <Text style={styles.timeText}>{item.timestamp}</Text>
                            </View>
                            <View style={styles.rowRight}>
                                <View style={[styles.badge, { backgroundColor: badge.color }]}>
                                    <Text style={styles.badgeText}>{badge.label}</Text>
                                </View>
                                <Pressable onPress={() => handleDelete(item.id)} style={styles.deleteBtn}>
                                    <Text style={styles.deleteText}>🗑️</Text>
                                </Pressable>
                            </View>
                        </View>
                    );
                }}
            />

            {aiResult && (
                <Modal animationType="slide" transparent={true} visible={modalVisible}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>🤖 AI Health Report</Text>
                            
                            <Text style={styles.modalLabel}>Risk Classification:</Text>
                            <Text style={[styles.riskValue, { color: getRiskColor(aiResult.risk_level) }]}>
                                {aiResult.risk_level} Risk
                            </Text>

                            <View style={styles.modalStatsRow}>
                                <Text style={styles.modalMetrics}>Mean: <Text style={styles.bold}>{aiResult.mean}</Text></Text>
                                <Text style={styles.modalMetrics}>Std Dev: <Text style={styles.bold}>{aiResult.standard_deviation}</Text></Text>
                            </View>

                            <Text style={styles.modalLabel}>Analysis:</Text>
                            <Text style={styles.modalBodyText}>{aiResult.explanation}</Text>

                            <Text style={styles.modalLabel}>Recommendation:</Text>
                            <Text style={[styles.modalBodyText, styles.recommendationBox]}>{aiResult.recommendation}</Text>

                            <Pressable style={styles.closeButton} onPress={() => setModalVisible(false)}>
                                <Text style={styles.closeButtonText}>Close Report</Text>
                            </Pressable>
                        </View>
                    </View>
                </Modal>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, padding: 15, backgroundColor: '#f8f9fa' },
    title: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 15, color: '#2c3e50' },
    inputSection: { flexDirection: 'row', marginBottom: 15 },
    input: { flex: 1, borderWidth: 1, borderColor: '#bdc3c7', borderRadius: 5, paddingHorizontal: 10, marginRight: 10, backgroundColor: '#fff' },
    statsPanel: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 15, borderLeftWidth: 4, borderLeftColor: '#3498db', elevation: 2 },
    chartPanel: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 15, elevation: 2 },
    sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#34495e', marginBottom: 10 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    statsText: { fontSize: 13, width: '48%', marginBottom: 6, color: '#555' },
    bold: { fontWeight: 'bold', color: '#2c3e50' },
    chartRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    chartValueText: { fontSize: 11, width: 30, fontWeight: 'bold', color: '#555' },
    chartBar: { height: 12, borderRadius: 3 },
    aiSection: { marginBottom: 15 },
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    listTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c3e50' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 5, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#bdc3c7' },
    rowLeft: { flex: 1 },
    readingText: { fontSize: 15, fontWeight: 'bold', color: '#2c3e50' },
    timeText: { fontSize: 10, color: '#95a5a6', marginTop: 2 },
    rowRight: { flexDirection: 'row', alignItems: 'center' },
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, marginRight: 12 },
    badgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
    deleteBtn: { padding: 4 },
    deleteText: { fontSize: 14 },
    
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#fff', borderRadius: 12, padding: 20, width: '100%', maxWidth: 360, elevation: 5 },
    modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#2c3e50', textAlign: 'center', marginBottom: 15 },
    modalLabel: { fontSize: 12, fontWeight: 'bold', color: '#7f8c8d', marginTop: 10, marginBottom: 2 },
    riskValue: { fontSize: 22, fontWeight: 'bold', textAlign: 'center', marginVertical: 5 },
    modalStatsRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 8, backgroundColor: '#f8f9fa', padding: 8, borderRadius: 6 },
    modalMetrics: { fontSize: 13, color: '#555' },
    modalBodyText: { fontSize: 13, color: '#34495e', lineHeight: 18 },
    recommendationBox: { backgroundColor: '#edf2f7', padding: 10, borderRadius: 6, marginTop: 4, fontStyle: 'italic' },
    closeButton: { backgroundColor: '#2c3e50', padding: 12, borderRadius: 6, marginTop: 20, alignItems: 'center' },
    closeButtonText: { color: '#fff', fontSize: 14, fontWeight: 'bold' }
});

export default DiabetesScreen;