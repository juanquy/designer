import { GoogleGenAI } from "@google/genai";
import { RoomAnalysis, UserInputs, DesignLayer, ProjectContext } from "../types";

const API_URL = process.env.VITE_API_URL; 
const USE_BACKEND = !!API_URL;

export type StagingMode = 'STAGING' | 'DECLUTTER';

export class GeminiService {
  private ai: GoogleGenAI | null = null;

  constructor() {
    if (process.env.API_KEY) {
        this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }
  }

  // --- INTERNAL UTILS ---
  private cleanAndParseJSON(text: string): any {
    try {
        if (!text) return null;
        let cleaned = text.trim();
        if (cleaned.includes('```json')) cleaned = cleaned.split('```json')[1].split('```')[0].trim();
        else if (cleaned.includes('```')) cleaned = cleaned.split('```')[1].split('```')[0].trim();
        const firstOpen = cleaned.indexOf('{');
        const lastClose = cleaned.lastIndexOf('}');
        if (firstOpen !== -1 && lastClose !== -1) cleaned = cleaned.substring(firstOpen, lastClose + 1);
        return JSON.parse(cleaned);
    } catch (e) { return { elements: [] }; }
  }

  private async createThumbnail(base64: string, maxDim: number = 512, quality: number = 0.6): Promise<string> {
      return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
              let w = img.width; let h = img.height;
              if (w > maxDim || h > maxDim) { const scale = Math.min(maxDim / w, maxDim / h); w *= scale; h *= scale; }
              const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
              const ctx = canvas.getContext('2d');
              if(ctx) { ctx.drawImage(img, 0, 0, w, h); resolve(canvas.toDataURL('image/jpeg', quality)); } 
              else { resolve(base64); }
          };
          img.onerror = () => resolve(base64); img.src = base64;
      });
  }

  // --- METHODS ---
  async analyzeSceneStructure(base64Image: string): Promise<{ analysis: RoomAnalysis, layers: DesignLayer[] }> {
      if (USE_BACKEND) {
         try {
            const response = await fetch(`${API_URL}/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ base64Image })
            });
            if (!response.ok) throw new Error("Backend Analysis Failed");
            return this.mapAnalysisResult(await response.json());
         } catch (e) { console.warn("Backend analysis failed", e); }
      }
      return this.analyzeSceneStructureClient(base64Image);
  }

  // Client Fallback
  private async analyzeSceneStructureClient(base64Image: string): Promise<{ analysis: RoomAnalysis, layers: DesignLayer[] }> {
        if (!this.ai) throw new Error("AI not initialized");
        const thumbnail = await this.createThumbnail(base64Image, 1024, 0.85); 
        const prompt = `Analyze room geometry. Output JSON: { "room_type": "...", "elements": [{ "label": "Wall", "box_2d": [0,0,1000,1000] }] }`;
        const response = await this.ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: [{ parts: [ { text: prompt }, { inlineData: { data: thumbnail.split(',')[1], mimeType: 'image/jpeg' } } ] }],
          config: { responseMimeType: "application/json" }
        });
        const parsed = this.cleanAndParseJSON(response.text || "{}");
        return this.mapAnalysisResult(parsed);
  }

  private mapAnalysisResult(result: any): { analysis: RoomAnalysis, layers: DesignLayer[] } {
        const roomType = result.room_type || result.roomType || 'Detected Room';
        let rawElements = result.elements || result.objects || [];
        const layers: DesignLayer[] = rawElements.map((el: any, index: number) => {
            const label = el.label || 'Unknown Item';
            const lowerLabel = label.toLowerCase();
            const isStructure = ['wall', 'floor', 'ceiling', 'window', 'door', 'arch'].some(k => lowerLabel.includes(k));
            let [ymin, xmin, ymax, xmax] = el.box_2d || el.box_1000 || [0,0,0,0];
            
            // ROBUST COORDINATE NORMALIZATION
            // Detect if coordinates are 0-1 (float) or 0-1000 (int)
            const maxVal = Math.max(ymin, xmin, ymax, xmax);
            const scale = maxVal > 1.5 ? 1000 : 1; // If values > 1.5, assume 1000 scale. Else assume 0-1.

            const y1 = Math.max(0, Math.min(1, ymin / scale));
            const x1 = Math.max(0, Math.min(1, xmin / scale));
            const y2 = Math.max(0, Math.min(1, ymax / scale));
            const x2 = Math.max(0, Math.min(1, xmax / scale));
            
            // Filter invalid boxes
            if (x2-x1 <= 0.001 || y2-y1 <= 0.001) return null;
            
            return {
                id: `layer-${index}-${Date.now()}`,
                category: isStructure ? 'STRUCTURE' : 'ASSET',
                depthZone: isStructure ? 'BACKGROUND' : 'FOREGROUND',
                name: label,
                prompt: `Make this ${label} modern`, 
                attributes: {}, 
                role: 'GENERATE',
                status: 'DRAFT',
                isLocked: false,
                isVisible: true,
                type: 'BOX_ADD', 
                box: { x: x1, y: y1, width: x2-x1, height: y2-y1 }
            } as DesignLayer;
        }).filter(Boolean) as DesignLayer[];
        return { analysis: { roomType, currentStatus: 'Scanned', isFurnished: true, furnitureDetected: [], improvementPlan: "" }, layers };
  }

  async renderFullScene(base64Image: string, layers: DesignLayer[], roomType: string, referenceImage?: string, maskImage?: string): Promise<string> {
      // 1. Backend Route (Secure)
      if (USE_BACKEND) {
          const thumb = await this.createThumbnail(base64Image, 1280);
          let refThumb = referenceImage;
          if (refThumb) refThumb = await this.createThumbnail(refThumb, 1280);

          const response = await fetch(`${API_URL}/render-scene`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ base64Image: thumb, layers, roomType, referenceImage: refThumb, maskImage })
          });
          
          if (!response.ok) {
              const err = await response.json();
              throw new Error(err.error || "Render failed");
          }
          const data = await response.json();
          return data.resultBase64;
      }
      throw new Error("Backend unavailable");
  }
  
  // Phase 2: Magic Wand
  async segmentElement(base64Image: string, x: number, y: number): Promise<{ points: {x:number, y:number}[] }> {
      if (USE_BACKEND) {
          // CRITICAL FIX: Do NOT resize image for segmentation. 
          // The click coordinates (x,y) correspond to the image dimensions on screen (which is the original base64).
          // Resizing causes coordinate mismatch.
          const response = await fetch(`${API_URL}/ai/segment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ image: base64Image, click_x: Math.round(x), click_y: Math.round(y) })
          });
          if (!response.ok) throw new Error("Segmentation failed. Check object contrast.");
          return await response.json();
      }
      return { points: [] };
  }

  // --- PASS-THROUGHS ---
  async detectRoomGroups(images: any[]) { return this.post('/detect-groups', { images }); }
  async analyzeGroupSceneStructure(images: any[]) { return this.post('/analyze-group', { images }); }
  async extractStyleDNA(base64Image: string) { 
      const res = await this.post('/extract-dna', { base64Image }); 
      return res?.dna || ""; 
  }
  async stageRoom(base64Image: string, detectedProtectionList: string[], inputs: UserInputs, isVariation: boolean, mode: StagingMode, projectContext: any, referenceImage?: string, designDna?: string, layers?: DesignLayer[], layoutStrategy?: string, furnitureKit?: string, customInstruction?: string, negativePrompt?: string): Promise<string> {
      const thumb = await this.createThumbnail(base64Image, 1280);
      let refThumb = referenceImage;
      if (refThumb) refThumb = await this.createThumbnail(refThumb, 1280);
      
      const res = await this.post('/stage', { 
          base64Image: thumb, detectedProtectionList, inputs, isVariation, mode, 
          projectContext, referenceImage: refThumb, designDna, layers, 
          layoutStrategy, furnitureKit, customInstruction, negativePrompt 
      });
      return res.stagedBase64;
  }
  
  private async post(endpoint: string, body: any) {
      if (USE_BACKEND) {
          const r = await fetch(`${API_URL}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          if(r.ok) return await r.json();
      }
      return {};
  }
}

export const geminiService = new GeminiService();