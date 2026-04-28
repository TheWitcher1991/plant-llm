"use client";
import { useState, useRef, useEffect } from "react";
import { Upload, Image as ImageIcon, Loader2, Leaf, Sparkles, ArrowLeft, Check, AlertCircle } from "lucide-react";

interface AnalysisResult {
  disease: string;
  confidence: number;
  symptoms: string[];
  treatment: string[];
  description: string;
  bboxes: number[][];
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = (f: File) => {
    if (!f.type.startsWith("image/")) {
      setError("Выберите изображение");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      setError("Файл больше 20MB");
      return;
    }
    setFile(f);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const handleSubmit = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      const res = await fetch("http://localhost:8000/api/analyze", {
        method: "POST",
        body: formData,
      });
      
      let data;
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      
      if (res.status === 413) {
        throw new Error("Файл слишком большой. Выберите изображение меньшего размера.");
      }
      
      if (!res.ok) {
        throw new Error(data.detail || `Ошибка ${res.status}`);
      }
      
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
  };

  useEffect(() => {
    if (!preview || !result?.bboxes?.length || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      
      ctx.strokeStyle = "#d42525";
      ctx.lineWidth = Math.max(3, img.width / 150);
      ctx.lineJoin = "round";
      ctx.setLineDash([8, 4]);
      
      result.bboxes.forEach((bbox) => {
        const [x1, y1, x2, y2] = bbox;
        const w = (x2 - x1) * img.width;
        const h = (y2 - y1) * img.height;
        ctx.strokeRect(x1 * img.width, y1 * img.height, w, h);
      });
    };
    img.src = preview;
  }, [preview, result]);

  const confidencePct = result ? Math.round(result.confidence * 100) : 0;
  const confidenceColor = confidencePct >= 80 ? "text-success" : confidencePct >= 50 ? "text-warning" : "text-destructive";
  const confidenceBarColor = confidencePct >= 80 ? "bg-success" : confidencePct >= 50 ? "bg-warning" : "bg-destructive";

  if (result) {
    return (
      <main className="min-h-screen p-4 md:p-8 max-w-3xl mx-auto">
        <div className="grid md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
              <div className="p-3 border-b border-border bg-secondary/20 flex items-center justify-between">
                <h2 className="text-sm font-medium text-muted-foreground">Изображение</h2>
                <button
                  onClick={handleReset}
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Назад
                </button>
              </div>
              {preview && result?.bboxes?.length ? (
                <canvas ref={canvasRef} className="w-full h-auto block" />
              ) : preview ? (
                <img src={preview} alt="Plant" className="w-full h-auto block" />
              ) : null}
            </div>
          </div>
          
          <div className="md:col-span-3 space-y-4">
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">{result.disease}</h2>
                  <p className="text-xs text-muted-foreground mt-1">Диагноз</p>
                </div>
                <div className={`text-2xl font-bold ${confidenceColor}`}>
                  {confidencePct}%
                </div>
              </div>
              <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full ${confidenceBarColor}`}
                  style={{ width: `${confidencePct}%` }}
                />
              </div>
              <p className="text-sm text-muted-foreground mt-3">{result.description}</p>
            </div>
            
            {result.symptoms?.length > 0 && (
              <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-destructive" />
                  Симптомы
                </h3>
                <ul className="space-y-2">
                  {result.symptoms.map((s, i) => (
                    <li key={i} className="text-sm text-muted-foreground flex items-start">
                      <span className="text-destructive mr-2 shrink-0">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            {result.treatment?.length > 0 && (
              <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Check className="w-4 h-4 text-success" />
                  Лечение
                </h3>
                <ul className="space-y-2">
                  {result.treatment.map((t, i) => (
                    <li key={i} className="text-sm text-muted-foreground flex items-start">
                      <span className="text-success mr-2 shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
        
        <button
          onClick={handleReset}
          className="w-full mt-6 py-3 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2 font-medium"
        >
          <ImageIcon className="w-4 h-4" />
          <span>Новый анализ</span>
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-xl mx-auto">
      <div className="bg-card rounded-xl p-6 md:p-8 shadow-sm border border-border">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Leaf className="w-6 h-6 text-primary" />
          <h1 className="text-2xl md:text-3xl font-semibold text-foreground">Детекция болезней</h1>
        </div>
        <p className="text-center text-muted-foreground mb-6 text-sm">Диагностика болезней растений по фотографии</p>
        
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-input rounded-lg p-6 md:p-8 text-center cursor-pointer hover:border-primary hover:bg-primary/[0.02] transition-all bg-background group"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          
          {preview ? (
            <img src={preview} alt="Preview" className="max-h-56 mx-auto rounded-md object-contain" />
          ) : (
            <div className="py-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-secondary flex items-center justify-center group-hover:scale-110 transition-transform">
                <Upload className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Перетащите фото или кликните для выбора</p>
              <p className="text-xs text-muted-foreground mt-1">JPG, PNG до 20MB</p>
            </div>
          )}
        </div>
        
        {error && (
          <p className="text-destructive text-sm text-center mt-4">{error}</p>
        )}
        
        {file && (
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full mt-4 py-3 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 font-medium flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Анализ...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Анализировать</span>
              </>
            )}
          </button>
        )}
        
        {!file && (
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full mt-4 py-3 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2 text-sm"
          >
            <ImageIcon className="w-4 h-4" />
            <span>Выбрать фото</span>
          </button>
        )}
        
        <div className="mt-6 pt-4 border-t border-border">
          <p className="text-xs text-center text-muted-foreground mb-2">Попробуйте на примерах</p>
          <div className="flex justify-center gap-3">
            <button
              onClick={async () => {
                const examples = [
                  "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4d/Powdery_mildew_on_Grape.jpg/640px-Powdery_mildew_on_Grape.jpg",
                  "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/Tomato_late_blight.jpg/640px-Tomato_late_blight.jpg",
                ];
                const url = examples[Math.floor(Math.random() * examples.length)];
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.onload = () => {
                  const canvas = document.createElement("canvas");
                  canvas.width = img.width;
                  canvas.height = img.height;
                  const ctx = canvas.getContext("2d");
                  ctx?.drawImage(img, 0, 0);
                  canvas.toBlob((blob) => {
                    if (blob) {
                      const f = new File([blob], "example.jpg", { type: "image/jpeg" });
                      handleFile(f);
                    }
                  }, "image/jpeg");
                };
                img.src = url;
              }}
              className="text-xs text-primary hover:underline"
            >
              Загрузить пример
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}