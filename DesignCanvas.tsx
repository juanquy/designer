import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { 
    ArrowLeftOnRectangleIcon, CursorArrowRippleIcon, RectangleGroupIcon, PencilSquareIcon, 
    AdjustmentsHorizontalIcon, BuildingOfficeIcon, CubeIcon, TrashIcon, 
    SparklesIcon, HandRaisedIcon, LockClosedIcon, LockOpenIcon, EyeIcon, EyeSlashIcon,
    SwatchIcon, PaintBrushIcon, ChevronDownIcon, ChevronRightIcon, PlusIcon,
    ArrowPathIcon, PhotoIcon, ScissorsIcon
} from '@heroicons/react/24/outline';
import { StagedImage, DesignLayer, DesignTool, LayerAttributes } from './types';
import { geminiService } from './services/geminiService';

interface DesignCanvasProps {
    image: StagedImage;
    userCredits: number;
    onUpdateLayers: (layers: DesignLayer[]) => void;
    onUpdateImage: (newBase64: string) => void;
    onClose: () => void;
    onNotify: (msg: string, type: 'SUCCESS' | 'ERROR' | 'INFO' | 'WARNING') => void;
    onDeductCredits: (amount: number) => Promise<void>;
}

// --- CONSTANTS ---
const HANDLE_SIZE = 10;
const MIN_BOX_SIZE = 0.02; 

const MATERIALS = [
    { label: 'Paint', value: 'Paint' },
    { label: 'Wallpaper', value: 'Wallpaper' },
    { label: 'Brick', value: 'Exposed Brick' },
    { label: 'Wood Paneling', value: 'Wood Paneling' },
    { label: 'Concrete', value: 'Polished Concrete' },
    { label: 'Tile', value: 'Ceramic Tile' }
];

const FURNITURE_TYPES = [
    'Sofa', 'Armchair', 'Coffee Table', 'Rug', 'Lamp', 'Plant', 'Dining Table', 'Bed', 'Nightstand', 
    'Art Piece', 'Mirror', 'Bookshelf', 'Cabinet', 'TV Stand', 'Ceiling Fan', 'Chandelier', 
    'Curtains', 'Blinds', 'Kitchen Island', 'Bar Stool', 'Desk', 'Office Chair'
];

interface HistoryState {
    layers: DesignLayer[];
    imageBase64: string;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const DesignCanvas: React.FC<DesignCanvasProps> = ({ image, userCredits, onUpdateLayers, onUpdateImage, onClose, onNotify, onDeductCredits }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);

    const currentSrc = image.stagedUrl || image.originalBase64 || image.originalUrl;

    const [activeTool, setActiveTool] = useState<DesignTool>('SELECT');
    const [expandedGroups, setExpandedGroups] = useState({ structure: true, assets: true });
    
    // Initialize layers
    const [layers, setLayers] = useState<DesignLayer[]>((image.layers || []).map(l => ({
        ...l,
        isVisible: l.isVisible !== undefined ? l.isVisible : true,
        isLocked: l.isLocked !== undefined ? l.isLocked : false,
        attributes: l.attributes || {} 
    })));
    
    const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [showStructure, setShowStructure] = useState(true);
    
    // Viewport
    const [scale, setScale] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    
    // History
    const [history, setHistory] = useState<HistoryState[]>([{ layers: layers, imageBase64: currentSrc }]);
    const [historyIndex, setHistoryIndex] = useState(0);

    // Interactions
    const [isSpacePressed, setIsSpacePressed] = useState(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [startPos, setStartPos] = useState({ x: 0, y: 0 }); 
    const [currentBox, setCurrentBox] = useState<{x:number, y:number, w:number, h:number} | null>(null); 
    
    // Edit State
    const [resizingHandle, setResizingHandle] = useState<{ layerId: string, handle: ResizeHandle } | null>(null);
    const [draggingVertex, setDraggingVertex] = useState<{ layerId: string, pointIndex: number } | null>(null);
    const [hoverCursor, setHoverCursor] = useState('default');
    const [hoverEdge, setHoverEdge] = useState<{ layerId: string, index: number } | null>(null); // For adding points

    // --- COORDINATE SYSTEM ---
    const screenToImage = (sx: number, sy: number) => ({
        x: (sx - offset.x) / scale,
        y: (sy - offset.y) / scale
    });

    // --- GEOMETRY HELPERS ---
    const getLayerResizeHandles = (layer: DesignLayer, imgW: number, imgH: number) => {
        if (!layer.box) return [];
        const x = layer.box.x * imgW;
        const y = layer.box.y * imgH;
        const w = layer.box.width * imgW;
        const h = layer.box.height * imgH;

        return [
            { handle: 'nw', x: x, y: y },
            { handle: 'n', x: x + w/2, y: y },
            { handle: 'ne', x: x + w, y: y },
            { handle: 'e', x: x + w, y: y + h/2 },
            { handle: 'se', x: x + w, y: y + h },
            { handle: 's', x: x + w/2, y: y + h },
            { handle: 'sw', x: x, y: y + h },
            { handle: 'w', x: x, y: y + h/2 },
        ] as { handle: ResizeHandle, x: number, y: number }[];
    };

    const isPointInBox = (px: number, py: number, layer: DesignLayer, imgW: number, imgH: number) => {
        if (!layer.box) return false;
        const x = layer.box.x * imgW;
        const y = layer.box.y * imgH;
        const w = layer.box.width * imgW;
        const h = layer.box.height * imgH;
        return px >= x && px <= x + w && py >= y && py <= y + h;
    };

    function distToSegmentSquared(p: {x:number, y:number}, v: {x:number, y:number}, w: {x:number, y:number}) {
        const l2 = (v.x - w.x)*(v.x - w.x) + (v.y - w.y)*(v.y - w.y);
        if (l2 === 0) return (p.x - v.x)*(p.x - v.x) + (p.y - v.y)*(p.y - v.y);
        let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
        t = Math.max(0, Math.min(1, t));
        return (p.x - (v.x + t * (w.x - v.x)))**2 + (p.y - (v.y + t * (w.y - v.y)))**2;
    }

    const isPointInPolygon = (px: number, py: number, layer: DesignLayer, imgW: number, imgH: number) => {
        if (!layer.points) return false;
        let inside = false;
        const points = layer.points.map(p => ({ x: p.x * imgW, y: p.y * imgH }));
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const xi = points[i].x, yi = points[i].y;
            const xj = points[j].x, yj = points[j].y;
            const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    };

    // --- VIEWPORT ---
    const calculateViewport = (img: HTMLImageElement) => {
        if (!containerRef.current) return;
        const cw = containerRef.current.clientWidth;
        const ch = containerRef.current.clientHeight;
        const scaleW = cw / img.width;
        const scaleH = ch / img.height;
        const newScale = Math.min(scaleW, scaleH) * 0.9;
        const newOffsetX = (cw - img.width * newScale) / 2;
        const newOffsetY = (ch - img.height * newScale) / 2;
        setScale(newScale);
        setOffset({ x: newOffsetX, y: newOffsetY });
    };

    useLayoutEffect(() => {
        const img = new Image();
        img.src = currentSrc;
        
        // CRITICAL FIX: Handle cached images that might load instantly
        const onLoad = () => {
             imgRef.current = img;
             if (containerRef.current && canvasRef.current) {
                 canvasRef.current.width = containerRef.current.clientWidth;
                 canvasRef.current.height = containerRef.current.clientHeight;
                 calculateViewport(img);
                 renderCanvas(); // Force initial render
            }
        };

        if(img.complete) {
            onLoad();
        } else {
            img.onload = onLoad;
        }

        const handleResize = () => {
            if (containerRef.current && canvasRef.current && imgRef.current) {
                canvasRef.current.width = containerRef.current.clientWidth;
                canvasRef.current.height = containerRef.current.clientHeight;
                calculateViewport(imgRef.current);
            }
        };
        window.addEventListener('resize', handleResize);
        window.addEventListener('keydown', (e) => { if(e.code === 'Space') setIsSpacePressed(true); });
        window.addEventListener('keyup', (e) => { if(e.code === 'Space') setIsSpacePressed(false); });
        return () => window.removeEventListener('resize', handleResize);
    }, []); 

    useEffect(() => { onUpdateLayers(layers); }, [layers]); 

    const addToHistory = (newLayers: DesignLayer[], newImage: string) => {
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push({ layers: newLayers, imageBase64: newImage });
        if (newHistory.length > 20) newHistory.shift();
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
    };

    // --- RENDERER ---
    const renderCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const img = imgRef.current;
        if (!canvas || !ctx || !img) return;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.setTransform(scale, 0, 0, scale, offset.x, offset.y);
        ctx.drawImage(img, 0, 0);
        
        layers.forEach(layer => {
            if (layer.isVisible === false) return; 
            const isSelected = layer.id === selectedLayerId;
            if (layer.category === 'STRUCTURE' && !showStructure && !isSelected) return;
            
            const isStructure = layer.category === 'STRUCTURE';
            let baseColor = isStructure ? '#10b981' : '#f59e0b';
            if (isSelected) baseColor = '#6366f1'; 
            
            ctx.strokeStyle = baseColor;
            ctx.fillStyle = baseColor;
            
            const lineWidth = (isSelected ? 3 : 2) / scale;
            const handleRad = (HANDLE_SIZE / scale);

            // DRAW BOX
            if (layer.box) {
                const x = layer.box.x * img.width;
                const y = layer.box.y * img.height;
                const w = layer.box.width * img.width;
                const h = layer.box.height * img.height;

                ctx.lineWidth = lineWidth;
                ctx.setLineDash(isSelected ? [] : [10 / scale, 5 / scale]); 
                ctx.strokeRect(x, y, w, h);

                if (scale > 0.4) {
                    ctx.save();
                    ctx.setTransform(1, 0, 0, 1, 0, 0); 
                    const screenX = x * scale + offset.x;
                    const screenY = y * scale + offset.y;
                    ctx.font = 'bold 12px sans-serif';
                    ctx.fillStyle = 'white';
                    ctx.shadowColor = 'black';
                    ctx.shadowBlur = 4;
                    ctx.fillText(layer.name, screenX + 5, screenY - 5);
                    ctx.restore();
                }

                if (isSelected && !layer.isLocked && activeTool === 'SELECT') {
                    const handles = getLayerResizeHandles(layer, img.width, img.height);
                    handles.forEach(h => {
                         ctx.fillRect(h.x - handleRad/2, h.y - handleRad/2, handleRad, handleRad);
                    });
                }
            }

            // DRAW POLYGON
            if (layer.points && layer.points.length > 0) {
                ctx.beginPath();
                layer.points.forEach((p, i) => {
                    const px = p.x * img.width;
                    const py = p.y * img.height;
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                });
                ctx.closePath();
                ctx.lineWidth = lineWidth;
                ctx.setLineDash(isSelected ? [] : [10 / scale, 5 / scale]);
                ctx.stroke();

                if ((isSelected || activeTool === 'POLYGON') && !layer.isLocked) {
                    layer.points.forEach(p => {
                        const px = p.x * img.width;
                        const py = p.y * img.height;
                        ctx.beginPath();
                        ctx.arc(px, py, handleRad/1.5, 0, Math.PI * 2);
                        ctx.fill();
                    });
                }
                
                if (activeTool === 'POLYGON' && isSelected && hoverEdge && hoverEdge.layerId === layer.id) {
                     const p1 = layer.points[hoverEdge.index];
                     const p2 = layer.points[(hoverEdge.index + 1) % layer.points.length];
                     ctx.beginPath();
                     ctx.moveTo(p1.x * img.width, p1.y * img.height);
                     ctx.lineTo(p2.x * img.width, p2.y * img.height);
                     ctx.strokeStyle = 'white';
                     ctx.lineWidth = lineWidth * 2;
                     ctx.stroke();
                }
            }
        });

        if (currentBox) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2 / scale;
            ctx.setLineDash([5 / scale, 3 / scale]);
            ctx.strokeRect(currentBox.x, currentBox.y, currentBox.w, currentBox.h);
        }
    };

    useEffect(() => { renderCanvas(); }, [layers, selectedLayerId, showStructure, scale, offset, currentBox, hoverEdge]);

    // --- PHASE 1: GENERATE MASK (VISUAL PIPELINE) ---
    const generateMask = (): string | null => {
        if (!imgRef.current) return null;
        const img = imgRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        // 1. Black Background (Keep)
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 2. White Shapes (Edit)
        ctx.fillStyle = '#FFFFFF';
        
        layers.forEach(layer => {
            if (!layer.isVisible) return;
            if (layer.category === 'STRUCTURE' && !showStructure) return;

            if (layer.box) {
                const x = layer.box.x * img.width;
                const y = layer.box.y * img.height;
                const w = layer.box.width * img.width;
                const h = layer.box.height * img.height;
                ctx.fillRect(x, y, w, h);
            }

            if (layer.points && layer.points.length > 0) {
                ctx.beginPath();
                layer.points.forEach((p, i) => {
                    const px = p.x * img.width;
                    const py = p.y * img.height;
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                });
                ctx.closePath();
                ctx.fill();
            }
        });

        return canvas.toDataURL('image/png');
    };

    // --- MOUSE HANDLERS ---
    const getMousePos = (e: React.MouseEvent | React.WheelEvent) => {
        if (!canvasRef.current) return { x: 0, y: 0, domX: 0, domY: 0 };
        const rect = canvasRef.current.getBoundingClientRect();
        const domX = e.clientX - rect.left;
        const domY = e.clientY - rect.top;
        const { x, y } = screenToImage(domX, domY); // Image Pixels
        return { x, y, domX, domY };
    };

    const handleMouseDown = async (e: React.MouseEvent) => {
        if(isProcessing || !imgRef.current) return;
        const { x, y, domX, domY } = getMousePos(e);
        const imgW = imgRef.current.width;
        const imgH = imgRef.current.height;

        setStartPos({ x: domX, y: domY });

        // --- PHASE 2: MAGIC WAND ---
        if (activeTool === 'MAGIC_WAND') {
            setIsProcessing(true);
            try {
                // Pass raw pixel coordinates to service, which calls Python
                const result = await geminiService.segmentElement(currentSrc, x, y);
                
                if (result.points && result.points.length > 2) {
                    const newLayer: DesignLayer = {
                        id: `mask-${Date.now()}`,
                        type: 'POLYGON',
                        category: 'ASSET', // Default to asset, user can change
                        depthZone: 'FOREGROUND',
                        name: 'New Segment',
                        prompt: 'New Object',
                        role: 'GENERATE',
                        status: 'DRAFT',
                        isVisible: true,
                        isLocked: false,
                        points: result.points, // Already normalized 0-1 from backend
                        attributes: {}
                    };
                    const newLayers = [...layers, newLayer];
                    setLayers(newLayers);
                    addToHistory(newLayers, history[historyIndex].imageBase64);
                    setSelectedLayerId(newLayer.id);
                    setActiveTool('SELECT'); // Switch to select to edit details immediately
                    onNotify("Magic Wand: Object detected!", 'SUCCESS');
                } else {
                    onNotify("Magic Wand: Could not find object boundary.", 'INFO');
                }
            } catch (err: any) {
                onNotify(`Magic Wand Error: ${err.message}`, 'ERROR');
            } finally {
                setIsProcessing(false);
            }
            return;
        }

        if (activeTool === 'PAN' || e.button === 1 || (e.button === 0 && isSpacePressed)) {
            setIsPanning(true);
            return;
        }

        if (activeTool === 'DRAW_BOX') {
            setIsDrawing(true);
            setCurrentBox({ x, y, w: 0, h: 0 });
            setSelectedLayerId(null);
            return;
        }

        if (activeTool === 'POLYGON') {
             if (selectedLayerId) {
                const layer = layers.find(l => l.id === selectedLayerId);
                if (layer && layer.points && !layer.isLocked) {
                     const hs = (HANDLE_SIZE / scale) * 2;
                     const vertexIdx = layer.points.findIndex(p => {
                        const px = p.x * imgW;
                        const py = p.y * imgH;
                        return Math.abs(px - x) < hs && Math.abs(py - y) < hs;
                     });
                     
                     if (vertexIdx !== -1) {
                         setDraggingVertex({ layerId: layer.id, pointIndex: vertexIdx });
                         setIsDragging(true);
                         return;
                     }

                     if (hoverEdge && hoverEdge.layerId === layer.id) {
                         const newPoints = [...layer.points];
                         const newIndex = hoverEdge.index + 1;
                         newPoints.splice(newIndex, 0, { x: x / imgW, y: y / imgH });
                         const updated = { ...layer, points: newPoints };
                         setLayers(layers.map(l => l.id === layer.id ? updated : l));
                         setDraggingVertex({ layerId: layer.id, pointIndex: newIndex });
                         setIsDragging(true);
                         return;
                     }
                }
             }
        }

        if (activeTool === 'SELECT' || activeTool === 'POLYGON') {
            if (selectedLayerId) {
                const layer = layers.find(l => l.id === selectedLayerId);
                if (layer && !layer.isLocked) {
                    const hs = (HANDLE_SIZE / scale) * 2;
                    if (layer.box && activeTool === 'SELECT') {
                        const handles = getLayerResizeHandles(layer, imgW, imgH);
                        const hitHandle = handles.find(h => Math.abs(h.x - x) < hs && Math.abs(h.y - y) < hs);
                        if (hitHandle) {
                            setResizingHandle({ layerId: layer.id, handle: hitHandle.handle });
                            setIsDragging(true);
                            return;
                        }
                    }
                    if (layer.points) {
                         const vertexIdx = layer.points.findIndex(p => {
                            const px = p.x * imgW;
                            const py = p.y * imgH;
                            return Math.abs(px - x) < hs && Math.abs(py - y) < hs;
                         });
                         if (vertexIdx !== -1) {
                             setDraggingVertex({ layerId: layer.id, pointIndex: vertexIdx });
                             setIsDragging(true);
                             return;
                         }
                    }
                }
            }

            const hitLayer = layers.slice().reverse().find(l => {
                if (!l.isVisible) return false;
                if (l.box) return isPointInBox(x, y, l, imgW, imgH);
                if (l.points) return isPointInPolygon(x, y, l, imgW, imgH);
                return false;
            });

            if (hitLayer) {
                setSelectedLayerId(hitLayer.id);
                if (!hitLayer.isLocked) setIsDragging(true);
            } else {
                setSelectedLayerId(null);
            }
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!imgRef.current) return;
        const { x, y, domX, domY } = getMousePos(e);
        const imgW = imgRef.current.width;
        const imgH = imgRef.current.height;

        if (!isDragging && !isPanning && !isDrawing) {
            let cursor = 'default';
            let edgeHover = null;

            if (activeTool === 'MAGIC_WAND') {
                cursor = 'crosshair'; // Visual cue for wand
            }
            
            if (selectedLayerId) {
                const layer = layers.find(l => l.id === selectedLayerId);
                if (layer && !layer.isLocked) {
                    if (layer.box && activeTool === 'SELECT') {
                        const handles = getLayerResizeHandles(layer, imgW, imgH);
                        const hs = (HANDLE_SIZE / scale) * 2;
                        const hit = handles.find(h => Math.abs(h.x - x) < hs && Math.abs(h.y - y) < hs);
                        if (hit) {
                            const cursorMap: Record<string, string> = { 'n': 'ns-resize', 's': 'ns-resize', 'e': 'ew-resize', 'w': 'ew-resize', 'nw': 'nwse-resize', 'se': 'nwse-resize', 'ne': 'nesw-resize', 'sw': 'nesw-resize' };
                            cursor = cursorMap[hit.handle];
                        } else if (isPointInBox(x, y, layer, imgW, imgH)) {
                            cursor = 'move';
                        }
                    }
                    if (layer.points && (activeTool === 'POLYGON' || activeTool === 'SELECT')) {
                        const hs = (HANDLE_SIZE / scale) * 2;
                        const onVertex = layer.points.some(p => Math.abs(p.x * imgW - x) < hs && Math.abs(p.y * imgH - y) < hs);
                        if (onVertex) cursor = 'pointer';
                        else if (isPointInPolygon(x, y, layer, imgW, imgH)) cursor = 'move';

                        if (activeTool === 'POLYGON' && !onVertex) {
                            for(let i=0; i<layer.points.length; i++) {
                                const p1 = layer.points[i];
                                const p2 = layer.points[(i + 1) % layer.points.length];
                                const v = { x: p1.x * imgW, y: p1.y * imgH };
                                const w = { x: p2.x * imgW, y: p2.y * imgH };
                                const distSq = distToSegmentSquared({x, y}, v, w);
                                if (distSq < (5/scale)**2) { 
                                    cursor = 'copy'; 
                                    edgeHover = { layerId: layer.id, index: i };
                                    break;
                                }
                            }
                        }
                    }
                }
            }
            
            if (cursor === 'default' && activeTool === 'SELECT') {
                 const hit = layers.slice().reverse().some(l => {
                     if (!l.isVisible) return false;
                     if (l.box) return isPointInBox(x, y, l, imgW, imgH);
                     if (l.points) return isPointInPolygon(x, y, l, imgW, imgH);
                     return false;
                 });
                 if (hit) cursor = 'pointer';
            }
            
            setHoverCursor(cursor);
            setHoverEdge(edgeHover);
        }

        if (isPanning) {
            setOffset({ x: offset.x + (domX - startPos.x), y: offset.y + (domY - startPos.y) });
            setStartPos({ x: domX, y: domY });
            return;
        }

        if (isDrawing && currentBox) {
            const origin = screenToImage(startPos.x, startPos.y);
            setCurrentBox({
                x: Math.min(origin.x, x),
                y: Math.min(origin.y, y),
                w: Math.abs(x - origin.x),
                h: Math.abs(y - origin.y)
            });
            return;
        }

        if (isDragging) {
            const prevPos = screenToImage(startPos.x, startPos.y);
            const dxPx = x - prevPos.x;
            const dyPx = y - prevPos.y;
            const dxNorm = dxPx / imgW;
            const dyNorm = dyPx / imgH;

            if (resizingHandle) {
                const layer = layers.find(l => l.id === resizingHandle.layerId);
                if (layer && layer.box) {
                    let { x, y, width, height } = layer.box;
                    const h = resizingHandle.handle;
                    if (h.includes('e')) width += dxNorm;
                    if (h.includes('w')) { x += dxNorm; width -= dxNorm; }
                    if (h.includes('s')) height += dyNorm;
                    if (h.includes('n')) { y += dyNorm; height -= dyNorm; }
                    const updated = { ...layer, box: { x, y, width, height } };
                    setLayers(layers.map(l => l.id === layer.id ? updated : l));
                    setStartPos({ x: domX, y: domY });
                }
            } else if (draggingVertex) {
                const layer = layers.find(l => l.id === draggingVertex.layerId);
                if (layer && layer.points) {
                    const newPoints = [...layer.points];
                    newPoints[draggingVertex.pointIndex] = { x: x / imgW, y: y / imgH };
                    setLayers(layers.map(l => l.id === layer.id ? { ...l, points: newPoints } : l));
                }
            } else if (selectedLayerId) {
                const layer = layers.find(l => l.id === selectedLayerId);
                if (layer) {
                    if (layer.box) {
                        const newBox = { ...layer.box, x: layer.box.x + dxNorm, y: layer.box.y + dyNorm };
                        setLayers(layers.map(l => l.id === layer.id ? { ...l, box: newBox } : l));
                    } else if (layer.points) {
                        const newPoints = layer.points.map(p => ({ x: p.x + dxNorm, y: p.y + dyNorm }));
                        setLayers(layers.map(l => l.id === layer.id ? { ...l, points: newPoints } : l));
                    }
                    setStartPos({ x: domX, y: domY });
                }
            }
        }
    };

    const handleMouseUp = () => {
        setIsPanning(false);
        setIsDragging(false);
        setResizingHandle(null);
        setDraggingVertex(null);

        if (isDrawing && currentBox && imgRef.current) {
            const imgW = imgRef.current.width;
            const imgH = imgRef.current.height;
            if (currentBox.w > 5 && currentBox.h > 5) {
                const newLayer: DesignLayer = {
                    id: `custom-${Date.now()}`,
                    type: 'BOX_ADD',
                    category: 'ASSET',
                    depthZone: 'FOREGROUND',
                    name: 'New Item',
                    prompt: 'New Furniture',
                    role: 'GENERATE',
                    status: 'DRAFT',
                    isVisible: true,
                    isLocked: false,
                    box: { 
                        x: currentBox.x / imgW, 
                        y: currentBox.y / imgH, 
                        width: currentBox.w / imgW, 
                        height: currentBox.h / imgH 
                    },
                    attributes: {}
                };
                const newLayers = [...layers, newLayer];
                setLayers(newLayers);
                addToHistory(newLayers, history[historyIndex].imageBase64);
                setSelectedLayerId(newLayer.id);
                setActiveTool('SELECT');
            }
            setIsDrawing(false);
            setCurrentBox(null);
        }
    };

    const handleWheel = (e: React.WheelEvent) => {
        const { domX, domY } = getMousePos(e);
        const zoomIntensity = 0.1;
        const wheel = e.deltaY < 0 ? 1 : -1;
        const zoom = Math.exp(wheel * zoomIntensity);
        const newScale = Math.max(0.1, Math.min(scale * zoom, 5));
        const newOffsetX = domX - (domX - offset.x) * (newScale / scale);
        const newOffsetY = domY - (domY - offset.y) * (newScale / scale);
        setScale(newScale);
        setOffset({ x: newOffsetX, y: newOffsetY });
    };

    // --- UTILS ---
    const updateLayerAttribute = (id: string, updates: Partial<LayerAttributes>) => {
        const newLayers = layers.map(l => l.id === id ? { ...l, attributes: { ...l.attributes, ...updates } } : l);
        setLayers(newLayers);
    };

    const toggleLayerVisibility = (id: string) => { setLayers(layers.map(l => l.id === id ? { ...l, isVisible: !l.isVisible } : l)); };
    const toggleLayerLock = (id: string) => { setLayers(layers.map(l => l.id === id ? { ...l, isLocked: !l.isLocked } : l)); };

    const handleDeleteObject = () => { 
        if (selectedLayerId) {
             const newLayers = layers.filter(l => l.id !== selectedLayerId);
             setLayers(newLayers);
             addToHistory(newLayers, history[historyIndex].imageBase64);
             setSelectedLayerId(null);
        }
    };

    const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0] && selectedLayerId) {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onload = (evt) => {
                const b64 = evt.target?.result as string;
                updateLayerAttribute(selectedLayerId, { referenceImage: b64 });
                onNotify("Reference image attached to layer.", 'SUCCESS');
            };
            reader.readAsDataURL(file);
        }
    };
    
    // NEW: Auto-Detect Functionality
    const handleAutoDetect = async () => {
        setIsProcessing(true);
        try {
            const { layers: newLayers } = await geminiService.analyzeSceneStructure(image.originalBase64);
            setLayers(newLayers);
            onUpdateLayers(newLayers);
            onNotify("Room detected!", 'SUCCESS');
        } catch(e: any) {
            onNotify("Detection failed: " + e.message, 'ERROR');
        } finally {
            setIsProcessing(false);
        }
    };

    const convertToPolygon = () => {
        if (selectedLayerId) {
            const layer = layers.find(l => l.id === selectedLayerId);
            if (layer && layer.box) {
                const { x, y, width: w, height: h } = layer.box;
                const points = [
                    { x, y }, 
                    { x: x + w, y }, 
                    { x: x + w, y: y + h }, 
                    { x, y: y + h }
                ];
                const updated: DesignLayer = { 
                    ...layer, 
                    type: 'POLYGON', 
                    points, 
                    box: undefined
                };
                const newLayers = layers.map(l => l.id === layer.id ? updated : l);
                setLayers(newLayers);
                addToHistory(newLayers, history[historyIndex].imageBase64);
                onNotify("Converted to Polygon. Select 'Edit Points' tool to refine.", 'INFO');
                setActiveTool('POLYGON');
            }
        }
    };

    const handleGlobalRender = async () => {
        if (userCredits < 3) { onNotify("Insufficient credits.", 'ERROR'); return; }
        if(!window.confirm("Start Renovation (3 Credits)?")) return;

        setIsProcessing(true);
        try {
            await onDeductCredits(3);
            const currentBase64 = history[historyIndex].imageBase64;
            
            // Generate Visual Mask
            const maskImage = generateMask();
            
            const stagedBase64 = await geminiService.renderFullScene(
                currentBase64, 
                layers, 
                image.userInputs.roomType, 
                undefined, // global reference
                maskImage || undefined
            );
            
            onUpdateImage(stagedBase64);
            addToHistory(layers, stagedBase64);
            setShowStructure(false);
            onNotify("Renovation complete!", 'SUCCESS');
        } catch (e: any) {
            onNotify("Renovation failed: " + e.message, 'ERROR');
        } finally {
            setIsProcessing(false);
        }
    };

    // --- UI RENDER ---
    const selectedLayer = layers.find(l => l.id === selectedLayerId);
    
    const tools = [
        { id: 'SELECT', icon: CursorArrowRippleIcon, label: 'Select' },
        { id: 'MAGIC_WAND', icon: SparklesIcon, label: 'Magic Wand' },
        { id: 'DRAW_BOX', icon: PlusIcon, label: 'Box Tool' },
        { id: 'POLYGON', icon: PencilSquareIcon, label: 'Edit Points' },
        { id: 'PAN', icon: HandRaisedIcon, label: 'Pan' },
    ];

    const structureLayers = layers.filter(l => l.category === 'STRUCTURE');
    const assetLayers = layers.filter(l => l.category === 'ASSET');

    return (
        <div className="fixed inset-0 z-[200] flex bg-black/95 backdrop-blur-md text-white font-sans">
            {/* TOOLBAR */}
            <div className="w-24 bg-black border-r border-slate-800 flex flex-col items-center py-6 gap-4 z-10 shrink-0">
                <button onClick={onClose} className="p-2 text-slate-400 hover:text-white transition-colors"><ArrowLeftOnRectangleIcon className="h-6 w-6" /></button>
                <div className="w-12 h-px bg-slate-800 my-2"></div>
                {tools.map(t => (
                    <div key={t.id} className="flex flex-col items-center gap-1 w-full px-2">
                        <button onClick={() => setActiveTool(t.id as any)} className={`p-3 rounded-xl transition-all w-full flex justify-center ${activeTool === t.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-800'}`}><t.icon className="h-6 w-6"/></button>
                        <span className="text-[10px] text-slate-500 font-bold text-center leading-tight uppercase">{t.label}</span>
                    </div>
                ))}
            </div>

            {/* CANVAS */}
            <div ref={containerRef} className="flex-grow relative flex items-center justify-center bg-slate-950 overflow-hidden" style={{ cursor: hoverCursor }}>
                 <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onWheel={handleWheel} className="absolute inset-0 shadow-2xl" />
                 {isProcessing && <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center flex-col gap-4 pointer-events-none z-50">
                     <ArrowPathIcon className="h-16 w-16 animate-spin text-indigo-500" />
                     <p className="text-white font-bold text-2xl animate-pulse">Processing AI...</p>
                 </div>}
            </div>

            {/* RIGHT SIDEBAR */}
            <div className="w-96 bg-black border-l border-slate-800 flex flex-col h-full shrink-0 shadow-2xl z-20">
                {/* LAYERS LIST (Top Half) */}
                <div className="flex-grow overflow-y-auto p-4 space-y-4">
                    {/* Structure Section */}
                    <div>
                        <div className="flex items-center justify-between mb-2 px-2">
                            <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 cursor-pointer" onClick={() => setExpandedGroups(prev => ({...prev, structure: !prev.structure}))}>
                                <BuildingOfficeIcon className="h-4 w-4"/> Room Structure {expandedGroups.structure ? <ChevronDownIcon className="h-3 w-3"/> : <ChevronRightIcon className="h-3 w-3"/>}
                            </h3>
                            <button onClick={() => setShowStructure(!showStructure)} className="text-slate-500 hover:text-white">{showStructure ? <EyeIcon className="h-4 w-4"/> : <EyeSlashIcon className="h-4 w-4"/>}</button>
                        </div>
                        {expandedGroups.structure && (
                            <div className="space-y-1">
                                {structureLayers.map(l => (
                                    <div key={l.id} onClick={() => setSelectedLayerId(l.id)} className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all border ${selectedLayerId === l.id ? 'bg-indigo-600/20 border-indigo-500/50' : 'bg-slate-900 border-slate-800 hover:border-slate-600'}`}>
                                        <BuildingOfficeIcon className={`h-4 w-4 ${selectedLayerId === l.id ? 'text-indigo-400' : 'text-slate-600'}`}/>
                                        <span className={`text-sm flex-grow truncate ${selectedLayerId === l.id ? 'text-white font-bold' : 'text-slate-400'}`}>{l.name}</span>
                                        <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(l.id); }} className="text-slate-600 hover:text-white">{l.isVisible ? <EyeIcon className="h-3 w-3"/> : <EyeSlashIcon className="h-3 w-3"/>}</button>
                                        <button onClick={(e) => { e.stopPropagation(); toggleLayerLock(l.id); }} className="text-slate-600 hover:text-white">{l.isLocked ? <LockClosedIcon className="h-3 w-3"/> : <LockOpenIcon className="h-3 w-3"/>}</button>
                                    </div>
                                ))}
                                {structureLayers.length === 0 && (
                                     <button onClick={handleAutoDetect} className="w-full py-3 bg-slate-900 border border-slate-800 border-dashed rounded text-slate-500 hover:text-indigo-400 hover:border-indigo-500 text-xs font-bold flex items-center justify-center gap-2 transition-colors">
                                        <ArrowPathIcon className="h-4 w-4"/> Auto-Detect Structure
                                     </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Assets Section */}
                    <div>
                         <div className="flex items-center justify-between mb-2 px-2 mt-4">
                            <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 cursor-pointer" onClick={() => setExpandedGroups(prev => ({...prev, assets: !prev.assets}))}>
                                <CubeIcon className="h-4 w-4"/> Furniture & Assets {expandedGroups.assets ? <ChevronDownIcon className="h-3 w-3"/> : <ChevronRightIcon className="h-3 w-3"/>}
                            </h3>
                        </div>
                         {expandedGroups.assets && (
                            <div className="space-y-1">
                                {assetLayers.map(l => (
                                    <div key={l.id} onClick={() => setSelectedLayerId(l.id)} className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all border ${selectedLayerId === l.id ? 'bg-indigo-600/20 border-indigo-500/50' : 'bg-slate-900 border-slate-800 hover:border-slate-600'}`}>
                                        <CubeIcon className={`h-4 w-4 ${selectedLayerId === l.id ? 'text-indigo-400' : 'text-slate-600'}`}/>
                                        <span className={`text-sm flex-grow truncate ${selectedLayerId === l.id ? 'text-white font-bold' : 'text-slate-400'}`}>{l.name}</span>
                                        <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(l.id); }} className="text-slate-600 hover:text-white">{l.isVisible ? <EyeIcon className="h-3 w-3"/> : <EyeSlashIcon className="h-3 w-3"/>}</button>
                                        <button onClick={(e) => { e.stopPropagation(); toggleLayerLock(l.id); }} className="text-slate-600 hover:text-white">{l.isLocked ? <LockClosedIcon className="h-3 w-3"/> : <LockOpenIcon className="h-3 w-3"/>}</button>
                                    </div>
                                ))}
                                {assetLayers.length === 0 && <div className="text-xs text-slate-600 italic px-2">No items detected. Use "Box Tool" to add.</div>}
                            </div>
                        )}
                    </div>
                </div>

                {/* INSPECTOR PANEL (Bottom Half) */}
                <div className="bg-slate-900 border-t border-slate-800 p-5 space-y-4 h-[45%] overflow-y-auto">
                    {selectedLayer ? (
                        <>
                            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                                <div className="flex flex-col">
                                    <span className="text-xs font-bold uppercase text-indigo-400 tracking-wider">Properties: {selectedLayer.name}</span>
                                </div>
                                <button onClick={() => handleDeleteObject()} className="text-rose-400 hover:text-rose-300 p-1 bg-rose-500/10 rounded"><TrashIcon className="h-4 w-4"/></button>
                            </div>

                            {/* POLYGON CONVERSION BUTTON */}
                            {selectedLayer.type === 'BOX_ADD' && (
                                <button onClick={convertToPolygon} className="w-full py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 rounded text-xs font-bold flex items-center justify-center gap-2">
                                    <PencilSquareIcon className="h-3 w-3"/> Convert to Perspective Polygon
                                </button>
                            )}
                            
                            {selectedLayer.type === 'POLYGON' && (
                                <div className="p-2 bg-indigo-900/20 border border-indigo-500/30 rounded text-[10px] text-indigo-300 space-y-1">
                                    <div className="font-bold">Perspective Mode Active</div>
                                    <div>• Drag points to move</div>
                                    <div>• Hover edge + Click to add point</div>
                                </div>
                            )}

                            {/* VISUAL REFERENCE INJECTION */}
                            <div className="space-y-2">
                                <label className="text-[10px] text-slate-500 uppercase font-bold flex gap-1"><PhotoIcon className="h-3 w-3"/> Visual Reference</label>
                                <div className="flex items-center gap-2">
                                    {selectedLayer.attributes?.referenceImage ? (
                                        <div className="relative w-16 h-16 rounded overflow-hidden border border-indigo-500">
                                            <img src={selectedLayer.attributes.referenceImage} className="w-full h-full object-cover" />
                                            <button onClick={() => updateLayerAttribute(selectedLayer.id, { referenceImage: undefined })} className="absolute top-0 right-0 bg-rose-500 text-white p-0.5 rounded-bl"><TrashIcon className="h-3 w-3"/></button>
                                        </div>
                                    ) : (
                                        <label className="flex-grow p-3 border border-dashed border-slate-700 rounded-lg text-slate-500 text-xs text-center cursor-pointer hover:bg-slate-800 hover:border-indigo-500 transition-colors">
                                            Upload Photo Match
                                            <input type="file" accept="image/*" className="hidden" onChange={handleReferenceUpload} />
                                        </label>
                                    )}
                                </div>
                            </div>

                            {selectedLayer.category === 'STRUCTURE' && (
                                <div className="space-y-2">
                                    <label className="text-[10px] text-slate-500 uppercase font-bold flex gap-1"><PaintBrushIcon className="h-3 w-3"/> Material / Finish</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {MATERIALS.map(m => (
                                            <button key={m.value} onClick={() => updateLayerAttribute(selectedLayer.id, { materialType: m.value })} 
                                                className={`p-2 text-[10px] font-bold rounded border ${selectedLayer.attributes?.materialType === m.value ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'}`}>
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedLayer.category === 'ASSET' && (
                                <div className="space-y-4">
                                     <div className="space-y-1">
                                         <label className="text-[10px] text-slate-500 uppercase font-bold">Object Type</label>
                                         <select className="w-full bg-black border border-slate-700 rounded px-2 py-2 text-xs text-white"
                                            value={selectedLayer.attributes?.objectType || ''}
                                            onChange={(e) => updateLayerAttribute(selectedLayer.id, { objectType: e.target.value })}
                                         >
                                             {FURNITURE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                         </select>
                                     </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4">
                             <CursorArrowRippleIcon className="h-10 w-10 opacity-50"/>
                             <p className="text-xs font-bold uppercase tracking-wider">Select a layer to edit properties</p>
                        </div>
                    )}
                </div>
                
                <div className="p-5 border-t border-slate-800 bg-slate-950 space-y-3">
                    <button 
                        onClick={handleGlobalRender}
                        className="w-full py-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white rounded-xl font-black text-sm uppercase tracking-wide shadow-lg shadow-indigo-900/40 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02]"
                    >
                        <SparklesIcon className="h-5 w-5"/> Generate Scene
                    </button>
                </div>
            </div>
        </div>
    );
};