export const validateOpticalPower = (value) => {
  const numValue = parseFloat(value);
  
  if (isNaN(numValue)) {
    return {
      isValid: false,
      status: 'error',
      message: 'Please enter a valid numeric value',
      level: null
    };
  }

  let status, message, level;

  // كانت هناك فجوة بين -25 و -26 (مثلاً -25.5) لا تقع في أي نطاق
  // فتُصنَّف افتراضيًا "critical" بالخطأ. تم استخدام > بدل >= بين
  // النطاقين ليتطابق مع منطق PowerMeter.jsx تمامًا ولا تبقى فجوة.
  if (numValue >= -25 && numValue <= -14) {
    status = 'success';
    message = 'Signal is excellent';
    level = 'excellent';
  } else if (numValue >= -28 && numValue < -25) {
    status = 'warning';
    message = 'Signal is weak';
    level = 'warning';
  } else if (numValue < -28) {
    status = 'error';
    message = 'Signal is unacceptable';
    level = 'critical';
  } else {
    // قيم أعلى من -14 (إشارة قوية جدًا/غير طبيعية) - تُعامل كممتازة
    // لتطابق سلوك PowerMeter.jsx
    status = 'success';
    message = 'Signal is excellent';
    level = 'excellent';
  }

  return { isValid: true, status, message, level, value: numValue };
};

export const validateSerialNumber = (serial) => {
  // تنسيق: SN-XXXX-XXXX
  const regex = /^SN-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  return regex.test(serial);
};

export const validatePhoneNumber = (phone) => {
  // أرقام سعودية
  const regex = /^(05|5)(5|0|3|6|4|9|1|8|7)([0-9]{7})$/;
  return regex.test(phone.replace(/\s/g, ''));
};

export const validateWorkOrderId = (id) => {
  const regex = /^WO-\d{4}-\d{3}$/;
  return regex.test(id);
};
