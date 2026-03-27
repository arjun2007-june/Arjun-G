/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { 
  Upload, 
  Download, 
  User, 
  Camera, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { cn } from './lib/utils';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

type ProcessingStep = 'idle' | 'uploading' | 'removing_bg' | 'enhancing' | 'adding_suit' | 'completed' | 'error';

export default function App() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [step, setStep] = useState<ProcessingStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("File size too large. Please upload an image under 5MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setSelectedImage(event.target?.result as string);
        setStep('idle');
        setError(null);
        setProcessedImage(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const processImage = async () => {
    if (!selectedImage) return;

    try {
      setStep('removing_bg');
      setError(null);

      // Convert base64 to parts for Gemini
      const base64Data = selectedImage.split(',')[1];
      
      // We use Gemini 2.5 Flash Image for the entire pipeline
      // It's capable of background removal, enhancement, and inpainting (adding suit)
      // in a single powerful generative step when prompted correctly.
      
      const prompt = `
        Act as a professional passport photo editor. 
        Perform the following tasks on the provided portrait:
        1. Remove the existing background and replace it with a clean, solid white background.
        2. Enhance the lighting and image quality to professional studio standards.
        3. Add a formal black business suit with a white shirt and a dark tie to the person.
        4. CRITICAL: Preserve the person's original face identity, features, and expression exactly. Do not modify the face.
        5. Ensure the final output is a professional passport photo with a 35mm x 45mm aspect ratio crop centered on the face.
        6. The output must be realistic, high-resolution, and suitable for official documents.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: "image/png" } },
            { text: prompt }
          ]
        },
        config: {
          imageConfig: {
            aspectRatio: "3:4", // Closest to 35x45
            imageSize: "1K"
          }
        }
      });

      let foundImage = false;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setProcessedImage(`data:image/png;base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error("Failed to generate the processed image. Please try again.");
      }

      setStep('completed');
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#000000', '#ffffff', '#3b82f6']
      });

    } catch (err: any) {
      console.error("AI Processing Error:", err);
      setError(err.message || "An error occurred during AI processing.");
      setStep('error');
    }
  };

  const downloadImage = () => {
    if (!processedImage) return;
    const link = document.createElement('a');
    link.href = processedImage;
    link.download = 'passport_photo_ai.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reset = () => {
    setSelectedImage(null);
    setProcessedImage(null);
    setStep('idle');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] passport-grid flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-12"
      >
        <div className="inline-flex items-center justify-center p-3 bg-black rounded-2xl mb-4 shadow-lg">
          <Camera className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
          AI Passport <span className="text-blue-600">Pro</span>
        </h1>
        <p className="mt-4 text-lg text-zinc-600 max-w-2xl mx-auto">
          Generate professional, document-ready passport photos in seconds. 
          Automatic background removal, enhancement, and formal attire.
        </p>
      </motion.div>

      <main className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Column: Upload & Controls */}
        <div className="space-y-6">
          <motion.div 
            layout
            className="glass rounded-3xl p-8"
          >
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Upload Portrait
            </h2>

            {!selectedImage ? (
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-200 rounded-2xl p-12 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all group"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="image/*" 
                  className="hidden" 
                />
                <div className="bg-zinc-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <ImageIcon className="w-8 h-8 text-zinc-400" />
                </div>
                <p className="text-zinc-600 font-medium">Click to upload or drag and drop</p>
                <p className="text-zinc-400 text-sm mt-1">PNG, JPG up to 5MB</p>
              </div>
            ) : (
              <div className="relative rounded-2xl overflow-hidden bg-zinc-100 aspect-[3/4] max-h-[400px] mx-auto">
                <img 
                  src={selectedImage} 
                  alt="Original" 
                  className="w-full h-full object-cover"
                />
                <button 
                  onClick={reset}
                  className="absolute top-4 right-4 p-2 bg-white/90 backdrop-blur rounded-full shadow-md hover:bg-white transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            )}

            {error && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-600 text-sm"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{error}</p>
              </motion.div>
            )}

            <div className="mt-8 space-y-4">
              <button
                disabled={!selectedImage || step !== 'idle'}
                onClick={processImage}
                className={cn(
                  "w-full py-4 rounded-xl font-semibold text-white transition-all flex items-center justify-center gap-2",
                  !selectedImage || step !== 'idle' 
                    ? "bg-zinc-300 cursor-not-allowed" 
                    : "bg-black hover:bg-zinc-800 shadow-lg active:scale-[0.98]"
                )}
              >
                {step === 'idle' ? (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    Generate Passport Photo
                  </>
                ) : (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {step === 'removing_bg' && "Removing Background..."}
                    {step === 'enhancing' && "Enhancing Quality..."}
                    {step === 'adding_suit' && "Adding Formal Attire..."}
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-6 text-xs text-zinc-400 font-medium uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  Face Preserved
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  35x45mm Ratio
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  White BG
                </span>
              </div>
            </div>
          </motion.div>

          <div className="glass rounded-3xl p-6 bg-blue-50/30 border-blue-100/50">
            <h3 className="text-sm font-bold text-blue-900 uppercase tracking-widest mb-3">Guidelines</h3>
            <ul className="space-y-2 text-sm text-blue-800/80">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                Ensure your face is clearly visible and well-lit.
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                Look directly at the camera with a neutral expression.
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                Avoid wearing hats or large accessories.
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Result Preview */}
        <div className="sticky top-12">
          <AnimatePresence mode="wait">
            {processedImage ? (
              <motion.div 
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass rounded-3xl p-8 flex flex-col items-center"
              >
                <div className="w-full flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold">Final Result</h2>
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full uppercase tracking-wider">
                    Ready
                  </span>
                </div>

                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                  <div className="relative bg-white p-2 rounded-2xl shadow-2xl">
                    <img 
                      src={processedImage} 
                      alt="Processed Result" 
                      className="w-[350px] aspect-[35/45] object-cover rounded-xl"
                    />
                  </div>
                </div>

                <div className="mt-8 w-full space-y-3">
                  <button
                    onClick={downloadImage}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-lg shadow-blue-200 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  >
                    <Download className="w-5 h-5" />
                    Download Passport Photo
                  </button>
                  <button
                    onClick={reset}
                    className="w-full py-4 bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Start Over
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass rounded-3xl p-12 flex flex-col items-center justify-center text-center min-h-[500px] border-dashed border-2 border-zinc-200"
              >
                <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center mb-6">
                  <User className="w-12 h-12 text-zinc-300" />
                </div>
                <h3 className="text-xl font-medium text-zinc-400">Preview will appear here</h3>
                <p className="text-zinc-400 mt-2 max-w-[250px]">
                  Upload a photo and click generate to see your professional passport photo.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-20 text-zinc-400 text-sm flex flex-col items-center gap-4">
        <div className="flex items-center gap-6">
          <span className="hover:text-zinc-600 cursor-pointer transition-colors">Privacy Policy</span>
          <span className="hover:text-zinc-600 cursor-pointer transition-colors">Terms of Service</span>
          <span className="hover:text-zinc-600 cursor-pointer transition-colors">Help Center</span>
        </div>
        <p>© 2026 AI Passport Pro. All rights reserved.</p>
      </footer>
    </div>
  );
}
