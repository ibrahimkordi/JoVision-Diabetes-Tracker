import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const TIRProgressBar = ({ lowPercent, targetPercent, highPercent }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Time in Range (TIR)</Text>
      
      {/* شريط الألوان */}
      <View style={styles.barContainer}>
        <View style={[styles.segment, { backgroundColor: '#FF4D4D', flex: lowPercent }]} />
        <View style={[styles.segment, { backgroundColor: '#4CAF50', flex: targetPercent }]} />
        <View style={[styles.segment, { backgroundColor: '#FFC107', flex: highPercent }]} />
      </View>

      {/* تفاصيل النسب */}
      <View style={styles.labelsContainer}>
        <View style={styles.labelBox}>
          <View style={[styles.dot, { backgroundColor: '#FF4D4D' }]} />
          <Text style={styles.labelText}>Low ({lowPercent}%)</Text>
        </View>
        <View style={styles.labelBox}>
          <View style={[styles.dot, { backgroundColor: '#4CAF50' }]} />
          <Text style={styles.labelText}>Target ({targetPercent}%)</Text>
        </View>
        <View style={styles.labelBox}>
          <View style={[styles.dot, { backgroundColor: '#FFC107' }]} />
          <Text style={styles.labelText}>High ({highPercent}%)</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 15,
    backgroundColor: '#fff',
    borderRadius: 10,
    marginVertical: 10,
    elevation: 3, // ظل خفيف للأندرويد
    shadowColor: '#000', // ظل للآيفون
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  barContainer: {
    flexDirection: 'row',
    height: 25,
    borderRadius: 12.5,
    overflow: 'hidden', // عشان الحواف تضل دائرية
  },
  segment: {
    height: '100%',
  },
  labelsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  labelBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 5,
  },
  labelText: {
    fontSize: 12,
    color: '#555',
    fontWeight: '600',
  },
});

export default TIRProgressBar;