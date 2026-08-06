import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { 
    ArrowLeftOnRectangleIcon, CursorArrowRippleIcon, PencilSquareIcon, 
    BuildingOfficeIcon, CubeIcon, TrashIcon, 
    SparklesIcon, HandRaisedIcon, LockClosedIcon, LockOpenIcon, EyeIcon, EyeSlashIcon,
    PaintBrushIcon, ChevronDownIcon, ChevronRightIcon, PlusIcon,
    ArrowPathIcon, PhotoIcon, AdjustmentsHorizontalIcon,
    ArrowUturnLeftIcon, ArrowUturnRightIcon, MagnifyingGlassPlusIcon, MagnifyingGlassMinusIcon,
    SwatchIcon, RectangleGroupIcon as LayersTabIcon, WrenchScrewdriverIcon, SparklesIcon as AIPropsIcon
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

const HANDLE_SIZE = 10;

const PAINT_BRANDS = [
    { name: 'Sherwin-Williams', colors: [
        { label: 'Naval', hex: '#1c2836' },
        { label: 'Alabaster', hex: '#f0ebe1' },
        { label: 'Repose Gray', hex: '#ccc8c0' },
        { label: 'Sea Salt', hex: '#c0c9c0' }
    ]},
    { name: 'Benjamin Moore', colors: [
        { label: 'Hale Navy', hex: '#263442' },
        { label: 'Simply White', hex: '#f6f5ee' },
        { label: 'Revere Pewter', hex: '#c5bfb4' },
        { label: 'Caliente', hex: '#9e2a2b' }
    ]}
];

const MATERIAL_PRESETS = [
    { label: 'Paint', value: 'Paint' },
    { label: 'Wallpaper', value: 'Wallpaper' },
    { label: 'Exposed Brick', value: 'Exposed Brick' },
    { label: 'Wood Paneling', value: 'Wood Paneling' },
    { label: 'Polished Concrete', value: 'Polished Concrete' },
    { label: 'Ceramic Tile', value: 'Ceramic Tile' },
    { label: 'Marble', value: 'Carrara Marble' },
    { label: 'Venetian Plaster', value: 'Venetian Plaster' }
];

const FINISHES = ['Matte', 'Satin', 'Semi-Gloss', 'High Gloss', 'Textured', 'Metallic'];

const FURNITURE_TYPES = [
    'Sofa', 'Armchair', 'Coffee Table', 'Area Rug', 'Floor Lamp', 'Indoor Plant', 'Dining Table', 'Bed', 'Nightstand', 
    'Wall Art', 'Mirror', 'Bookshelf', 'Credenza', 'TV Stand', 'Chandelier', 'Curtains', 'Office Desk'
];

interface HistoryState {
    layers: DesignLayer[];
    imageBase64: string;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type InspectorTab = 'LAYERS' | 'MATERIALS' | 'AI_PROPS';

export const DesignCanvas: React.FC<DesignCanvasProps> = ({ image, userCredits, onUpdateLayers, onUpdateImage, onClose, onNotify, onDeductCredits }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);

    const currentSrc = image.stagedUrl || image.originalBase64 || image.originalUrl;

    const [activeTool, setActiveTool] = useState<DesignTool>('SELECT');
    const [inspectorTab, setInspectorTab] = useState<InspectorTab>('LAYERS');
    const [expandedGroups, setExpandedGroups] = useState({ structure: true, assets: true });
    const [snapToGrid, setSnapToGrid] = useState(false);

    // Initialize layers with opacity and attributes
    const [layers, setLayers] = useState<DesignLayer[]>((image.layers || []).map(l => ({
        ...l,
        isVisible: l.isVisible !== undefined ? l.isVisible : true,
        isLocked: l.isLocked !== undefined ? l.isLocked : false,
        attributes: l.attributes || { opacity: 100 }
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
    const [hoverEdge, setHoverEdge] = useState<{ layerId: string, index: number } | null>(null);

    // Coordinate system
    const screenToImage = (sx: number, sy: number) => ({
        x: (sx - offset.x) / scale,
        y: (sy - offset.y) / scale
    });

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
        
        const onLoad = () => {
             imgRef.current = img;
             if (containerRef.current && canvasRef.current) {
                 canvasRef.current.width = containerRef.current.clientWidth;
                 canvasRef.current.height = containerRef.current.clientHeight;
                 calculateViewport(img);
                 renderCanvas();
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

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.code === 'Space') setIsSpacePressed(true);
            if (e.key === 'v' || e.key === 'V') setActiveTool('SELECT');
            if (e.key === 'w' || e.key === 'W') setActiveTool('MAGIC_WAND');
            if (e.key === 'b' || e.key === 'B') setActiveTool('DRAW_BOX');
            if (e.key === 'p' || e.key === 'P') setActiveTool('POLYGON');
            if (e.key === 'h' || e.key === 'H') setActiveTool('PAN');
            if (e.key === 'Delete' || e.key === 'Backspace') handleDeleteObject();
            if (e.code === 'Escape') setSelectedLayerId(null);
            if (e.ctrlKey && e.key === 'z') handleUndo();
            if (e.ctrlKey && e.key === 'y') handleRedo();
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            if (e.code === 'Space') setIsSpacePressed(false);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []); 

    useEffect(() => { onUpdateLayers(layers); }, [layers]); 

    const addToHistory = (newLayers: DesignLayer[], newImage: string) => {
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push({ layers: newLayers, imageBase64: newImage });
        if (newHistory.length > 20) newHistory.shift();
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
    };

    const handleUndo = () => {
        if (historyIndex > 0) {
            const prev = history[historyIndex - 1];
            setLayers(prev.layers);
            setHistoryIndex(historyIndex - 1);
            onNotify("Undo action", 'INFO');
        }
    };

    const handleRedo = () => {
        if (historyIndex < history.length - 1) {
            const next = history[historyIndex + 1];
            setLayers(next.layers);
            setHistoryIndex(historyIndex + 1);
            onNotify("Redo action", 'INFO');
        }
    };

    // Canvas Render Loop
    const renderCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const img = imgRef.current;
        if (!canvas || !ctx || !img) return;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.setTransform(scale, 0, 0, scale, offset.x, offset.y);
        ctx.drawImage(img, 0, 0);

        // DRAW 3D PERSPECTIVE GRID OVERLAY
        if (snapToGrid) {
            ctx.save();
            ctx.strokeStyle = 'rgba(99, 102, 241, 0.25)';
            ctx.lineWidth = 1 / scale;
            ctx.setLineDash([4 / scale, 4 / scale]);
            
            const horizonY = img.height * 0.45;
            const vanishingX = img.width * 0.5;

            // Horizon line
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            ctx.lineTo(img.width, horizonY);
            ctx.stroke();

            // Radial perspective lines radiating from vanishing point to floor plane
            for (let i = 0; i <= 10; i++) {
                const targetX = (img.width / 10) * i;
                ctx.beginPath();
                ctx.moveTo(vanishingX, horizonY);
                ctx.lineTo(targetX, img.height);
                ctx.stroke();
            }
            ctx.restore();
        }
        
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
                    const dimLabel = `${Math.round(w)}px × ${Math.round(h)}px`;
                    ctx.fillText(`${layer.name} (${dimLabel})`, screenX + 5, screenY - 5);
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
            }
        });

        if (currentBox) {
            ctx.strokeStyle = '#6366f1';
            ctx.lineWidth = 2 / scale;
            ctx.setLineDash([5 / scale, 3 / scale]);
            ctx.strokeRect(currentBox.x, currentBox.y, currentBox.w, currentBox.h);
        }
    };

    useEffect(() => { renderCanvas(); }, [layers, selectedLayerId, showStructure, scale, offset, currentBox, hoverEdge]);

    const generateMask = (): string | null => {
        if (!imgRef.current) return null;
        const img = imgRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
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

    const getMousePos = (e: React.MouseEvent | React.WheelEvent) => {
        if (!canvasRef.current) return { x: 0, y: 0, domX: 0, domY: 0 };
        const rect = canvasRef.current.getBoundingClientRect();
        const domX = e.clientX - rect.left;
        const domY = e.clientY - rect.top;
        const { x, y } = screenToImage(domX, domY);
        return { x, y, domX, domY };
    };

    const handleMouseDown = async (e: React.MouseEvent) => {
        if(isProcessing || !imgRef.current) return;
        const { x, y, domX, domY } = getMousePos(e);
        const imgW = imgRef.current.width;
        const imgH = imgRef.current.height;

        setStartPos({ x: domX, y: domY });

        if (activeTool === 'MAGIC_WAND') {
            setIsProcessing(true);
            try {
                const result = await geminiService.segmentElement(currentSrc, x, y);
                if (result.points && result.points.length > 2) {
                    const newLayer: DesignLayer = {
                        id: `mask-${Date.now()}`,
                        type: 'POLYGON',
                        category: 'ASSET',
                        depthZone: 'FOREGROUND',
                        name: 'AI Segment',
                        prompt: 'Detected Object',
                        role: 'GENERATE',
                        status: 'DRAFT',
                        isVisible: true,
                        isLocked: false,
                        points: result.points,
                        attributes: { opacity: 100 }
                    };
                    const newLayers = [...layers, newLayer];
                    setLayers(newLayers);
                    addToHistory(newLayers, history[historyIndex].imageBase64);
                    setSelectedLayerId(newLayer.id);
                    setActiveTool('SELECT');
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
            if (activeTool === 'MAGIC_WAND') cursor = 'crosshair';
            if (activeTool === 'PAN' || isSpacePressed) cursor = 'grab';

            if (selectedLayerId) {
                const layer = layers.find(l => l.id === selectedLayerId);
                if (layer && !layer.isLocked) {
                    if (layer.box && activeTool === 'SELECT') {
                        const handles = getLayerResizeHandles(layer, imgW, imgH);
                        const hs = (HANDLE_SIZE / scale) * 2;
                        const hit = handles.find(h => Math.abs(h.x - x) < hs && Math.abs(h.y - y) < hs);
                        if (hit) cursor = 'pointer';
                        else if (isPointInBox(x, y, layer, imgW, imgH)) cursor = 'move';
                    }
                }
            }
            setHoverCursor(cursor);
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
                    name: 'New Furniture',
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
                    attributes: { opacity: 100 }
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
                onNotify("Reference photo match attached to layer.", 'SUCCESS');
            };
            reader.readAsDataURL(file);
        }
    };
    
    const handleAutoDetect = async () => {
        setIsProcessing(true);
        try {
            const { layers: newLayers } = await geminiService.analyzeSceneStructure(image.originalBase64);
            setLayers(newLayers);
            onUpdateLayers(newLayers);
            onNotify("Room architecture detected!", 'SUCCESS');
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
                onNotify("Converted to Perspective Polygon.", 'INFO');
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
            const maskImage = generateMask();
            
            const stagedBase64 = await geminiService.renderFullScene(
                currentBase64, 
                layers, 
                image.userInputs.roomType, 
                undefined,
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

    const selectedLayer = layers.find(l => l.id === selectedLayerId);
    
    const tools = [
        { id: 'SELECT', icon: CursorArrowRippleIcon, label: 'Select (V)' },
        { id: 'MAGIC_WAND', icon: SparklesIcon, label: 'Magic Wand (W)' },
        { id: 'DRAW_BOX', icon: PlusIcon, label: '3D Box (B)' },
        { id: 'POLYGON', icon: PencilSquareIcon, label: 'Pen Tool (P)' },
        { id: 'PAN', icon: HandRaisedIcon, label: 'Hand (H)' },
    ];

    const structureLayers = layers.filter(l => l.category === 'STRUCTURE');
    const assetLayers = layers.filter(l => l.category === 'ASSET');

    return (
        <div className="fixed inset-0 z-[200] flex flex-col bg-slate-950 text-white font-sans overflow-hidden">
            
            {/* TOP CONTEXTUAL OPTIONS BAR (HUD) */}
            <div className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shrink-0 z-30 shadow-md">
                <div className="flex items-center gap-6">
                    <button onClick={onClose} className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-xs font-bold uppercase tracking-wider">
                        <ArrowLeftOnRectangleIcon className="h-5 w-5" /> Exit Studio
                    </button>
                    <div className="h-5 w-px bg-slate-800" />
                    
                    <div className="flex items-center gap-2">
                        <button onClick={handleUndo} disabled={historyIndex === 0} className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300">
                            <ArrowUturnLeftIcon className="h-4 w-4" />
                        </button>
                        <button onClick={handleRedo} disabled={historyIndex === history.length - 1} className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-30 text-slate-300">
                            <ArrowUturnRightIcon className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="h-5 w-px bg-slate-800" />

                    {/* Active Tool Badge */}
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-full uppercase">
                        <AdjustmentsHorizontalIcon className="h-4 w-4" /> Tool: {activeTool}
                    </div>
                </div>

                <div className="flex items-center gap-6">
                    {/* Grid Snap & Structure Overlay */}
                    <button onClick={() => setSnapToGrid(!snapToGrid)} className={`text-xs font-bold px-3 py-1 rounded-full border transition-all ${snapToGrid ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'}`}>
                        Grid Snap: {snapToGrid ? 'ON' : 'OFF'}
                    </button>
                    <button onClick={() => setShowStructure(!showStructure)} className={`text-xs font-bold px-3 py-1 rounded-full border transition-all flex items-center gap-1.5 ${showStructure ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'}`}>
                        {showStructure ? <EyeIcon className="h-3.5 w-3.5" /> : <EyeSlashIcon className="h-3.5 w-3.5" />} Structure Layer
                    </button>

                    <div className="h-5 w-px bg-slate-800" />

                    {/* Zoom HUD */}
                    <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1 rounded-lg text-xs font-mono text-slate-300">
                        <button onClick={() => setScale(s => Math.max(0.2, s - 0.15))}><MagnifyingGlassMinusIcon className="h-4 w-4 text-slate-400 hover:text-white" /></button>
                        <span>{Math.round(scale * 100)}%</span>
                        <button onClick={() => setScale(s => Math.min(4, s + 0.15))}><MagnifyingGlassPlusIcon className="h-4 w-4 text-slate-400 hover:text-white" /></button>
                    </div>
                </div>
            </div>

            <div className="flex-grow flex relative overflow-hidden">

                {/* LEFT FLOATING PRO TOOL DOCK */}
                <div className="w-16 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-4 gap-3 z-20 shrink-0 shadow-xl">
                    {tools.map(t => (
                        <div key={t.id} className="relative group flex flex-col items-center w-full px-2">
                            <button 
                                onClick={() => setActiveTool(t.id as any)} 
                                className={`p-3 rounded-xl transition-all w-full flex justify-center ${activeTool === t.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
                            >
                                <t.icon className="h-5 w-5"/>
                            </button>
                            {/* Tooltip */}
                            <div className="absolute left-16 top-2 bg-slate-900 text-white text-[11px] font-bold px-2.5 py-1 rounded-md border border-slate-700 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                                {t.label}
                            </div>
                        </div>
                    ))}
                </div>

                {/* CENTER INTERACTIVE CANVAS */}
                <div ref={containerRef} className="flex-grow relative flex items-center justify-center bg-slate-950 overflow-hidden" style={{ cursor: hoverCursor }}>
                     <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onWheel={handleWheel} className="absolute inset-0 shadow-2xl" />
                     
                     {/* 3D Axis Indicator (HUD) */}
                     <div className="absolute top-4 right-4 bg-slate-900/80 backdrop-blur border border-slate-800 p-2.5 rounded-xl flex items-center gap-3 text-[10px] font-mono text-slate-400 pointer-events-none shadow-lg">
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"/> X (Horiz)</div>
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500"/> Y (Vert)</div>
                        <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"/> Z (Depth)</div>
                     </div>

                     {isProcessing && (
                        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center flex-col gap-4 pointer-events-none z-50 animate-in fade-in duration-200">
                             <ArrowPathIcon className="h-14 w-14 animate-spin text-indigo-500" />
                             <p className="text-white font-black text-xl tracking-wide animate-pulse">Rendering AI Studio Scene...</p>
                         </div>
                     )}
                </div>

                {/* RIGHT TABBED INSPECTOR DOCK */}
                <div className="w-96 bg-slate-900 border-l border-slate-800 flex flex-col h-full shrink-0 shadow-2xl z-20">
                    
                    {/* INSPECTOR TAB NAV */}
                    <div className="h-12 border-b border-slate-800 flex items-center bg-slate-950">
                        <button onClick={() => setInspectorTab('LAYERS')} className={`flex-1 flex items-center justify-center gap-2 text-xs font-bold uppercase h-full border-b-2 transition-all ${inspectorTab === 'LAYERS' ? 'border-indigo-500 text-indigo-400 bg-slate-900' : 'border-transparent text-slate-400 hover:text-white'}`}>
                            <LayersTabIcon className="h-4 w-4" /> Layers ({layers.length})
                        </button>
                        <button onClick={() => setInspectorTab('MATERIALS')} className={`flex-1 flex items-center justify-center gap-2 text-xs font-bold uppercase h-full border-b-2 transition-all ${inspectorTab === 'MATERIALS' ? 'border-indigo-500 text-indigo-400 bg-slate-900' : 'border-transparent text-slate-400 hover:text-white'}`}>
                            <SwatchIcon className="h-4 w-4" /> Materials
                        </button>
                        <button onClick={() => setInspectorTab('AI_PROPS')} className={`flex-1 flex items-center justify-center gap-2 text-xs font-bold uppercase h-full border-b-2 transition-all ${inspectorTab === 'AI_PROPS' ? 'border-indigo-500 text-indigo-400 bg-slate-900' : 'border-transparent text-slate-400 hover:text-white'}`}>
                            <AIPropsIcon className="h-4 w-4" /> AI Match
                        </button>
                    </div>

                    {/* TAB CONTENT AREA */}
                    <div className="flex-grow overflow-y-auto p-4 space-y-4">

                        {/* TAB 1: LAYERS LIST */}
                        {inspectorTab === 'LAYERS' && (
                            <div className="space-y-4">
                                <div>
                                    <div className="flex items-center justify-between mb-2 px-1">
                                        <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2 cursor-pointer" onClick={() => setExpandedGroups(prev => ({...prev, structure: !prev.structure}))}>
                                            <BuildingOfficeIcon className="h-4 w-4 text-emerald-400"/> Room Structure {expandedGroups.structure ? <ChevronDownIcon className="h-3 w-3"/> : <ChevronRightIcon className="h-3 w-3"/>}
                                        </h3>
                                    </div>
                                    {expandedGroups.structure && (
                                        <div className="space-y-1.5">
                                            {structureLayers.map(l => (
                                                <div key={l.id} onClick={() => setSelectedLayerId(l.id)} className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all border ${selectedLayerId === l.id ? 'bg-indigo-600/20 border-indigo-500 shadow-md' : 'bg-slate-950 border-slate-800 hover:border-slate-700'}`}>
                                                    <BuildingOfficeIcon className={`h-4 w-4 ${selectedLayerId === l.id ? 'text-indigo-400' : 'text-emerald-500'}`}/>
                                                    <span className={`text-xs flex-grow truncate ${selectedLayerId === l.id ? 'text-white font-bold' : 'text-slate-300'}`}>{l.name}</span>
                                                    <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(l.id); }} className="text-slate-500 hover:text-white">{l.isVisible ? <EyeIcon className="h-3.5 w-3.5"/> : <EyeSlashIcon className="h-3.5 w-3.5"/>}</button>
                                                    <button onClick={(e) => { e.stopPropagation(); toggleLayerLock(l.id); }} className="text-slate-500 hover:text-white">{l.isLocked ? <LockClosedIcon className="h-3.5 w-3.5"/> : <LockOpenIcon className="h-3.5 w-3.5"/>}</button>
                                                </div>
                                            ))}
                                            {structureLayers.length === 0 && (
                                                 <button onClick={handleAutoDetect} className="w-full py-3 bg-slate-950 border border-slate-800 border-dashed rounded-xl text-slate-400 hover:text-indigo-400 hover:border-indigo-500 text-xs font-bold flex items-center justify-center gap-2 transition-colors">
                                                    <ArrowPathIcon className="h-4 w-4"/> Auto-Detect Room Structure
                                                 </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div>
                                     <div className="flex items-center justify-between mb-2 px-1 mt-4">
                                        <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2 cursor-pointer" onClick={() => setExpandedGroups(prev => ({...prev, assets: !prev.assets}))}>
                                            <CubeIcon className="h-4 w-4 text-amber-400"/> Furniture & Assets {expandedGroups.assets ? <ChevronDownIcon className="h-3 w-3"/> : <ChevronRightIcon className="h-3 w-3"/>}
                                        </h3>
                                    </div>
                                     {expandedGroups.assets && (
                                        <div className="space-y-1.5">
                                            {assetLayers.map(l => (
                                                <div key={l.id} onClick={() => setSelectedLayerId(l.id)} className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all border ${selectedLayerId === l.id ? 'bg-indigo-600/20 border-indigo-500 shadow-md' : 'bg-slate-950 border-slate-800 hover:border-slate-700'}`}>
                                                    <CubeIcon className={`h-4 w-4 ${selectedLayerId === l.id ? 'text-indigo-400' : 'text-amber-400'}`}/>
                                                    <span className={`text-xs flex-grow truncate ${selectedLayerId === l.id ? 'text-white font-bold' : 'text-slate-300'}`}>{l.name}</span>
                                                    <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(l.id); }} className="text-slate-500 hover:text-white">{l.isVisible ? <EyeIcon className="h-3.5 w-3.5"/> : <EyeSlashIcon className="h-3.5 w-3.5"/>}</button>
                                                    <button onClick={(e) => { e.stopPropagation(); toggleLayerLock(l.id); }} className="text-slate-500 hover:text-white">{l.isLocked ? <LockClosedIcon className="h-3.5 w-3.5"/> : <LockOpenIcon className="h-3.5 w-3.5"/>}</button>
                                                </div>
                                            ))}
                                            {assetLayers.length === 0 && <div className="text-xs text-slate-500 italic px-2">No custom items added. Use "3D Box Tool" or "Magic Wand".</div>}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* TAB 2: MATERIALS & FINISHES */}
                        {inspectorTab === 'MATERIALS' && (
                            <div className="space-y-4">
                                {selectedLayer ? (
                                    <>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-400 uppercase">Material Texture Presets</label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {MATERIAL_PRESETS.map(m => (
                                                    <button 
                                                        key={m.value} 
                                                        onClick={() => updateLayerAttribute(selectedLayer.id, { materialType: m.value })}
                                                        className={`p-2.5 text-xs font-bold rounded-xl border text-left transition-all ${selectedLayer.attributes?.materialType === m.value ? 'bg-indigo-600 border-indigo-400 text-white shadow-md' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}
                                                    >
                                                        {m.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-2 pt-2 border-t border-slate-800">
                                            <label className="text-xs font-bold text-slate-400 uppercase">Paint Brands & Swatches</label>
                                            {PAINT_BRANDS.map(brand => (
                                                <div key={brand.name} className="space-y-1.5">
                                                    <span className="text-[11px] font-bold text-slate-500">{brand.name}</span>
                                                    <div className="grid grid-cols-4 gap-2">
                                                        {brand.colors.map(c => (
                                                            <button 
                                                                key={c.label}
                                                                onClick={() => updateLayerAttribute(selectedLayer.id, { brand: brand.name, colorName: c.label, colorHex: c.hex })}
                                                                className={`flex flex-col items-center p-1.5 rounded-lg border transition-all ${selectedLayer.attributes?.colorHex === c.hex ? 'border-indigo-500 ring-2 ring-indigo-500/50' : 'border-slate-800'}`}
                                                            >
                                                                <span className="w-full h-6 rounded-md shadow-inner" style={{ backgroundColor: c.hex }} />
                                                                <span className="text-[9px] font-bold text-slate-400 mt-1 truncate w-full text-center">{c.label}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="space-y-2 pt-2 border-t border-slate-800">
                                            <label className="text-xs font-bold text-slate-400 uppercase">Surface Finish</label>
                                            <div className="grid grid-cols-3 gap-2">
                                                {FINISHES.map(f => (
                                                    <button 
                                                        key={f} 
                                                        onClick={() => updateLayerAttribute(selectedLayer.id, { finish: f })}
                                                        className={`p-2 text-xs font-bold rounded-lg border text-center transition-all ${selectedLayer.attributes?.finish === f ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}
                                                    >
                                                        {f}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="py-12 text-center text-slate-500 text-xs font-bold uppercase tracking-wider">
                                        Select a layer to edit materials & swatches
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 3: AI & REFERENCE PHOTO MATCH */}
                        {inspectorTab === 'AI_PROPS' && (
                            <div className="space-y-4">
                                {selectedLayer ? (
                                    <>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-400 uppercase">Furniture & Object Type</label>
                                            <select 
                                                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white outline-none focus:border-indigo-500"
                                                value={selectedLayer.attributes?.objectType || ''}
                                                onChange={(e) => updateLayerAttribute(selectedLayer.id, { objectType: e.target.value })}
                                            >
                                                {FURNITURE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>

                                        <div className="space-y-2 pt-2 border-t border-slate-800">
                                            <label className="text-xs font-bold text-slate-400 uppercase flex items-center gap-1.5">
                                                <PhotoIcon className="h-4 w-4 text-indigo-400"/> Visual Reference Photo Match
                                            </label>
                                            <p className="text-[11px] text-slate-500 leading-tight">
                                                Upload a photo of a real sofa, table, or texture. AI will clone its style into this bounding region.
                                            </p>
                                            {selectedLayer.attributes?.referenceImage ? (
                                                <div className="relative w-full h-32 rounded-xl overflow-hidden border border-indigo-500 shadow-md">
                                                    <img src={selectedLayer.attributes.referenceImage} className="w-full h-full object-cover" />
                                                    <button onClick={() => updateLayerAttribute(selectedLayer.id, { referenceImage: undefined })} className="absolute top-2 right-2 bg-rose-600 hover:bg-rose-500 text-white p-1 rounded-lg">
                                                        <TrashIcon className="h-4 w-4"/>
                                                    </button>
                                                </div>
                                            ) : (
                                                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-800 hover:border-indigo-500/50 bg-slate-950 rounded-xl text-slate-400 text-xs font-bold cursor-pointer transition-colors">
                                                    <PhotoIcon className="h-8 w-8 text-indigo-500 mb-2" />
                                                    Upload Reference Photo
                                                    <input type="file" accept="image/*" className="hidden" onChange={handleReferenceUpload} />
                                                </label>
                                            )}
                                        </div>

                                        {selectedLayer.type === 'BOX_ADD' && (
                                            <button onClick={convertToPolygon} className="w-full py-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 text-indigo-400 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors mt-4">
                                                <PencilSquareIcon className="h-4 w-4"/> Convert to 4-Point Perspective Polygon
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <div className="py-12 text-center text-slate-500 text-xs font-bold uppercase tracking-wider">
                                        Select a layer to configure AI photo match
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* FOOTER RENDER ACTION BUTTON */}
                    <div className="p-4 border-t border-slate-800 bg-slate-950 space-y-2">
                        <button 
                            onClick={handleGlobalRender}
                            className="w-full py-4 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white rounded-2xl font-black text-sm uppercase tracking-wider shadow-lg shadow-indigo-900/50 flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                        >
                            <SparklesIcon className="h-5 w-5"/> Render 4K Studio Scene (3 Credits)
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};