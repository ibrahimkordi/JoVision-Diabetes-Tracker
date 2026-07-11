import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, Pressable, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { validateReading, getBadgeStyle } from './diabetesUtils';

const STORAGE_KEY = '@diabetes_readings';

const DiabetesScreen = () => {
    const [readings, setReadings] = useState([]);
    const [inputValue, setInputValue] = useState('');

    // 1. تحميل البيانات من AsyncStorage عند إقلاع التطبيق (Mount)
    useEffect(() => {
        loadData();
    }, []);

    // 2. دالة حفظ البيانات تلقائياً في AsyncStorage
    const saveData = async (updatedReadings) => {
        try {
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedReadings));
            
            // دالة طباعة ذكية في التيرمينال لترى البيانات فوراً كـ جدول وإحصائيات!
            console.log("\n📊 === LIVE TERMINAL MONITOR (Stage II) ===");
            console.log(`Total Readings: ${updatedReadings.length}`);
            if (updatedReadings.length > 0) {
                console.log(`Latest Reading: ${updatedReadings[0].value} mg/dL`);
                console.log("Last 7 Readings Chart Values:", updatedReadings.slice(0, 7).map(r => `${r.value}mg/dL`));
            }
            console.log("===========================================\n");
        } catch (e) {
            console.error("Failed to save data to storage", e);
        }
    };

    const loadData = async () => {
        try {
            const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
            if (jsonValue != null) {
                setReadings(JSON.parse(jsonValue));
            }
        } catch (e) {
            console.error("Failed to load data from storage", e);
        }
    };

    // معالجة زر الإرسال الحجمي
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

    // معالجة زر الحذف المفرد
    function handleDelete(id) {
        const updated = readings.filter(item => item.id !== id);
        setReadings(updated);
        saveData(updated);
    }

    // معالجة مسح كافة البيانات بعد التأكيد بـ Alert (Clear All)
    function handleClearAll() {
        Alert.alert(
            "Clear All Data",
            "Are you sure you want to permanently delete all readings?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete Everything", 
                    style: "destructive",
                    onPress: async () => {
                        setReadings([]);
                        await AsyncStorage.removeItem(STORAGE_KEY);
                        console.log("🧹 All storage cleared!");
                    }
                }
            ]
        );
    }

    // === حسابات لوحة الإحصائيات المتقدمة (Statistics Panel) ===
    const total = readings.length;
    const values = readings.map(r => r.value);
    
    const highest = total > 0 ? Math.max(...values) : 0;
    const lowest = total > 0 ? Math.min(...values) : 0;
    const sum = values.reduce((acc, curr) => acc + curr, 0);
    const average = total > 0 ? (sum / total).toFixed(1) : 0;

    const highCount = readings.filter(r => r.value > 180).length;
    const lowCount = readings.filter(r => r.value < 70).length;
    const normalCount = readings.filter(r => r.value >= 70 && r.value <= 180).length;
    const normalPercentage = total > 0 ? ((normalCount / total) * 100).toFixed(0) : 0;

    // تجهيز قراءات شريط الرسم البياني المخصص (آخر 7 قراءات)
    const last7Readings = readings.slice(0, 7);
    const maxInLast7 = last7Readings.length > 0 ? Math.max(...last7Readings.map(r => r.value)) : 1;

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Diabetes Tracker & Stats</Text>

            {/* الإدخال */}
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

            {/* لوحة الإحصائيات المتقدمة (Statistics Panel) */}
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

            {/* الرسم البياني الأفقي المخصص (Custom Horizontal Bar Chart) */}
            {last7Readings.length > 0 && (
                <View style={styles.chartPanel}>
                    <Text style={styles.sectionTitle}>📈 Glucose Trends (Last 7 Entries)</Text>
                    {last7Readings.map((item) => {
                        const badge = getBadgeStyle(item.value);
                        // حساب نسبة عرض البار بالنسبة للقيمة القصوى (مجموع العرض المتاح هو 75%)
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

            {/* لوحة التحكم والـ FlatList */}
            <View style={styles.listHeader}>
                <Text style={styles.listTitle}>History (Total: {total}, Avg: {average})</Text>
                {total > 0 && <Button title="Clear All" onPress={handleClearAll} color="#c0392b" />}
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
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 5 },
    listTitle: { fontSize: 14, fontWeight: 'bold', color: '#2c3e50' },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 5, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#bdc3c7' },
    rowLeft: { flex: 1 },
    readingText: { fontSize: 15, fontWeight: 'bold', color: '#2c3e50' },
    timeText: { fontSize: 10, color: '#95a5a6', marginTop: 2 },
    rowRight: { flexDirection: 'row', alignItems: 'center' },
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, marginRight: 12 },
    badgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
    deleteBtn: { padding: 4 },
    deleteText: { fontSize: 14 }
});

export default DiabetesScreen;