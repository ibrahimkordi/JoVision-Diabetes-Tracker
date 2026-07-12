from flask import Flask, request, jsonify
import numpy as np

app = Flask(__name__)

# دالة توليد الشرح الطبي بناءً على الحالة
def generate_explanation(risk, mean, cv, tir, trend):
    if risk == "High":
        return f"Critical variance detected (CV: {cv}%). Blood glucose is highly unstable. Current trend is {trend}."
    elif risk == "Moderate":
        return f"Suboptimal control. Time-in-Range is {tir}%, which is below the clinical 70% target. Trend is {trend}."
    else:
        return f"Excellent control! Time-in-Range is {tir}% with stable variance (CV: {cv}%)."

# دالة توليد التوصيات الطبية
def get_recommendation(risk, pct_severe, pct_low):
    if pct_severe > 10:
        return "Severe hyperglycemia detected (>250 mg/dL). Please check ketones and consult your healthcare provider."
    if pct_low > 15:
        return "Frequent hypoglycemia detected (<70 mg/dL). Consider reviewing your fasting periods or activity levels."
    if risk == "Moderate":
        return "Consider adjusting meal routines or reviewing carb intake to improve your Time-in-Range."
    return "Keep up the good work! Maintain your current healthy routine."

@app.route('/assess', methods=['POST'])
def assess_risk():
    try:
        data = request.get_json()
        if not data or 'readings' not in data or len(data['readings']) == 0:
            return jsonify({"error": "No readings provided."}), 400

        # استلام القراءات (الترتيب من التطبيق يأتي من الأحدث للأقدم، نعكسها لتصبح ترتيب زمني صحيح)
        readings = data['readings']
        chronological_readings = list(reversed(readings))
        
        # الحسابات الإحصائية
        mean = np.mean(chronological_readings)
        std = np.std(chronological_readings)
        cv = (std / mean) * 100 if mean > 0 else 0
        
        # حساب Time-in-Range (70-180 mg/dL)
        tir = sum(1 for r in chronological_readings if 70 <= r <= 180) / len(chronological_readings) * 100
        
        # تحديد الاتجاه (Trend) لآخر 3 قراءات
        if len(chronological_readings) >= 3:
            trend = "rising" if chronological_readings[-1] > chronological_readings[-3] else "falling"
        else:
            trend = "stable"
        
        # حساب نسب الخطر
        pct_high = sum(1 for r in chronological_readings if r > 180) / len(chronological_readings) * 100
        pct_severe = sum(1 for r in chronological_readings if r > 250) / len(chronological_readings) * 100
        pct_low = sum(1 for r in chronological_readings if r < 70) / len(chronological_readings) * 100
        
        # خوارزمية تصنيف المخاطر المتقدمة (Stage III Enhanced Algorithm)
        if pct_severe > 10 or pct_low > 15 or cv > 40:
            risk = "High"
        elif pct_high > 20 or cv > 30 or tir < 60:
            risk = "Moderate"
        else:
            risk = "Low"
            
        explanation = generate_explanation(risk, round(mean, 1), round(cv, 1), round(tir, 1), trend)
        recommendation = get_recommendation(risk, pct_severe, pct_low)

        # إرسال التقرير الشامل للتطبيق
        return jsonify({
            "risk_level": risk,
            "mean": round(mean, 1),
            "standard_deviation": round(std, 1),
            "cv": round(cv, 1),
            "tir": round(tir, 1),
            "trend": trend,
            "explanation": explanation,
            "recommendation": recommendation
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)