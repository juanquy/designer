
export enum ProcessingStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  SCANNED = 'SCANNED', // New status for post-upload scan
  PROPOSING = 'PROPOSING',
  STAGING = 'STAGING',
  STAGING_VARIATION = 'STAGING_VARIATION',
  SEGMENTING = 'SEGMENTING',
  RENDERING = 'RENDERING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

export interface RoomAnalysis {
  roomType: string;
  currentStatus: string;
  furnitureDetected: string[];
  isFurnished: boolean;
  improvementPlan: string;
  depthZones?: {
      foreground: string[];
      background: string[];
  };
}

export interface ProjectContext {
  id: string;
  globalStyle: string;
  preferredColors: string;
  furnitureContext: string;
}

export interface UserInputs {
  roomType: string;
  preferredColors: string;
  style: string;
  updateAppliances: boolean;
  enhanceQuality: boolean;
  removeFurniture: boolean;
  lightingBrightness: string;
  lightingWarmth: string;
  addVirtualLighting: boolean;
  negativePrompt?: string;
  customPrompt?: string;
  stagingFocus: 'FULL' | 'FOREGROUND';
}

export type LayerRole = 'GENERATE' | 'CONTEXT' | 'REMOVE';
export type LayerCategory = 'STRUCTURE' | 'ASSET';
export type DepthZone = 'FOREGROUND' | 'BACKGROUND';

// New Structured Attributes
export interface LayerAttributes {
    // Structure
    materialType?: string; // 'Paint', 'Wood', 'Tile', 'Wallpaper', 'Carpet'
    brand?: string; // 'Sherwin Williams', 'Benjamin Moore', 'Behr'
    colorName?: string; // 'Naval', 'Swiss Coffee'
    colorHex?: string; // '#000080'
    finish?: string; // 'Matte', 'Satin', 'Gloss'
    textureStyle?: string; // 'Herringbone', 'Plank', 'Subway Tile'
    
    // Asset
    objectType?: string; // 'Sofa', 'Lamp', 'Plant'
    objectStyle?: string; // 'Modern', 'Vintage', 'Leather'
    
    // Advanced: Visual Reference & Properties
    referenceImage?: string; // Base64 of a specific furniture piece or texture swatch
    opacity?: number;
}

export interface DesignLayer {
  id: string;
  type: 'OBJECT' | 'BOX_ADD' | 'POLYGON' | 'MASK'; // Added MASK
  category: LayerCategory; // Structure or Asset
  depthZone: DepthZone;
  name: string;
  maskBase64?: string; // The white-on-black mask (for magic wand)
  
  // Replaces the old raw 'prompt' string with structured data
  attributes?: LayerAttributes; 
  // We keep 'prompt' as a generated read-only field or advanced override
  prompt: string; 

  role: LayerRole;
  status: 'DRAFT' | 'RENDERING' | 'RENDERED';
  isLocked?: boolean; // If true, cannot be moved/edited
  isVisible?: boolean; // If false, not rendered or interactive
  
  // For Box items
  box?: {
      x: number;
      y: number;
      width: number;
      height: number;
  };

  // For Polygon items
  points?: { x: number; y: number }[];
}

export type DesignTool = 'SELECT' | 'DRAW_BOX' | 'POLYGON' | 'MOVE' | 'MAGIC_WAND' | 'PAN' | 'PEN';

export interface StagedImage {
  id: string;
  originalUrl: string;
  originalBase64: string;
  stagedUrl?: string;
  analysis?: RoomAnalysis;
  status: ProcessingStatus;
  error?: string;
  fileName: string;
  userInputs: UserInputs;
  layers: DesignLayer[];
  
  // Multi-View Consistency
  groupId?: string; // ID linking different angles of the same room
  designDna?: string; // Text description of the generated style (for consistency)
  layoutStrategy?: string; // The Global Master Plan (e.g. "TV on North Wall")
  customLayoutInstruction?: string; // View-Specific Instruction (e.g. "TV wall not visible")
  furnitureKit?: string; // Specific description of assets (e.g. "Sofa is Grey L-Shape")
  negativePrompt?: string; // NEW: Specific things NOT to render in this view
}

export interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  price: number;
  popular?: boolean;
  stripeLink?: string;
}

export interface PromoCode {
  id: string;
  code: string;
  credits: number;
  usageCount: number;
  maxUsage?: number;
  createdAt: number;
}

export type UserRole = 'USER' | 'ADMIN' | 'VIP';

export interface AppUser {
  id: string;
  email: string;
  name?: string;
  password?: string;
  credits: number;
  role: UserRole;
  joinedAt: number;
  lastActive: number;
  isOnline?: boolean;
  notes?: string;
}

export type LogType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'FINANCE';

export interface LogEntry {
  id: string;
  timestamp: number;
  type: LogType;
  message: string;
  details?: string;
}