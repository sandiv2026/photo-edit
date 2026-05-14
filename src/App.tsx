/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback } from 'react';
import { 
  Upload, 
  Download, 
  X, 
  Type, 
  Palette, 
  Settings2, 
  Loader2, 
  Sparkles,
  ImageIcon,
  RotateCcw,
  Scissors
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Cropper, { Area, Point } from 'react-easy-crop';
import { saveAs } from 'file-saver';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const COLORS = [
  { name: 'White', value: '#FFFFFF' },
  { name: 'Black', value: '#000000' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Green', value: '#10B981' },
  { name: 'Yellow', value: '#F59E0B' },
  { name: 'Purple', value: '#8B5CF6' },
  { name: 'Pink', value: '#EC4899' },
  { name: 'Gray', value: '#6B7280' },
  { name: 'Brown', value: '#78350F' },
];

interface TextLineConfig {
  text: string;
  textColor: string;
  bgColor: string;
  fontSize: number;
  strokeColor: string;
  strokeWidth: number;
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [line1, setLine1] = useState<TextLineConfig>({
    text: 'Line 1',
    textColor: '#FFFFFF',
    bgColor: '#000000',
    fontSize: 40,
    strokeColor: '#000000',
    strokeWidth: 0,
  });

  const [line2, setLine2] = useState<TextLineConfig>({
    text: 'Line 2',
    textColor: '#FFFFFF',
    bgColor: '#000000',
    fontSize: 40,
    strokeColor: '#000000',
    strokeWidth: 0,
  });

  const onCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const reader = new FileReader();
      reader.addEventListener('load', () => setImage(reader.result as string));
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const createImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener('load', () => resolve(image));
      image.addEventListener('error', (error) => reject(error));
      image.setAttribute('crossOrigin', 'anonymous');
      image.src = url;
    });

  const getCroppedImg = async (
    imageSrc: string,
    pixelCrop: Area,
    l1: TextLineConfig,
    l2: TextLineConfig
  ): Promise<Blob | null> => {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    // Target size 1080x1080
    canvas.width = 1080;
    canvas.height = 1080;

    // Fill background (white by default, or transparent if needed)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1080, 1080);

    // Calculate source and destination rectangles to handle zooming out (pixelCrop outside image bounds)
    const { x, y, width, height } = pixelCrop;
    const scaleX = 1080 / width;
    const scaleY = 1080 / height;

    // Source intersection with image
    const sx = Math.max(0, x);
    const sy = Math.max(0, y);
    const sWidth = Math.min(image.width - sx, width - (sx - x));
    const sHeight = Math.min(image.height - sy, height - (sy - y));

    // Destination mapping
    const dx = (sx - x) * scaleX;
    const dy = (sy - y) * scaleY;
    const dWidth = sWidth * scaleX;
    const dHeight = sHeight * scaleY;

    if (sWidth > 0 && sHeight > 0) {
      ctx.drawImage(image, sx, sy, sWidth, sHeight, dx, dy, dWidth, dHeight);
    }

    // Draw Text Overlays
    const drawTextLine = (config: TextLineConfig, yOffset: number) => {
      if (!config.text) return;

      const fontSize = (config.fontSize / 1000) * 1080;
      ctx.font = `bold ${fontSize}px sans-serif`;
      
      const paddingX = fontSize * 0.4;
      const paddingY = fontSize * 0.2;
      const textWidth = ctx.measureText(config.text).width;
      const rectWidth = textWidth + paddingX * 2;
      const rectHeight = fontSize + paddingY * 2;
      
      const startX = 1080 - 40 - rectWidth; // Right padding
      const startY = 40 + yOffset;

      // Draw Background
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = config.bgColor;
      // Rounded rect
      const radius = 8;
      ctx.beginPath();
      ctx.moveTo(startX + radius, startY);
      ctx.lineTo(startX + rectWidth - radius, startY);
      ctx.quadraticCurveTo(startX + rectWidth, startY, startX + rectWidth, startY + radius);
      ctx.lineTo(startX + rectWidth, startY + rectHeight - radius);
      ctx.quadraticCurveTo(startX + rectWidth, startY + rectHeight, startX + rectWidth - radius, startY + rectHeight);
      ctx.lineTo(startX + radius, startY + rectHeight);
      ctx.quadraticCurveTo(startX, startY + rectHeight, startX, startY + rectHeight - radius);
      ctx.lineTo(startX, startY + radius);
      ctx.quadraticCurveTo(startX, startY, startX + radius, startY);
      ctx.closePath();
      ctx.fill();

      // Draw Text
      ctx.globalAlpha = 1.0;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      if (config.strokeWidth > 0) {
        ctx.strokeStyle = config.strokeColor;
        ctx.lineWidth = (config.strokeWidth / 100) * fontSize;
        ctx.lineJoin = 'round';
        ctx.strokeText(config.text, startX + paddingX, startY + paddingY);
      }

      ctx.fillStyle = config.textColor;
      ctx.fillText(config.text, startX + paddingX, startY + paddingY);
    };

    drawTextLine(l1, 0);
    const l1Height = (l1.fontSize / 1000) * 1080 + (l1.fontSize / 1000) * 1080 * 0.4;
    drawTextLine(l2, l1.text ? l1Height + 10 : 0);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
    });
  };

  const handleExport = async () => {
    if (!image || !croppedAreaPixels) return;
    setIsProcessing(true);
    try {
      const blob = await getCroppedImg(image, croppedAreaPixels, line1, line2);
      if (blob) {
        saveAs(blob, 'square_crop.jpg');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  const ColorPicker = ({ 
    label, 
    value, 
    onChange 
  }: { 
    label: string; 
    value: string; 
    onChange: (color: string) => void 
  }) => (
    <div className="space-y-1">
      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {COLORS.map((c) => (
          <button
            key={c.name}
            onClick={() => onChange(c.value)}
            className={cn(
              "w-5 h-5 rounded-full border transition-all",
              value === c.value ? "border-black scale-110 ring-2 ring-black/5" : "border-gray-200"
            )}
            style={{ backgroundColor: c.value }}
          />
        ))}
      </div>
    </div>
  );

  const ControlSection = ({ 
    title, 
    config, 
    onChange 
  }: { 
    title: string; 
    config: TextLineConfig; 
    onChange: (newConfig: TextLineConfig) => void 
  }) => (
    <div className="space-y-4 py-4 border-b border-gray-100 last:border-0">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-black text-gray-800 uppercase tracking-widest">{title}</h3>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-gray-400 uppercase">Size</span>
            <input 
              type="range" 
              min="20" 
              max="100" 
              value={config.fontSize} 
              onChange={(e) => onChange({ ...config, fontSize: parseInt(e.target.value) })}
              className="w-24 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-black"
            />
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-6">
        <ColorPicker 
          label="Text Color" 
          value={config.textColor} 
          onChange={(c) => onChange({ ...config, textColor: c })} 
        />
        <ColorPicker 
          label="BG Color" 
          value={config.bgColor} 
          onChange={(c) => onChange({ ...config, bgColor: c })} 
        />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <ColorPicker 
          label="Stroke Color" 
          value={config.strokeColor} 
          onChange={(c) => onChange({ ...config, strokeColor: c })} 
        />
        <div className="space-y-1">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Stroke</span>
            <span className="text-[10px] font-mono font-bold text-gray-600">{config.strokeWidth}</span>
          </div>
          <input 
            type="range" 
            min="0" 
            max="20" 
            value={config.strokeWidth} 
            onChange={(e) => onChange({ ...config, strokeWidth: parseInt(e.target.value) })}
            className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-black"
          />
        </div>
      </div>

    </div>
  );

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans">
      <div className="max-w-6xl mx-auto p-6 lg:p-12">
        
        {/* Header */}
        <div className="text-center mb-12 space-y-2">
          <h1 className="text-2xl font-black text-gray-800 uppercase tracking-tighter">Square Crop</h1>
          <p className="text-sm text-gray-400 max-w-sm mx-auto leading-relaxed">
            Upload any photo and crop it to a high-quality 1080×1080px square.
          </p>
        </div>

        {!image ? (
          <div className="max-w-xl mx-auto">
            <label className="group relative flex flex-col items-center justify-center h-96 border-4 border-dashed border-gray-100 rounded-[40px] hover:border-black/10 hover:bg-gray-50 transition-all cursor-pointer overflow-hidden">
              <input type="file" className="hidden" onChange={handleFileChange} accept="image/*" />
              <div className="p-6 bg-gray-100 rounded-full group-hover:scale-110 transition-transform">
                <Upload className="w-8 h-8 text-gray-400" />
              </div>
              <p className="mt-6 text-sm font-bold text-gray-400 uppercase tracking-widest">Select Image</p>
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            
            {/* Controls */}
            <div className="bg-white rounded-[32px] p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)] border border-gray-100">
              <div className="space-y-6">
                
                {/* Line 1 Input */}
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-black transition-colors">
                    <Type className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={line1.text}
                    onChange={(e) => setLine1({ ...line1, text: e.target.value })}
                    placeholder="Line 1 text..."
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border-none rounded-2xl text-sm font-bold focus:ring-2 focus:ring-black/5 transition-all"
                  />
                </div>

                <ControlSection 
                  title="Line 1" 
                  config={line1} 
                  onChange={setLine1} 
                />

                <ControlSection 
                  title="Line 2" 
                  config={line2} 
                  onChange={setLine2} 
                />

                {/* Line 2 Input */}
                <div className="relative group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-black transition-colors">
                    <Type className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={line2.text}
                    onChange={(e) => setLine2({ ...line2, text: e.target.value })}
                    placeholder="Line 2 text..."
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border-none rounded-2xl text-sm font-bold focus:ring-2 focus:ring-black/5 transition-all"
                  />
                </div>

                {/* Buttons */}
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <button 
                    onClick={() => setImage(null)}
                    className="flex items-center justify-center gap-2 py-4 px-6 border border-gray-100 rounded-2xl text-sm font-black uppercase tracking-widest hover:bg-gray-50 transition-all"
                  >
                    <X className="w-4 h-4" />
                    Cancel
                  </button>
                  <button 
                    onClick={handleExport}
                    disabled={isProcessing}
                    className="flex items-center justify-center gap-2 py-4 px-6 bg-black text-white rounded-2xl text-sm font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Scissors className="w-4 h-4" />
                    )}
                    Crop to 1080px
                  </button>
                </div>
              </div>
            </div>

            {/* Preview Area */}
            <div className="space-y-6">
              <div className="relative aspect-square bg-[#E5E5E5] rounded-[40px] overflow-hidden border-[12px] border-gray-400 shadow-2xl">
                <div className="absolute inset-0">
                  <Cropper
                    image={image}
                    crop={crop}
                    zoom={zoom}
                    aspect={1}
                    onCropChange={setCrop}
                    onCropComplete={onCropComplete}
                    onZoomChange={setZoom}
                    showGrid={true}
                    restrictPosition={false}
                    minZoom={0.2}
                    style={{
                      containerStyle: { background: '#E5E5E5' },
                      cropAreaStyle: { border: '2px solid white' }
                    }}
                  />
                </div>
                
                {/* Text Overlay Preview */}
                <div className="absolute inset-0 pointer-events-none p-8 flex flex-col items-end">
                  <div className="space-y-2 text-right">
                    {line1.text && (
                      <div 
                        className="inline-block px-3 py-1 rounded-md font-bold"
                        style={{ 
                          backgroundColor: line1.bgColor, 
                          color: line1.textColor,
                          fontSize: `${line1.fontSize / 2}px`, // Scaled for preview
                          WebkitTextStroke: line1.strokeWidth > 0 ? `${(line1.strokeWidth / 100) * (line1.fontSize / 2)}px ${line1.strokeColor}` : 'none'
                        }}
                      >
                        {line1.text}
                      </div>
                    )}
                    <br />
                    {line2.text && (
                      <div 
                        className="inline-block px-3 py-1 rounded-md font-bold"
                        style={{ 
                          backgroundColor: line2.bgColor, 
                          color: line2.textColor,
                          fontSize: `${line2.fontSize / 2}px`, // Scaled for preview
                          WebkitTextStroke: line2.strokeWidth > 0 ? `${(line2.strokeWidth / 100) * (line2.fontSize / 2)}px ${line2.strokeColor}` : 'none'
                        }}
                      >
                        {line2.text}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Zoom Control */}
              <div className="bg-white rounded-2xl p-6 border border-gray-100 flex items-center gap-6">
                <RotateCcw 
                  className="w-5 h-5 text-gray-400 cursor-pointer hover:text-black transition-colors" 
                  onClick={() => { setZoom(1); setCrop({ x: 0, y: 0 }); }}
                />
                <div className="flex-1 flex items-center gap-4">
                  <span className="text-[10px] font-black text-gray-400 uppercase">Zoom</span>
                  <input 
                    type="range" 
                    min="0.2" 
                    max="3" 
                    step="0.05" 
                    value={zoom} 
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="flex-1 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-black"
                  />
                </div>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
