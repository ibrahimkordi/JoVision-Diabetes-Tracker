import React, { useState, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View, TextInput, Button, FlatList, Alert, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import RNHTMLtoPDF from 'react-native-html-to-pdf';
import Share from 'react-native-share';
import { LineChart } from "react-native-chart-kit";
import { validateReading } from './diabetesUtils';
import TIRProgressBar from './TIRProgressBar';

Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const STORAGE_KEY = '@diabetes_readings';
const screenWidth = Dimensions.get("window").width - 40;

const DiabetesScreen = () => {
    const [readings, setReadings] = useState([]);
    const [inputValue, setInputValue] = useState('');

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
        if (jsonValue != null) setReadings(JSON.parse(jsonValue));
    };

    const saveData = async (data) => {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    };

    const handleSubmit = () => {
        if (!validateReading(inputValue)) { Alert.alert("Error", "Invalid value"); return; }
        const newEntry = { id: Date.now().toString(), value: parseFloat(inputValue), timestamp: new Date().toLocaleString() };
        const updated = [newEntry, ...readings];
        setReadings(updated);
        saveData(updated);
        setInputValue('');
    };

    const scheduleDailyReminder = async () => {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') { Alert.alert("Permission Required"); return; }
        await Notifications.scheduleNotificationAsync({
            content: { title: "Diabetes Check-up 🩺", body: "It's time to log your reading!" },
            trigger: { seconds: 60 * 60 * 24, repeats: true },
        });
        Alert.alert("Reminder Set", "Daily reminder activated!");
    };

    const generatePDF = async () => {
        const html = `<h1>Clinical Report</h1><table><tr><th>Time</th><th>Value</th></tr>${readings.map(r => `<tr><td>${r.timestamp}</td><td>${r.value}</td></tr>`).join('')}</table>`;
        const file = await RNHTMLtoPDF.convert({ html, fileName: 'Report', directory: 'Documents' });
        await Share.open({ url: `file://${file.filePath}` });
    };

    const stats = useMemo(() => {
        const total = readings.length;
        if (total === 0) return { lowTIR: 0, targetTIR: 0, highTIR: 0 };
        return {
            lowTIR: ((readings.filter(r => r.value < 70).length / total) * 100).toFixed(1),
            targetTIR: ((readings.filter(r => r.value >= 70 && r.value <= 180).length / total) * 100).toFixed(1),
            highTIR: ((readings.filter(r => r.value > 180).length / total) * 100).toFixed(1)
        };
    }, [readings]);

    const chartData = {
        labels: readings.slice(0, 5).map((_, i) => i + 1),
        datasets: [{ data: readings.slice(0, 5).map(r => r.value).reverse() }]
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Diabetes Tracker</Text>
            <TextInput style={styles.input} placeholder="mg/dL" keyboardType="numeric" value={inputValue} onChangeText={setInputValue} />
            <Button title="Submit" onPress={handleSubmit} />
            
            {readings.length > 0 && (
                <>
                    <TIRProgressBar lowPercent={parseFloat(stats.lowTIR)} targetPercent={parseFloat(stats.targetTIR)} highPercent={parseFloat(stats.highTIR)} />
                    <LineChart
                        data={chartData} width={screenWidth} height={200}
                        chartConfig={{ backgroundColor: "#fff", backgroundGradientFrom: "#3498db", backgroundGradientTo: "#2980b9", color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})` }}
                        style={{ marginVertical: 10, borderRadius: 10 }}
                    />
                </>
            )}
            
            <View style={styles.buttonRow}>
                <Button title="📄 Export PDF" onPress={generatePDF} color="#27ae60" />
                <Button title="⏰ Daily Reminder" onPress={scheduleDailyReminder} color="#e67e22" />
            </View>

            <FlatList data={readings} keyExtractor={item => item.id} renderItem={({ item }) => (
                <View style={styles.row}><Text>{item.value} mg/dL</Text><Text>{item.timestamp}</Text></View>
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