import React, { useState, useRef } from 'react';
import { Upload, Check, FileText, Sparkles, X } from 'lucide-react';
import { SolarIcon } from './SolarIcon';

interface FileDropZoneProps {
  onFileUploaded: (file: { name: string; size: string; type: 'plan' | 'notes' }) => void;
  className?: string;
  title?: string;
  subtitle?: string;
}

export const FileDropZone: React.FC<FileDropZoneProps> = ({
  onFileUploaded,
  className = '',
  title = 'Перетащи свой учебный план или конспект сюда',
  subtitle = 'PDF, DOCX, TXT или изображения до 25 МБ',
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startUploadSimulation = (file: File) => {
    const isPlan = file.name.toLowerCase().includes('план') || file.name.toLowerCase().includes('plan');
    const type: 'plan' | 'notes' = isPlan ? 'plan' : 'notes';
    const sizeStr = file.size > 1024 * 1024 
      ? `${(file.size / (1024 * 1024)).toFixed(1)} МБ` 
      : `${Math.round(file.size / 1024)} КБ`;

    setUploadedFileName(file.name);
    setUploadProgress(0);

    // Realistic progressive upload simulation inspired by DesignBookmark
    let p = 0;
    const interval = setInterval(() => {
      p += 15;
      if (p >= 100) {
        p = 100;
        setUploadProgress(100);
        clearInterval(interval);
        setTimeout(() => {
          onFileUploaded({ name: file.name, size: sizeStr, type });
        }, 600);
      } else {
        setUploadProgress(p);
      }
    }, 120);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      startUploadSimulation(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      startUploadSimulation(e.target.files[0]);
    }
  };

  const resetUpload = (e: React.MouseEvent) => {
    e.stopPropagation();
    setUploadProgress(null);
    setUploadedFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // SVG Circular progress radius & circumference
  const radius = 30;
  const circ = 2 * Math.PI * radius;
  const strokeDashoffset = uploadProgress !== null ? circ - (uploadProgress / 100) * circ : circ;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      className={`relative w-full rounded-2xl border-2 border-dashed transition-all duration-300 p-6 flex flex-col items-center justify-center text-center cursor-pointer select-none ${
        isDragOver
          ? 'border-[#21A038] bg-[#EAF7EE] dark:bg-[#153422] scale-[1.01]'
          : uploadProgress === 100
          ? 'border-[#21A038] bg-[#EAF7EE]/60 dark:bg-[#162B1E]'
          : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] hover:border-gray-300 dark:hover:border-gray-600'
      } ${className}`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.txt,image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Core Circular Ring Upload Indicator */}
      <div className="relative w-16 h-16 flex items-center justify-center mb-3">
        {/* Animated Radial SVG Progress Ring */}
        <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 72 72">
          <circle
            cx="36"
            cy="36"
            r={radius}
            className="stroke-gray-100 dark:stroke-gray-800"
            strokeWidth="3.5"
            fill="none"
          />
          {uploadProgress !== null && (
            <circle
              cx="36"
              cy="36"
              r={radius}
              className="stroke-[#21A038] transition-all duration-150 ease-out"
              strokeWidth="3.5"
              fill="none"
              strokeDasharray={circ}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Center Icon / Percentage / Checkmark */}
        <div className="absolute inset-0 flex items-center justify-center">
          {uploadProgress === null ? (
            <div className={`p-2.5 rounded-full transition-transform ${isDragOver ? 'scale-110 text-[#21A038]' : 'text-gray-400'}`}>
              <SolarIcon name="cloud-upload-bold" className="w-6 h-6 text-[#21A038]" />
            </div>
          ) : uploadProgress < 100 ? (
            <span className="font-mono font-bold text-xs text-gray-800 dark:text-gray-100">
              {uploadProgress}%
            </span>
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#21A038] text-white flex items-center justify-center animate-in zoom-in-75 duration-200 shadow-sm">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          )}
        </div>
      </div>

      {/* Upload Status Labels */}
      {uploadProgress === null ? (
        <div className="space-y-1">
          <h4 className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-white">
            {title}
          </h4>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            {subtitle}
          </p>
        </div>
      ) : uploadProgress < 100 ? (
        <div className="space-y-0.5">
          <h4 className="font-semibold text-xs text-gray-900 dark:text-white truncate max-w-xs">
            Загрузка {uploadedFileName}...
          </h4>
          <p className="text-[11px] text-[#21A038] font-medium animate-pulse">
            ИИ анализирует структуру тем и конспекта
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 justify-center">
            <Check className="w-3.5 h-3.5 text-[#21A038]" />
            <h4 className="font-bold text-xs text-[#12461D] dark:text-[#8FE0A5]">
              Материалы успешно загружены!
            </h4>
          </div>
          <p className="text-[11px] text-gray-600 dark:text-gray-300">
            {uploadedFileName} интегрирован в персональный план обучения
          </p>
          <button
            type="button"
            onClick={resetUpload}
            className="text-[10px] text-gray-400 hover:text-rose-500 underline mt-1 cursor-pointer"
          >
            Загрузить другой файл
          </button>
        </div>
      )}
    </div>
  );
};
