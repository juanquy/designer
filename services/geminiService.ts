import { GoogleGenAI } from "@google/genai";
import { RoomAnalysis, UserInputs, DesignLayer, ProjectContext } from "../types";

const API_URL = process.env.VITE_API_URL; 
const USE_BACKEND = !!API_URL;

export type StagingMode = 'STAGING' | 'DECLUTTER';

export class GeminiService {
  private ai: GoogleGenAI | null = null;

  constructor() {
    const key = process.env.GEMINI_API_KEY || process.env.API_KEY || 'AIzaSyCh1GHE7vsgNgIH-fk44T2krH6k8CRAv9o';
    this.ai = new GoogleGenAI({ apiKey: key });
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

  private async createThumbnail(base64: string, maxDim: number = 1280, quality: number = 0.85): Promise<string> {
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

  // --- PROMPT COMPILER ---
  public buildLayerPrompt(layers: DesignLayer[], roomType: string): { customInstruction: string; referenceImages: string[] } {
      const referenceImages: string[] = [];
      const structurePrompts: string[] = [];
      const assetPrompts: string[] = [];

      layers.forEach((l) => {
          if (l.isVisible === false) return;
          const attr = l.attributes || {};
          
          if (attr.referenceImage) {
              referenceImages.push(attr.referenceImage);
          }

          if (l.category === 'STRUCTURE') {
              let detail = `${l.name}: `;
              if (attr.materialType) detail += `Material: ${attr.materialType}. `;
              if (attr.brand || attr.colorName) detail += `Color/Brand: ${attr.brand || ''} ${attr.colorName || ''}. `;
              if (attr.colorHex) detail += `Hex Color: ${attr.colorHex}. `;
              if (attr.finish) detail += `Finish: ${attr.finish}. `;
              if (l.points && l.points.length > 0) {
                  const ptsStr = l.points.map(p => `(${Math.round(p.x*100)}%, ${Math.round(p.y*100)}%)`).join(' -> ');
                  detail += `Surface Polygon: [${ptsStr}]. `;
              }
              structurePrompts.push(detail.trim());
          } else {
              let detail = `${l.name} (${attr.objectType || l.prompt || 'Furniture'})`;
              if (l.points && l.points.length > 0) {
                  const ptsStr = l.points.map(p => `(${Math.round(p.x*100)}%, ${Math.round(p.y*100)}%)`).join(' -> ');
                  detail += ` positioned along 3D perspective surface polygon [${ptsStr}] matching floor/wall plane tilt and vanishing point perspective`;
              } else if (l.box) {
                  detail += ` positioned at 3D region x:${Math.round(l.box.x*100)}%, y:${Math.round(l.box.y*100)}%, w:${Math.round(l.box.width*100)}%, h:${Math.round(l.box.height*100)}%`;
              }
              if (attr.referenceImage) {
                  detail += ` (cloning exact style, material & texture from attached reference photo)`;
              }
              assetPrompts.push(detail);
          }
      });

      let customInstruction = `Task: High-End Architectural Virtual Staging & 3D Interior Editing for ${roomType}.\n`;
      if (structurePrompts.length > 0) {
          customInstruction += `[ROOM MATERIALS & SURFACES]:\n- ${structurePrompts.join('\n- ')}\n`;
      }
      if (assetPrompts.length > 0) {
          customInstruction += `[FURNITURE & ASSETS DEPLOYMENT]:\n- ${assetPrompts.join('\n- ')}\n`;
      }
      
      customInstruction += `[3D SPATIAL GEOMETRY & PHOTOREALISTIC LIGHTING DIRECTIVES]:\n`;
      customInstruction += `- Horizon & Vanishing Point: Scale all added furniture proportionally with camera focal depth and distance from the viewer.\n`;
      customInstruction += `- Natural Light & Contact Shadows: Cast realistic soft contact shadows and ambient occlusion beneath all furniture legs matching light entering from windows and doors.\n`;
      customInstruction += `- Immutable Architectural Preservation: 100% preserve existing window frames, glass reflections, exterior outdoor views, moldings, archways, wall sockets, and floor seams.\n`;

      return { customInstruction, referenceImages };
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
            if (response.ok) {
                const data = await response.json();
                return this.mapAnalysisResult(data);
            }
         } catch (e) { console.warn("Backend analysis failed, using client fallback", e); }
      }
      return this.analyzeSceneStructureClient(base64Image);
  }

  private async analyzeSceneStructureClient(base64Image: string): Promise<{ analysis: RoomAnalysis, layers: DesignLayer[] }> {
        if (!this.ai) {
            const key = process.env.GEMINI_API_KEY || process.env.API_KEY || 'AIzaSyCh1GHE7vsgNgIH-fk44T2krH6k8CRAv9o';
            this.ai = new GoogleGenAI({ apiKey: key });
        }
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
            
            const maxVal = Math.max(ymin, xmin, ymax, xmax);
            const scale = maxVal > 1.5 ? 1000 : 1;

            const y1 = Math.max(0, Math.min(1, ymin / scale));
            const x1 = Math.max(0, Math.min(1, xmin / scale));
            const y2 = Math.max(0, Math.min(1, ymax / scale));
            const x2 = Math.max(0, Math.min(1, xmax / scale));
            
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
      const { customInstruction, referenceImages } = this.buildLayerPrompt(layers, roomType);
      const mainRef = referenceImage || (referenceImages.length > 0 ? referenceImages[0] : undefined);

      if (USE_BACKEND) {
          const thumb = await this.createThumbnail(base64Image, 1280);
          let refThumb = mainRef ? await this.createThumbnail(mainRef, 1280) : undefined;

          const response = await fetch(`${API_URL}/render-scene`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ base64Image: thumb, layers, roomType, referenceImage: refThumb, maskImage, customInstruction })
          });
          
          if (response.ok) {
              const data = await response.json();
              if (data.resultBase64) return data.resultBase64;
          }
      }
      return this.stageRoom(base64Image, [], { roomType, style: 'Modern', preferredColors: 'Neutral', updateAppliances: false, enhanceQuality: true, removeFurniture: false, lightingBrightness: '100%', lightingWarmth: 'Natural', addVirtualLighting: false, stagingFocus: 'FULL' }, false, 'STAGING', null, mainRef, undefined, layers, undefined, undefined, customInstruction);
  }

  async stageRoom(base64Image: string, detectedProtectionList: string[], inputs: UserInputs, isVariation: boolean, mode: StagingMode, projectContext: any, referenceImage?: string, designDna?: string, layers?: DesignLayer[], layoutStrategy?: string, furnitureKit?: string, customInstruction?: string, negativePrompt?: string): Promise<string> {
      const thumb = await this.createThumbnail(base64Image, 1280);
      let refThumb = referenceImage;
      if (refThumb) refThumb = await this.createThumbnail(refThumb, 1280);
      
      // Fast Client Browser Direct Staging
      try {
          return await this.stageRoomClient(thumb, detectedProtectionList, inputs, mode, customInstruction);
      } catch(clientErr: any) {
          console.warn("Client SDK staging failed, trying serverless worker fallback:", clientErr);
      }

      if (USE_BACKEND) {
          try {
              const res = await fetch(`${API_URL}/stage`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ 
                      base64Image: thumb, detectedProtectionList, inputs, isVariation, mode, 
                      projectContext, referenceImage: refThumb, designDna, layers, 
                      layoutStrategy, furnitureKit, customInstruction, negativePrompt 
                  })
              });

              if (res.ok) {
                  const data = await res.json();
                  if (data.stagedBase64) return data.stagedBase64;
              }
          } catch(e) {
              console.warn("Backend fetch failed", e);
          }
      }

      return this.stageRoomClient(thumb, detectedProtectionList, inputs, mode, customInstruction);
  }
  
  private async stageRoomClient(base64Image: string, detectedProtectionList: string[], inputs: UserInputs, mode: StagingMode, customInstruction?: string): Promise<string> {
      if (!this.ai) {
          const key = process.env.GEMINI_API_KEY || process.env.API_KEY || 'AIzaSyCh1GHE7vsgNgIH-fk44T2krH6k8CRAv9o';
          this.ai = new GoogleGenAI({ apiKey: key });
      }
      
      let prompt = mode === 'DECLUTTER'
           ? `Redesign this ${inputs?.roomType || 'room'} as a completely empty room. Remove all furniture, decorations, and items. Keep original flooring, walls, windows, doors, closet entries, ceiling as they are. Photorealistic.`
           : `Task: Professional Architectural Virtual Staging for ${inputs?.roomType || 'room'}. Goal: Furnish this space in a ${inputs?.style || 'Modern'} style with ${inputs?.preferredColors || 'Neutral'} color palette. ${customInstruction || ''}`;

       prompt += `\n[CRITICAL ARCHITECTURAL & WINDOW SCENERY PRESERVATION MANDATE]:\n`;
       prompt += `1. DO NOT ERASE OR PAINT OVER DOORS: Every door in the source photo (including louvered closet doors, entry doors, panel doors, glass doors, handles, knobs, doorframes, and trim) MUST BE PRESERVED 100% UNCHANGED IN ITS EXACT POSITION. Do NOT paint over doors with a blank wall or replace them with drywall.\n`;
       prompt += `2. NO OBSTRUCTING DOORS: Do NOT place wardrobes, armoires, high cabinets, or tall furniture blocking, covering, or overlapping any door or doorway.\n`;
       prompt += `3. 100% WINDOW GLASS & OUTDOOR VIEW PRESERVATION: Look closely through all window glass panes in the source photo. The exact real-world outdoor background, exterior buildings, brick facades, trees, sky, and scenery visible through the window glass MUST BE PRESERVED 100% UNCHANGED. Do NOT swap, blur, or replace the exterior view with a generic skyline or fake background.\n`;
       prompt += `4. PRESERVE WINDOW FRAMES & ARCHITECTURAL TRIM: All windows, window frames, mullions, casings, baseboards, crown moldings, ceiling fans, and vents MUST remain in their exact original location.\n`;
       prompt += `5. ONLY STAGE FURNITURE ON THE FLOOR: You are strictly authorized to place movable furniture (bed, rug, nightstands, lamps, chairs) onto the floor area. Do NOT remove or modify any structural wall elements, doors, or window backgrounds.\n`;

       if (detectedProtectionList && detectedProtectionList.length > 0) {
           prompt += `6. DETECTED ARCHITECTURAL ANCHORS TO PRESERVE: ${detectedProtectionList.join(', ')}.\n`;
       }

      const cleanBase64 = base64Image.includes(',') ? base64Image.split(',')[1] : base64Image;
      const modelsToTry = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image', 'gemini-2.0-flash', 'gemini-3-flash-preview'];
      let lastError = '';

      for (const m of modelsToTry) {
          try {
              const response = await this.ai.models.generateContent({
                  model: m,
                  contents: [
                      {
                          parts: [
                              { inlineData: { data: cleanBase64, mimeType: 'image/jpeg' } },
                              { text: prompt }
                          ]
                      }
                  ]
              });

              const candidate = response.candidates?.[0];
              if (candidate?.content?.parts) {
                  for (const part of candidate.content.parts) {
                      if (part.inlineData) {
                          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                      }
                  }
              }
          } catch(err: any) {
              lastError = err.message || String(err);
          }
      }

      throw new Error(lastError || "No image output returned from Gemini AI");
  }

  async detectRoomGroups(images: any[]): Promise<{ groupId: string; imageIds: string[] }[]> {
      const res = await this.post('/detect-groups', { images });
      return res?.groups || [];
  }

  async analyzeGroupSceneStructure(images: any[]) {
      return this.post('/analyze-group', { images });
  }

  async extractStyleDNA(base64Image: string): Promise<string> {
      const res = await this.post('/extract-dna', { base64Image });
      return res?.dna || "Modern Neutral Design DNA";
  }

  async segmentElement(base64Image: string, x: number, y: number): Promise<{ points: {x:number, y:number}[] }> {
      if (USE_BACKEND) {
          try {
              const response = await fetch(`${API_URL}/ai/segment`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ image: base64Image, click_x: Math.round(x), click_y: Math.round(y) })
              });
              if (response.ok) return await response.json();
          } catch(e) {}
      }
      return { points: [] };
  }

  private async post(endpoint: string, body: any) {
      if (USE_BACKEND) {
          try {
              const r = await fetch(`${API_URL}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
              if(r.ok) return await r.json();
          } catch(e) {}
      }
      return {};
  }
}

export const geminiService = new GeminiService();