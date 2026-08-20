import React, { useRef } from 'react';
import { Camera, ImagePlus } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

// زر مزدوج لإضافة الصور: "التقاط بالكاميرا" يفتح الكاميرا مباشرة (capture)،
// و"اختيار من المعرض" يفتح معرض الصور المخزّنة على الجهاز (بدون capture).
const ImagePicker = ({ onFiles, uploading = false, className = '' }) => {
  const { t } = useLanguage();
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const handleChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) onFiles(files);
    e.target.value = '';
  };

  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      <button
        type="button"
        disabled={uploading}
        onClick={() => cameraInputRef.current?.click()}
        className="btn-secondary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <Camera className="w-4 h-4" />
        {uploading ? t('uploadingPhoto') : t('takePhoto')}
      </button>
      <button
        type="button"
        disabled={uploading}
        onClick={() => galleryInputRef.current?.click()}
        className="btn-secondary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <ImagePlus className="w-4 h-4" />
        {uploading ? t('uploadingPhoto') : t('chooseFromGallery')}
      </button>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        disabled={uploading}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleChange}
        disabled={uploading}
        className="hidden"
      />
    </div>
  );
};

export default ImagePicker;
