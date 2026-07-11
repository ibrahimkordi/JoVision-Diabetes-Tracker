// 1. دالة التحقق من صحة رقم القراءة (بين 20 و 600)
export function validateReading(value) {
    const num = parseFloat(value);
    return !isNaN(num) && num >= 20 && num <= 600;
}

// 2. دالة إرجاع الألوان وتصميم الـ Badge بناءً على قيمة القراءة
export function getBadgeStyle(value) {
    const num = parseFloat(value);
    if (num > 180) {
        return { label: 'High', color: '#e74c3c' };   // أحمر للقراءات العالية
    } else if (num >= 70 && num <= 180) {
        return { label: 'Normal', color: '#2ecc71' }; // أخضر للقراءات الطبيعية
    } else {
        return { label: 'Low', color: '#e67e22' };    // برتقالي للقراءات المنخفضة
    }
}

// 3. دالة حساب الإحصائيات الفورية (reactive summary) للمصفوفة
export function calculateSummary(readingsArray) {
    if (readingsArray.length === 0) {
        return { total: 0, average: 0, mostRecent: 'N/A' };
    }
    const total = readingsArray.length;
    const sum = readingsArray.reduce((acc, curr) => acc + curr.value, 0);
    const average = (sum / total).toFixed(1);
    const mostRecent = readingsArray[0].value; // بما أن المصفوفة مرتبة تنازلياً، الأول هو الأحدث
    
    return { total, average, mostRecent };
}