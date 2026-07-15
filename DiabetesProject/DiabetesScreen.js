import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, Pressable, Alert, Modal, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNHTMLtoPDF from 'react-native-html-to-pdf';
import Share from 'react-native-share';
import { validateReading, getBadgeStyle } from './diabetesUtils';
import TIRProgressBar from './TIRProgressBar';

const STORAGE_KEY = '@diabetes_readings';
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

const DiabetesScreen = () => {
    const [readings, setReadings] = useState([]);
    const [inputValue, setInputValue] = useState('');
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
                const filteredReadings = parsed.filter(item => (now - (item.createdAt || 0)) <= NINETY_DAYS_MS);
                setReadings(filteredReadings);
            }
        } catch (e) { console.error(e); }
    };

    const handleSubmit = () => {
        if (!validateReading(inputValue)) {
            Alert.alert("Invalid Input", "Please enter a valid number (20-600).");
            return;
        }
        const newEntry = {
            id: Date.now().toString(),
            value: parseFloat(inputValue),
            timestamp: new Date().toLocaleString(),
            createdAt: Date.now()
        };
        const updated = [newEntry, ...readings];
        setReadings(updated);
        saveData(updated);
        setInputValue('');
    };

    const generatePDF = async () => {
        const htmlContent = `
            <h1>Diabetes Clinical Report</h1>
            <p>Generated on: ${new Date().toLocaleString()}</p>
            <table border="1" style="width:100%; border-collapse: collapse;">
                <tr><th>Time</th><th>Reading (mg/dL)</th></tr>
                ${readings.map(r => `<tr><td>${r.timestamp}</td><td>${r.value}</td></tr>`).join('')}
            </table>
        `;
        try {
            const file = await RNHTMLtoPDF.convert({ html: htmlContent, fileName: 'Diabetes_Report', directory: 'Documents' });
            await Share.open({ url: `file://${file.filePath}` });
        } catch (error) { Alert.alert("Error", "Could not generate report."); }
    };

    const fetchAIAssessment = async () => {
        if (readings.length === 0) return;
        setLoading(true);
        try {
            const response = await fetch('http://10.0.2.2:5000/assess', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ readings: readings.map(r => r.value) })
            });
            const result = await response.json();
            setAiResult(result);
            setModalVisible(true);
        } catch (error) { Alert.alert("Connection Failed"); }
        finally { setLoading(false); }
    };

    const stats = useMemo(() => {
        const total = readings.length;
        if (total === 0) return { average: 0, lowTIR: 0, targetTIR: 0, highTIR: 0 };
        const lowCount = readings.filter(r => r.value < 70).length;
        const targetCount = readings.filter(r => r.value >= 70 && r.value <= 180).length;
        const highCount = readings.filter(r => r.value > 180).length;
        return {
            average: (readings.reduce((a, b) => a + b.value, 0) / total).toFixed(1),
            lowTIR: ((lowCount / total) * 100).toFixed(1),
            targetTIR: ((targetCount / total) * 100).toFixed(1),
            highTIR: ((highCount / total) * 100).toFixed(1)
        };
    }, [readings]);

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Diabetes Tracker</Text>
            <TextInput style={styles.input} placeholder="mg/dL" keyboardType="numeric" value={inputValue} onChangeText={setInputValue} />
            <Button title="Submit" onPress={handleSubmit} />
            
            {readings.length > 0 && <TIRProgressBar lowPercent={stats.lowTIR} targetPercent={stats.targetTIR} highPercent={stats.highTIR} />}
            
            <View style={styles.buttonRow}>
                <Button title="🤖 AI Assessment" onPress={fetchAIAssessment} color="#9b59b6" />
                <Button title="📄 Export PDF" onPress={generatePDF} color="#27ae60" />
            </View>

            <FlatList data={readings} keyExtractor={item => item.id} renderItem={({ item }) => (
                <View style={styles.row}>
                    <Text>{item.value} mg/dL</Text>
                    <Text>{item.timestamp}</Text>
                </View>
            )} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: '#f8f9fa' },
    title: { fontSize: 20, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
    input: { borderWidth: 1, padding: 10, marginBottom: 10, backgroundColor: '#fff' },
    buttonRow: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 10 },
    row: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, backgroundColor: '#fff', marginVertical: 5 }
});

export default DiabetesScreen;