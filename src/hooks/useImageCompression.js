import { useCallback } from 'react';

export const useImageCompression = () => {
  const compressImage = useCallback((file, options = {}) => {
    const {
      maxWidth = 800,
      maxHeight = 800,
      quality = 0.7,
      outputType = 'image/jpeg'
    } = options;

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        const img = new Image();
        
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          
          // حساب الأبعاد الجديدة مع الحفاظ على النسبة
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          
          canvas.width = width;
          canvas.height = height;
          
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Canvas to Blob conversion failed'));
              }
            },
            outputType,
            quality
          );
        };
        
        img.onerror = () => reject(new Error('Image loading failed'));
        img.src = e.target.result;
      };
      
      reader.onerror = () => reject(new Error('File reading failed'));
      reader.readAsDataURL(file);
    });
  }, []);

  const fileToBase64 = useCallback((file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('File reading failed'));
      reader.readAsDataURL(file);
    });
  }, []);

  const compressAndConvertToBase64 = useCallback(async (file, options = {}) => {
    try {
      const compressedBlob = await compressImage(file, options);
      const compressedFile = new File([compressedBlob], file.name, {
        type: options.outputType || 'image/jpeg'
      });
      return await fileToBase64(compressedFile);
    } catch (error) {
      console.error('Image compression failed:', error);
      throw error;
    }
  }, [compressImage, fileToBase64]);

  return {
    compressImage,
    fileToBase64,
    compressAndConvertToBase64
  };
};