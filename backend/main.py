from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import base64
import os
import json
import re
import io
from PIL import Image
from openai import OpenAI
from dotenv import load_dotenv

app = FastAPI(title="PlantHealer AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY", ""), base_url="https://api.groq.com/openai/v1")

DEFAULT_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct"
MAX_IMAGE_SIZE = 1024

class AnalysisResult(BaseModel):
    disease: str
    confidence: float
    symptoms: List[str]
    treatment: List[str]
    description: str
    bboxes: List[List[float]]

async def encode_image(file: UploadFile) -> str:
    image_bytes = await file.read()
    image = Image.open(io.BytesIO(image_bytes))
    
    if image.mode != "RGB":
        image = image.convert("RGB")
    
    width, height = image.size
    if max(width, height) > MAX_IMAGE_SIZE:
        if width > height:
            new_width = MAX_IMAGE_SIZE
            new_height = int(height * MAX_IMAGE_SIZE / width)
        else:
            new_height = MAX_IMAGE_SIZE
            new_width = int(width * MAX_IMAGE_SIZE / height)
        image = image.resize((new_width, new_height), Image.LANCZOS)
    
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=85, optimize=True)
    return base64.b64encode(output.getvalue()).decode("utf-8")

def parse_llm_response(text: str) -> dict:
    try:
        json_match = re.search(r'\{[^{}]*\}', text, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        return json.loads(text)
    except:
        fallback = {
            "disease": "Не удалось определить",
            "confidence": 0.0,
            "symptoms": [],
            "treatment": [],
            "description": text,
            "bboxes": []
        }
        return fallback

@app.get("/api/health")
def health_check():
    return {"status": "ok"}

@app.post("/api/analyze")
async def analyze_image(file: UploadFile = File(...)):
    if file.content_type not in ["image/jpeg", "image/png", "image/jpg"]:
        raise HTTPException(400, "Недопустимый формат. Используйте JPG или PNG.")
    
    image_data = await encode_image(file)
    
    prompt = """Ты эксперт по болезням растений. Определи болезнь по фото, выдели области симптомов (пятна, гниль, деформации). Верни JSON: название болезни, confidence (0-1), симптомы (список), лечение (список), bboxes — массив [x1,y1,x2,y2] в процентах от ширины/высоты, description (текст анализа)."""
    
    try:
        response = client.chat.completions.create(
            model=DEFAULT_MODEL,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": prompt
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{image_data}"
                            }
                        }
                    ]
                }
            ],
            max_tokens=1000,
            temperature=0.2
        )
        
        content = response.choices[0].message.content
        result = parse_llm_response(content)
        
        return result
    
    except Exception as e:
        err_str = str(e).lower()
        if "timeout" in err_str or "rate" in err_str:
            raise HTTPException(504, "Превышен таймаут OpenAI")
        if "request_too_large" in err_str:
            raise HTTPException(413, "Файл слишком большой. Попробуйте меньшее изображение.")
        raise HTTPException(500, f"Ошибка анализа: {str(e)}")