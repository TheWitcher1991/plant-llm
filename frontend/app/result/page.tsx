"use client";
import { useEffect, useState, useRef } from "react";
import { ArrowLeft, RefreshCw, Check, AlertCircle } from "lucide-react";

interface AnalysisResult {
  disease: string;
  confidence: number;
  symptoms: string[];
  treatment: string[];
  description: string;
  bboxes: number[][];
}

export default function Result() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const data = params.get("data");
    const previewParam = params.get("preview");
    if (data) setResult(JSON.parse(decodeURIComponent(data)));
    if (previewParam) setPreview(decodeURIComponent(previewParam));
  }, []);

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

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-3xl mx-auto">
      <button
        onClick={() => (window.location.href = "/")}
        className="flex items-center text-muted-foreground hover:text-foreground mb-6 transition-colors text-sm"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Назад
      </button>
      
      <div className="grid md:grid-cols-5 gap-4">
        <div className="md:col-span-2">
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="p-3 border-b border-border bg-secondary/20">
              <h2 className="text-sm font-medium text-muted-foreground">Изображение</h2>
            </div>
            {preview && result?.bboxes?.length ? (
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
              />
            ) : preview ? (
              <img src={preview} alt="Plant" className="w-full h-auto block" />
            ) : null}
            {!preview && (
              <div className="aspect-square flex items-center justify-center bg-secondary/30">
                <span className="text-muted-foreground">Нет изображения</span>
              </div>
            )}
          </div>
        </div>
        
        <div className="md:col-span-3 space-y-4">
          <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h2 className="text-xl font-semibold text-foreground">{result?.disease || "—"}</h2>
                <p className="text-xs text-muted-foreground mt-1">Диагноз</p>
              </div>
              <div className={`text-2xl font-bold ${confidenceColor}`}>
                {confidencePct}%
              </div>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full ${confidencePct >= 80 ? "bg-success" : confidencePct >= 50 ? "bg-warning" : "bg-destructive"}`}
                style={{ width: `${confidencePct}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground mt-3">{result?.description}</p>
          </div>
          
          {result?.symptoms?.length > 0 && (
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
          
          {result?.treatment?.length > 0 && (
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
        onClick={() => (window.location.href = "/")}
        className="w-full mt-6 py-3 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2 font-medium"
      >
        <RefreshCw className="w-4 h-4" />
        <span>Новый анализ</span>
      </button>
    </main>
  );
}