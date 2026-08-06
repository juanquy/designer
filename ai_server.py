import base64
import cv2
import numpy as np
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os

app = FastAPI()

class SegmentationRequest(BaseModel):
    image: str
    click_x: int
    click_y: int

def base64_to_cv2(b64str):
    try:
        if "," in b64str:
            b64str = b64str.split(",")[1]
        img_data = base64.b64decode(b64str)
        np_arr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        return img
    except Exception as e:
        print(f"Decoding Error: {e}")
        return None

@app.get("/")
def health_check():
    return {"status": "AI Engine Online", "version": "2.2"}

@app.post("/segment")
async def segment_image(req: SegmentationRequest):
    try:
        # 1. Decode
        img = base64_to_cv2(req.image)
        if img is None: raise HTTPException(status_code=400, detail="Invalid image data")
        h, w = img.shape[:2]
        
        # 2. Validate
        if req.click_x < 0 or req.click_x >= w or req.click_y < 0 or req.click_y >= h:
             raise HTTPException(status_code=400, detail="Coordinates out of bounds")

        print(f"Segmenting at ({req.click_x}, {req.click_y})")

        # 3. FloodFill
        mask = np.zeros((h + 2, w + 2), np.uint8)
        # Loosened tolerance for better real-world object capture
        lo_diff = (25, 25, 25)
        up_diff = (25, 25, 25)
        flags = 4 | (255 << 8) | cv2.FLOODFILL_FIXED_RANGE
        cv2.floodFill(img, mask, (req.click_x, req.click_y), (255, 0, 0), lo_diff, up_diff, flags)
        
        final_mask = mask[1:-1, 1:-1]
        
        # 4. Clean up mask
        kernel = np.ones((5,5), np.uint8)
        final_mask = cv2.morphologyEx(final_mask, cv2.MORPH_OPEN, kernel)
        final_mask = cv2.morphologyEx(final_mask, cv2.MORPH_CLOSE, kernel)

        # 5. VECTORIZATION (Mask -> Polygon)
        contours, _ = cv2.findContours(final_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        normalized_points = []
        if contours:
            # Get largest contour by area
            largest_c = max(contours, key=cv2.contourArea)
            
            # Simplify contour (PolyDP) to reduce point count for frontend editing
            epsilon = 0.002 * cv2.arcLength(largest_c, True)
            approx = cv2.approxPolyDP(largest_c, epsilon, True)
            
            # Normalize to 0-1 range
            for point in approx:
                px, py = point[0]
                normalized_points.append({
                    "x": float(px) / w,
                    "y": float(py) / h
                })

        return {
            "points": normalized_points, 
            "message": f"Found polygon with {len(normalized_points)} points"
        }

    except Exception as e:
        print(f"Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
