import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, Pressable, Alert, Modal, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { validateReading, getBadgeStyle } from './diabetesUtils';

const STORAGE_KEY = '@diabetes_readings';

const DiabetesScreen = () => {
    const [readings, setReadings] = useState([]);
    const [inputValue, setInputValue] = useState('');
    
    // حالات الـ Stage III (الـ Loading والـ Modal والبيانات المستلمة)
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
            if (jsonValue != null) setReadings(JSON.parse(jsonValue));
        } catch (e) { console.error(e); }
    };

    function handleSubmit() {
        if (!validateReading(inputValue)) {
            Alert.alert("Invalid Input", "Please enter a valid number between 20 and 600 mg/dL.");
            return;
        }
        const newEntry = {
            id: new Date().getTime().toString(),
            value: parseFloat(inputValue),
            timestamp: new Date().toLocaleString()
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

    // === دالة استدعاء سيرفر الـ Python Flask والذكاء الاصطناعي (Stage III) ===
    const fetchAIAssessment = async () => {
        if (readings.length === 0) {
            Alert.alert("No Data", "Please log at least one blood sugar reading before requesting an AI assessment.");
            return;
        }

        setLoading(true);
        try {
            // استخراج القيم الرقمية فقط وإرسالها كـ مصفوفة أرقام
            const rawValues = readings.map(r => r.value);

            // تذكر تغيير الـ IP إلى الآي بي الخاص بجهازك إذا فحصت من الهاتف الخلوي
            const response = await fetch('http://10.0.2.2:5000/assess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ readings: rawValues })
            });

            const result = await response.getJson ? await response.getJson() : await response.json();

            if (response.status === 200) {
                setAiResult(result);
                setModalVisible(true); // فتح صندوق تقرير المخاطر
            } else {
                Alert.alert("API Error", result.error || "Failed to process data.");
            }
        } catch (error) {
            Alert.alert("Connection Failed", "Could not reach the AI Server. Make sure app.py is running.");
        } finally {
            setLoading(false);
        }
    };

    // حسابات الإحصائيات الفورية للـ UI
    const total = readings.length;
    const values = readings.map(r => r.value);
    const highest = total > 0 ? Math.max(...values) : 0;
    const lowest = total > 0 ? Math.min(...values) : 0;
    const sum = values.reduce((acc, curr) => acc + curr, 0);
    const average = total > 0 ? (sum / total).toFixed(1) : 0;

    const highCount = readings.filter(r => r.value > 180).length;
    const lowCount = readings.filter(r => r.value < 70).length;
    const normalPercentage = total > 0 ? (((readings.length - highCount - lowCount) / total) * 100).toFixed(0) : 0;

    const last7Readings = readings.slice(0, 7);
    const maxInLast7 = last7Readings.length > 0 ? Math.max(...last7Readings.map(r => r.value)) : 1;

    // تحديد لون نص مستوى المخاطر داخل الـ Modal
    const getRiskColor = (risk) => {
        if (risk === 'High') return '#e74c3c';
        if (risk === 'Moderate') return '#e67e22';
        return '#2ecc71';
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Diabetes Tracker & Stats</Text>

            {/* حقل الإدخال */}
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

            {/* لوحة الإحصائيات */}
            <View style={styles.statsPanel}>
                <Text style={styles.sectionTitle}>📊 Lifetime Statistics</Text>
                <View style={styles.statsGrid}>
                    <Text style={styles.statsText}>Highest: <Text style={styles.bold}>{highest}</Text></Text>
                    <Text style={styles.statsText}>Lowest: <Text style={styles.bold}>{lowest}</Text></Text>
                    <Text style={styles.statsText}>High Count: <Text style={[styles.bold, {color: '#e74c3c'}]}>{highCount}</Text></Text>
                    <Text style={styles.statsText}>Low Count: <Text style={[styles.bold, {color: '#e67e22'}]}>{lowCount}</Text></Text>
                    <Text style={styles.statsText}>Normal %: <Text style={[styles.bold, {color: '#2ecc71'}]}>{normalPercentage}%</Text></Text>
                </View>
            </View>

            {/* الرسم البياني لآخر 7 قراءات */}
            {last7Readings.length > 0 && (
                <View style={styles.chartPanel}>
                    <Text style={styles.sectionTitle}>📈 Glucose Trends (Last 7 Entries)</Text>
                    {last7Readings.map((item) => {
                        const badge = getBadgeStyle(item.value);
                        const barWidth = `${(item.value / maxInLast7) * 75}%`;
                        return (
                            <View key={item.id} style={styles.chartRow}>
                                <Text style={styles.chartValueText}>{item.value}</Text>
                                <View style={[styles.chartBar, { width: barWidth, backgroundColor: badge.color }]} />
                            </View>
                        );
                    })}
                </View>
            )}

            {/* زر استدعاء الذكاء الاصطناعي والـ Loader */}
            <View style={styles.aiSection}>
                {loading ? (
                    <ActivityIndicator size="large" color="#9b59b6" />
                ) : (
                    <Button title="🤖 Get AI Risk Assessment" onPress={fetchAIAssessment} color="#9b59b6" />
                )}
            </View>

            <View style={styles.listHeader}>
                <Text style={styles.listTitle}>History (Total: {total}, Avg: {average})</Text>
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

            {/* === نافذة التقرير المنبثقة التفاعلية (AI Assessment Modal) === */}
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
    statsPanel: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 15, elevation: 2 },
    chartPanel: { backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 15, elevation: 2 },
    sectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#34495e', marginBottom: 8 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    statsText: { fontSize: 12, width: '45%', marginBottom: 4, color: '#555' },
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
    
    // تصميم الـ Modal والـ Overlay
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