import React from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';
import DiabetesScreen from './DiabetesProject/DiabetesScreen';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <DiabetesScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' }
});