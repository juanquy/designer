import React, { useState, useCallback, useRef, useEffect } from 'react';
import { 
  CloudArrowUpIcon, SparklesIcon, HomeModernIcon, ArrowPathIcon, CheckCircleIcon, 
  TrashIcon, ArrowLeftOnRectangleIcon, PlusIcon, LockClosedIcon, ArrowRightOnRectangleIcon, 
  BuildingOfficeIcon, ExclamationTriangleIcon, 
  InformationCircleIcon, EnvelopeIcon, PencilSquareIcon, 
  BookOpenIcon, ViewfinderCircleIcon, CursorArrowRaysIcon,
  RectangleGroupIcon, EyeSlashIcon, EyeIcon, BriefcaseIcon, UserPlusIcon,
  CursorArrowRippleIcon, SwatchIcon, ShieldCheckIcon, CurrencyDollarIcon, KeyIcon, BoltIcon, XMarkIcon,
  PhotoIcon, NoSymbolIcon, CubeIcon, MapIcon, AdjustmentsHorizontalIcon, BeakerIcon, UsersIcon,
  CreditCardIcon, CommandLineIcon, ArchiveBoxIcon, StopCircleIcon, ChatBubbleBottomCenterTextIcon,
  WrenchScrewdriverIcon, PaintBrushIcon, PowerIcon, MagnifyingGlassPlusIcon, ArrowDownTrayIcon,
  ArrowsRightLeftIcon, LightBulbIcon, QuestionMarkCircleIcon, ArrowUturnLeftIcon, LinkIcon, PlayCircleIcon,
  CheckIcon, LinkSlashIcon, Square2StackIcon
} from '@heroicons/react/24/outline';
import { StagedImage, ProcessingStatus, CreditPackage, AppUser, LogEntry, DesignLayer, UserRole, DesignTool, ProjectContext, UserInputs } from './types';
import { geminiService, StagingMode } from './services/geminiService';
import { storageService } from './services/storageService';
import { logger } from './services/loggerService';
import { userService } from './services/userService';
import { AdminPanel } from './AdminPanel';
import { LandingPage } from './LandingPage';
import { HelpModal } from './HelpSystem';
import { DesignCanvas } from './DesignCanvas';

// --- STYLES & PROMPTS ---
const DESIGN_PRESETS = [
    { id: 'modern', label: 'Modern', colors: 'Neutral, White, Black, Oak', description: 'Clean lines, minimalism, natural light.' },
    { id: 'scandinavian', label: 'Scandinavian', colors: 'White, Grey, Light Wood, Soft Pastels', description: 'Functional, cozy, hygge, light and airy.' },
    { id: 'industrial', label: 'Industrial', colors: 'Grey, Black, Brick, Metal, Cognac Leather', description: 'Raw materials, exposed pipes, loft style.' },
    { id: 'bohemian', label: 'Bohemian', colors: 'Earth tones, Green, Terracotta, Patterned Rugs', description: 'Eclectic, plants, textured fabrics, relaxed.' },
    { id: 'mid-century', label: 'Mid-Century Modern', colors: 'Mustard, Teal, Walnut, Orange', description: 'Organic curves, retro vibe, functional.' },
    { id: 'minimalist', label: 'Minimalist', colors: 'Monochrome, White, Beige, Slate', description: 'Simplicity, functionality, no clutter.' },
    { id: 'farmhouse', label: 'Modern Farmhouse', colors: 'White, Black, Reclaimed Wood, Navy', description: 'Rustic charm with modern amenities.' },
    { id: 'coastal', label: 'Coastal', colors: 'Blue, White, Sand, Driftwood', description: 'Airy, breezy, beach-inspired.' },
    { id: 'luxury', label: 'Modern Luxury', colors: 'Gold, Black, Velvet, Marble, Cream', description: 'High-end finishes, sophisticated, elegant.' },
];

const ROOM_CATEGORIES = [
    { category: "Core Living Spaces", types: ["Living Room", "Family Room", "Great Room", "Dining Room", "Kitchen", "Breakfast Nook", "Pantry", "Entryway / Foyer", "Hallway", "Staircase", "Landing"] },
    { category: "Bedrooms & Sleeping", types: ["Primary / Master Bedroom", "Children's Bedroom", "Guest Bedroom", "Nursery", "Bedroom with En-suite", "Dormitory"] },
    { category: "Bathrooms", types: ["Full Bathroom", "Half-bath / Powder Room", "Jack-and-Jill Bathroom", "Ensuite Bathroom", "Wet Room", "Toilet / Water Closet", "Dressing Area"] },
    { category: "Clothing & Storage", types: ["Walk-in Closet", "Wardrobe", "Coat Closet", "Dressing Room", "Attic Storage"] },
    { category: "Work & Study", types: ["Home Office", "Library", "Craft / Hobby Room", "Sewing Room", "Art Studio", "Workshop", "Tech Room"] },
    { category: "Entertainment", types: ["Home Theater", "Game Room", "Playroom", "Music Room", "Bar / Lounge", "Billiard Room", "Home Gym", "Yoga / Meditation Room"] },
    { category: "Utility & Operations", types: ["Laundry Room", "Utility Room", "Boiler Room", "Storage Room", "Server Closet"] },
    { category: "Vehicle & Garage", types: ["Garage", "Carport", "Garage Workshop", "Bike Storage", "Mudroom"] },
    { category: "Indoor-Outdoor", types: ["Sunroom", "Enclosed Porch", "Screened Porch", "Veranda", "Covered Patio", "Terrace", "Balcony", "Courtyard"] }
];

export interface RealtorPromptCategory {
    category: string;
    prompts: string[];
}

const REALTOR_PROMPT_LIBRARY: RealtorPromptCategory[] = [
    {
        category: "Living Room",
        prompts: [
            "Add a luxury boucle sectional sofa with neutral accent pillows",
            "Place a large textured area rug and sleek glass coffee table",
            "Hang a bold abstract canvas art piece on the main focal wall",
            "Add tall indoor fiddle-leaf fig plants in ceramic planters",
            "Install sheer linen curtains to maximize natural window light",
            "Create a cozy reading nook with a leather armchair and brass floor lamp"
        ]
    },
    {
        category: "Bedroom",
        prompts: [
            "Add a king-size upholstered bed with layered crisp white linens and throw blankets",
            "Place matching oak nightstands with warm ceramic table lamps",
            "Add a plush geometric wool area rug beneath the bed frame",
            "Hang minimalist framed artwork above the headboard",
            "Add a stylish velvet bench at the foot of the bed"
        ]
    },
    {
        category: "Kitchen & Dining",
        prompts: [
            "Add a solid oak dining table with 6 contemporary chairs",
            "Place a decorative marble fruit bowl and fresh floral centerpiece",
            "Install modern warm pendant lights over the kitchen island",
            "Add stylish leather barstools under the counter overhang",
            "Add a sleek wooden sideboard buffet with brass decor accents"
        ]
    },
    {
        category: "Home Office",
        prompts: [
            "Add an executive walnut writing desk with an ergonomic leather chair",
            "Place a tall built-in bookshelf filled with organized books and decor",
            "Add a warm brass task desk lamp and a woven area rug",
            "Hang inspirational framed wall art behind the desk for video calls"
        ]
    },
    {
        category: "Outdoor & Patio",
        prompts: [
            "Add a teak outdoor lounge sectional with weather-resistant cushions",
            "Place a fire pit coffee table with warm ambient outdoor lighting",
            "Add a 6-person outdoor dining set with market umbrella",
            "Add potted tropical plants and string lights across the patio space"
        ]
    },
    {
        category: "Bathroom & Spa",
        prompts: [
            "Add plush rolled white spa towels and a bamboo bath caddy",
            "Place a eucalyptus greenery vase and luxury soap dispensers on vanity",
            "Add a round LED backlit vanity mirror and warm wall sconces"
        ]
    },
    {
        category: "Realtor Wall & Floor Upgrades",
        prompts: [
            "Brighten room lighting with warm natural afternoon sunlight glow",
            "Refinish flooring with clean modern light oak hardwood texture",
            "Apply fresh coat of Sherwin-Williams Alabaster warm white paint to walls"
        ]
    }
];

const DEFAULT_USER_INPUTS: UserInputs = {
    roomType: 'Living Room',
    style: 'Modern',
    preferredColors: 'Neutral, White, Black, Oak',
    updateAppliances: false,
    enhanceQuality: true,
    removeFurniture: false,
    lightingBrightness: 'Medium',
    lightingWarmth: 'Neutral',
    addVirtualLighting: false,
    customPrompt: '',
    stagingFocus: 'FULL'
};

const stringToColor = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
};

const resizeImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const maxDim = 1500; 
                let width = img.width;
                let height = img.height;
                if (width > height) { if (width > maxDim) { height *= maxDim / width; width = maxDim; } } 
                else { if (height > maxDim) { width *= maxDim / height; height = maxDim; } }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (ctx) { ctx.drawImage(img, 0, 0, width, height); resolve(canvas.toDataURL('image/jpeg', 0.85)); } 
                else { reject(new Error("Canvas context failed")); }
            };
            img.src = event.target?.result as string;
        };
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
};

const Toast: React.FC<{ toast: { show: boolean; message: string; type: 'SUCCESS'|'ERROR'|'INFO'|'WARNING' }; onClose: () => void }> = ({ toast, onClose }) => {
  useEffect(() => { if (toast.show) { const timer = setTimeout(onClose, 5000); return () => clearTimeout(timer); } }, [toast.show, onClose]);
  if (!toast.show) return null;
  const styles = { SUCCESS: 'bg-emerald-500/90 border-emerald-400', ERROR: 'bg-rose-500/90 border-rose-400', INFO: 'bg-slate-800/90 border-slate-600', WARNING: 'bg-amber-500/90 border-amber-400' };
  const Icon = toast.type === 'SUCCESS' ? CheckCircleIcon : toast.type === 'ERROR' ? ExclamationTriangleIcon : toast.type === 'WARNING' ? ExclamationTriangleIcon : InformationCircleIcon;
  return (
    <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[300] animate-in slide-in-from-top-4 fade-in duration-300 pointer-events-none">
       <div className={`${styles[toast.type]} text-white px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center space-x-4 min-w-[320px] max-w-lg pointer-events-auto`}>
          <Icon className="h-6 w-6 shrink-0" /><p className="font-bold text-sm flex-grow">{toast.message}</p><button onClick={onClose}><XMarkIcon className="h-5 w-5" /></button>
       </div>
    </div>
  );
};

const ConfirmDialog: React.FC<{ state: { show: boolean; title: string; message: string; onConfirm: () => void; }; onClose: () => void }> = ({ state, onClose }) => {
    if (!state.show) return null;
    return (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full animate-in zoom-in-95">
                <div className="flex items-center gap-3 mb-4 text-white"><ExclamationTriangleIcon className="h-6 w-6 text-amber-500"/><h3 className="text-lg font-bold">{state.title}</h3></div>
                <p className="text-slate-400 text-sm mb-6 whitespace-pre-line">{state.message}</p>
                <div className="flex gap-3 justify-end"><button onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-800 text-white font-bold text-xs">Cancel</button><button onClick={() => { state.onConfirm(); onClose(); }} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold text-xs shadow-lg">Confirm</button></div>
            </div>
        </div>
    );
};

const BuyCreditsModal: React.FC<{ show: boolean; onClose: () => void }> = ({ show, onClose }) => { 
    const [packages, setPackages] = useState<CreditPackage[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => { 
        if(show) {
            setLoading(true);
            userService.getPackages()
                .then(setPackages)
                .finally(() => setLoading(false));
        }
    }, [show]);

    if (!show) return null; 
    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-8 max-w-4xl w-full shadow-2xl relative overflow-hidden min-h-[400px] flex flex-col">
                <button onClick={onClose} className="absolute top-6 right-6 text-slate-500 hover:text-white transition-colors"><XMarkIcon className="h-6 w-6"/></button>
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-black text-white mb-2 tracking-tight">Boost Your Design Power</h2>
                    <p className="text-slate-400">Select a package to add credits to your account instantly.</p>
                </div>
                
                {loading ? (
                    <div className="flex-grow flex items-center justify-center">
                        <ArrowPathIcon className="h-12 w-12 text-indigo-500 animate-spin"/>
                    </div>
                ) : packages.length === 0 ? (
                    <div className="flex-grow flex flex-col items-center justify-center text-slate-500">
                        <ExclamationTriangleIcon className="h-12 w-12 mb-2 opacity-50"/>
                        <p>No packages currently available.</p>
                        <p className="text-sm">Please contact support.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {packages.map(pkg => (
                            <div key={pkg.id} className={`p-6 rounded-2xl border flex flex-col items-center text-center transition-all ${pkg.popular ? 'bg-indigo-600/10 border-indigo-500 ring-2 ring-indigo-500/20' : 'bg-slate-800/50 border-slate-700 hover:border-slate-500'}`}>
                                {pkg.popular && <span className="bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full mb-4">Most Popular</span>}
                                <h3 className="text-white font-bold text-lg mb-1">{pkg.name}</h3>
                                <div className="text-4xl font-black text-white mb-4">${pkg.price}<span className="text-sm text-slate-500 font-normal ml-1">USD</span></div>
                                <div className="flex items-center gap-2 text-indigo-400 font-bold mb-6 bg-indigo-500/10 px-4 py-1.5 rounded-full text-sm"><BoltIcon className="h-4 w-4"/> {pkg.credits} Credits</div>
                                {pkg.stripeLink ? (
                                    <a href={pkg.stripeLink} target="_blank" rel="noopener noreferrer" className="w-full py-3 bg-white text-black font-black rounded-xl hover:bg-slate-200 transition-all shadow-lg text-sm uppercase">Get Started</a>
                                ) : (
                                    <button disabled className="w-full py-3 bg-slate-700 text-slate-500 font-black rounded-xl text-sm uppercase cursor-not-allowed">Coming Soon</button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                <p className="text-center text-[10px] text-slate-600 mt-auto pt-8 uppercase font-bold tracking-widest">Secure payments powered by Stripe</p>
            </div>
        </div>
    ); 
};

const ResumeDialog: React.FC<{ show: boolean; onResume: () => void; onStartNew: () => void }> = ({ show, onResume, onStartNew }) => { if (!show) return null; return <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/90 backdrop-blur-md"><div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 max-w-md w-full text-center"><ArchiveBoxIcon className="h-12 w-12 text-indigo-500 mx-auto mb-4"/><h2 className="text-2xl font-bold text-white mb-2">Resume Session?</h2><div className="flex gap-4"><button onClick={onStartNew} className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-400 hover:bg-slate-800 font-bold">Start New</button><button onClick={onResume} className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold">Resume</button></div></div></div>; };

const ImageComparisonModal: React.FC<{ original: string; staged?: string; onClose: () => void; }> = ({ original, staged, onClose }) => {
    const [sliderPosition, setSliderPosition] = useState(50);
    const [isDragging, setIsDragging] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const handleMove = (clientX: number) => { if (!containerRef.current) return; const rect = containerRef.current.getBoundingClientRect(); const x = Math.max(0, Math.min(clientX - rect.left, rect.width)); setSliderPosition((x / rect.width) * 100); };
    return (
        <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 animate-in fade-in duration-200">
            <div className="relative w-full max-w-6xl h-[85vh] bg-slate-900 rounded-3xl overflow-hidden flex flex-col shadow-2xl border border-slate-800">
                <div className="h-16 px-6 border-b border-slate-800 flex items-center justify-between bg-slate-950"><h3 className="text-lg font-bold text-white flex items-center gap-2"><ArrowsRightLeftIcon className="h-5 w-5 text-indigo-500"/> {staged ? 'Compare Results' : 'Original Photo'}</h3><div className="flex gap-3">{staged && <button onClick={() => {const l = document.createElement('a'); l.href = staged; l.download = `staged-${Date.now()}.png`; l.click();}} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold flex items-center gap-2"><ArrowDownTrayIcon className="h-4 w-4"/> Download</button>}<button onClick={onClose} className="p-2 bg-slate-800 text-slate-300 rounded-lg"><XMarkIcon className="h-5 w-5"/></button></div></div>
                <div ref={containerRef} className="flex-grow relative cursor-ew-resize select-none overflow-hidden bg-black" onMouseDown={() => setIsDragging(true)} onMouseUp={() => setIsDragging(false)} onMouseMove={(e) => isDragging && handleMove(e.clientX)}><img src={original} className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"/>{staged && (<><div className="absolute inset-0 overflow-hidden" style={{ width: `${sliderPosition}%`, borderRight: '2px solid white' }}><img src={staged} className="absolute top-0 left-0 w-full h-full object-contain pointer-events-none select-none max-w-none" style={{ width: containerRef.current?.offsetWidth, height: containerRef.current?.offsetHeight }}/></div><div className="absolute top-0 bottom-0 w-1 bg-white cursor-ew-resize shadow-[0_0_20px_rgba(0,0,0,0.5)] flex items-center justify-center" style={{ left: `${sliderPosition}%` }}><div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg transform -translate-x-0.5"><ArrowsRightLeftIcon className="h-4 w-4 text-slate-900"/></div></div></>)}</div>
            </div>
        </div>
    );
};

export const App: React.FC = () => {
    const [user, setUser] = useState<AppUser | null>(null);
    const [view, setView] = useState<'AUTH' | 'UPLOAD' | 'STAGING'>('AUTH');
    const [images, setImages] = useState<StagedImage[]>([]);
    const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
    const [canvasImageId, setCanvasImageId] = useState<string | null>(null);
    const [comparisonImage, setComparisonImage] = useState<StagedImage | null>(null);
    const [showPromptLib, setShowPromptLib] = useState<string | null>(null);
    const [showBuyCredits, setShowBuyCredits] = useState(false);
    const [showAdmin, setShowAdmin] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [toast, setToast] = useState<{ show: boolean; message: string; type: 'SUCCESS'|'ERROR'|'INFO'|'WARNING' }>({ show: false, message: '', type: 'INFO' });
    const [confirmState, setConfirmState] = useState<{ show: boolean; title: string; message: string; onConfirm: () => void; }>({ show: false, title: '', message: '', onConfirm: () => {} });
    const [showResumeModal, setShowResumeModal] = useState(false);

    const activeCanvasImage = images.find(img => img.id === canvasImageId);
    const showToast = (message: string, type: 'SUCCESS'|'ERROR'|'INFO'|'WARNING' = 'INFO') => { setToast({ show: true, message, type }); };
    
    const persistImages = async (newImages: StagedImage[]) => { setImages(newImages); await storageService.saveImages(newImages); if (user) localStorage.setItem('estatevision_session_owner', user.email); };
    const handleLogout = async () => { if(user) userService.logoutUser(user.email); setUser(null); setImages([]); setCanvasImageId(null); setView('AUTH'); setShowResumeModal(false); };
    const handleLoginSuccess = async (u: AppUser) => { setUser(u); const lastUser = localStorage.getItem('estatevision_session_owner'); if (lastUser && lastUser !== u.email) { await storageService.clearAll(); setImages([]); localStorage.setItem('estatevision_session_owner', u.email); setView('UPLOAD'); return; } localStorage.setItem('estatevision_session_owner', u.email); const storedImages = await storageService.loadImages(); if (storedImages.length > 0) { setImages(storedImages); setShowResumeModal(true); } else { setView('UPLOAD'); } };
    const handleResumeSession = () => { setShowResumeModal(false); setView('STAGING'); showToast('Previous session restored', 'SUCCESS'); };
    const handleStartNewSession = async () => { setShowResumeModal(false); setImages([]); await storageService.clearAll(); setView('UPLOAD'); showToast('Started new project', 'INFO'); };
    
    // --- STRIPE PAYMENT HANDLER (AUTO-REFRESH) ---
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const purchasedTier = params.get('purchased');

        if (purchasedTier && user) {
            // Immediately clean URL to prevent double-processing on refresh
            window.history.replaceState({}, '', window.location.pathname);

            showToast('Payment Successful! Refreshing balance...', 'SUCCESS');

            // Instead of client-side logic, we just refresh the user details
            // The webhook should have updated the DB by now.
            // We retry a few times in case the webhook is slightly delayed.
            let attempts = 0;
            const checkBalance = async () => {
                if (attempts > 3) return;
                try {
                    const updatedUser = await userService.getUser(user.email);
                    if (updatedUser && updatedUser.credits > user.credits) {
                        setUser(updatedUser);
                        showToast(`Balance Updated! You have ${updatedUser.credits} credits.`, 'SUCCESS');
                    } else {
                        attempts++;
                        setTimeout(checkBalance, 2000); // Poll every 2 seconds
                    }
                } catch (e) { console.error("Balance refresh failed"); }
            };
            checkBalance();
        }
    }, [user]);

    const updateCardState = (id: string, updates: Partial<StagedImage>) => { setImages(prev => { const updated = prev.map(img => img.id === id ? { ...img, ...updates } : img); storageService.saveImages(updated); return updated; }); };
    const handleToggleSelection = (id: string) => { const newSet = new Set(selectedImageIds); if (newSet.has(id)) newSet.delete(id); else newSet.add(id); setSelectedImageIds(newSet); };
    const handleLinkSelected = () => { if (selectedImageIds.size < 2) { showToast("Select at least 2 images", 'ERROR'); return; } const groupId = `group_${Date.now()}`; setImages(prev => { const updated = prev.map(img => selectedImageIds.has(img.id) ? { ...img, groupId } : img); storageService.saveImages(updated); return updated; }); showToast("Images linked successfully", 'SUCCESS'); setSelectedImageIds(new Set()); };
    const handleUnlinkSelected = () => { setImages(prev => { const updated = prev.map(img => selectedImageIds.has(img.id) ? { ...img, groupId: undefined } : img); storageService.saveImages(updated); return updated; }); showToast("Images unlinked", 'INFO'); setSelectedImageIds(new Set()); };
    const handleAutoGroup = async () => { showToast("Detecting room groups...", 'INFO'); const groups = await geminiService.detectRoomGroups(images.map(i => ({ id: i.id, base64: i.originalBase64 }))); if (groups.length === 0) { showToast("No groups detected", 'INFO'); return; } setImages(prev => { let updated = [...prev]; groups.forEach(g => { g.imageIds.forEach(id => { const idx = updated.findIndex(img => img.id === id); if (idx !== -1) updated[idx] = { ...updated[idx], groupId: g.groupId }; }); }); storageService.saveImages(updated); return updated; }); showToast(`Created ${groups.length} groups`, 'SUCCESS'); };
    const handleResetCard = (id: string, e: React.MouseEvent) => { e.stopPropagation(); setConfirmState({ show: true, title: 'Remove Image', message: 'Are you sure you want to remove this image from the project?', onConfirm: () => { setImages(prev => { const updated = prev.filter(img => img.id !== id); storageService.saveImages(updated); return updated; }); } }); };
    const handleCardUpload = async (e: React.ChangeEvent<HTMLInputElement>, id: string) => { 
        if (!e.target.files?.[0]) return; 
        const file = e.target.files[0]; 
        const base64 = await resizeImage(file); 
        updateCardState(id, { originalUrl: base64, originalBase64: base64, fileName: file.name, status: ProcessingStatus.IDLE, layers: [] });
        const target = images.find(i => i.id === id);
        if (target) {
            ensureAnalysis({ ...target, originalBase64: base64, originalUrl: base64, status: ProcessingStatus.IDLE, layers: [] }).catch(() => {});
        }
    };
    const handleStyleChange = (id: string, styleId: string) => { const preset = DESIGN_PRESETS.find(p => p.id === styleId); if (preset) { const img = images.find(i => i.id === id); if(img) { updateCardState(id, { userInputs: { ...img.userInputs, style: styleId, preferredColors: preset.colors } }); } } };
    const addPromptFromLib = (id: string, prompt: string) => { const img = images.find(i => i.id === id); if (!img) return; const current = img.userInputs.customPrompt || ''; const newVal = current ? `${current}. ${prompt}` : prompt; updateCardState(id, { userInputs: { ...img.userInputs, customPrompt: newVal } }); setShowPromptLib(null); };

    const ensureAnalysis = async (img: StagedImage): Promise<StagedImage> => {
        if (img.status === ProcessingStatus.SCANNED || (img.layers && img.layers.length > 0)) { return img; }
        setImages(prev => prev.map(i => i.id === img.id ? { ...i, status: ProcessingStatus.ANALYZING } : i));
        try {
            const { analysis, layers } = await geminiService.analyzeSceneStructure(img.originalBase64);
            const detectedType = analysis.roomType || img.userInputs.roomType;
            const updated: StagedImage = { ...img, analysis, layers, status: ProcessingStatus.SCANNED, userInputs: { ...img.userInputs, roomType: detectedType } };
            setImages(prev => { const newList = prev.map(i => i.id === img.id ? updated : i); storageService.saveImages(newList); return newList; });
            return updated;
        } catch (e: any) {
            showToast(`Analysis failed: ${e.message}`, 'ERROR');
            const failed = { ...img, status: ProcessingStatus.FAILED, error: e.message };
            setImages(prev => prev.map(i => i.id === img.id ? failed : i));
            throw e;
        }
    };

    const handleGlobalUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const fileList = Array.from(files) as File[];
        const newImagesPromises = fileList.map(async (file, index) => {
             const base64 = await resizeImage(file);
            return { id: (Date.now() + index).toString(), originalUrl: base64, originalBase64: base64, status: ProcessingStatus.IDLE, fileName: file.name, userInputs: { ...DEFAULT_USER_INPUTS }, layers: [] } as StagedImage;
        });
        const newImages = await Promise.all(newImagesPromises);
        setImages(prev => { const updated = [...newImages, ...prev]; storageService.saveImages(updated); return updated; });
        if (user) localStorage.setItem('estatevision_session_owner', user.email);
        setView('STAGING'); 

        // Auto-detect room type via AI immediately upon upload
        newImages.forEach(img => {
            ensureAnalysis(img).catch(err => console.warn("Auto room detection error:", err));
        });
    };

    /**
     * Fix: Rename customInstruction to customLayoutInstruction in overrides type definition
     * to match StagedImage interface and correct reference on line 273.
     */
    const handleStage = async (
        targetId: string, 
        mode: StagingMode = 'STAGING', 
        overrideReference?: string, 
        overrideDna?: string, 
        options: { skipCharge?: boolean, suppressToast?: boolean } = {},
        overrides?: { layers?: DesignLayer[], layoutStrategy?: string, furnitureKit?: string, customLayoutInstruction?: string, negativePrompt?: string }
    ): Promise<{ stagedBase64: string, designDna: string } | null> => {
        let targetImage = images.find(img => img.id === targetId);
        if (!targetImage || !user) return null;
        if (!overrides?.layers && (!targetImage.layers || targetImage.layers.length === 0)) {
            try { targetImage = await ensureAnalysis(targetImage); } catch(e) { }
        }
        if (!options.skipCharge && user.credits < 1) { showToast("Insufficient credits!", 'ERROR'); return null; }
        setImages(prev => { const updated = prev.map(img => img.id === targetId ? { ...img, status: ProcessingStatus.RENDERING } : img); storageService.saveImages(updated); return updated; });
        try {
            let referenceBase64: string | undefined = overrideReference;
            let designDna: string | undefined = overrideDna;
            if (!referenceBase64 && targetImage.groupId) {
                const groupMaster = images.find(img => img.groupId === targetImage.groupId && img.id !== targetImage.id && img.status === ProcessingStatus.COMPLETED && img.stagedUrl);
                if (groupMaster) {
                    referenceBase64 = groupMaster.stagedUrl;
                    designDna = groupMaster.designDna;
                    if (!designDna && referenceBase64) designDna = await geminiService.extractStyleDNA(referenceBase64);
                }
            }
            const layersToUse = overrides?.layers || targetImage.layers || [];
            const strategyToUse = overrides?.layoutStrategy || targetImage.layoutStrategy;
            const kitToUse = overrides?.furnitureKit || targetImage.furnitureKit;
            const instructionToUse = overrides?.customLayoutInstruction || targetImage.customLayoutInstruction;
            const negativeToUse = overrides?.negativePrompt || targetImage.negativePrompt;
            const detectedProtectionList = layersToUse.filter(l => 
                l.category === 'STRUCTURE' && 
                ['door', 'window', 'entry', 'arch', 'fireplace', 'stair', 'sliding', 'exit', 'way', 'passage', 'frame', 'hall', 'closet', 'louver', 'doorway', 'vent', 'socket'].some(k => l.name.toLowerCase().includes(k))
            ).map(l => l.name);
            const stagedBase64 = await geminiService.stageRoom(targetImage.originalBase64, detectedProtectionList, targetImage.userInputs, false, mode, undefined, referenceBase64, designDna, layersToUse, strategyToUse, kitToUse, instructionToUse, negativeToUse);
            const newDna = await geminiService.extractStyleDNA(stagedBase64);
            setImages(prev => {
                const updated = prev.map(img => img.id === targetId ? { ...img, stagedUrl: stagedBase64, status: ProcessingStatus.COMPLETED, designDna: newDna } : img);
                storageService.saveImages(updated);
                return updated;
            });
            if (!options.skipCharge && user.role !== 'ADMIN' && !user.email.includes('admin')) { await userService.addCredits(user.email, -1); setUser(prev => prev ? { ...prev, credits: Math.max(0, prev.credits - 1) } : null); }
            if (!options.suppressToast) showToast("Staging Complete!", 'SUCCESS');
            return { stagedBase64, designDna: newDna };
        } catch (error: any) {
            showToast(error.message, 'ERROR');
            setImages(prev => { const updated = prev.map(img => img.id === targetId ? { ...img, status: ProcessingStatus.FAILED, error: error.message } : img); storageService.saveImages(updated); return updated; });
            return null;
        }
    };

    const handleProcessAll = async () => {
        let queueIds: string[] = [];
        if (selectedImageIds.size > 0) queueIds = images.filter(img => selectedImageIds.has(img.id) && img.status !== ProcessingStatus.COMPLETED && img.status !== ProcessingStatus.RENDERING).map(i => i.id);
        else queueIds = images.filter(img => img.originalUrl && img.status !== ProcessingStatus.COMPLETED && img.status !== ProcessingStatus.RENDERING).map(i => i.id);
        if (queueIds.length === 0) { showToast("No pending images!", 'INFO'); return; }
        const cost = queueIds.length;
        if (user && user.role !== 'ADMIN' && !user.email.includes('admin') && user.credits < cost) { showToast(`Need ${cost} credits.`, 'ERROR'); return; }
        setConfirmState({
            show: true, title: 'Batch Processing', message: `Staging ${queueIds.length} images.\nTotal Cost: ${cost} Credits.`,
            onConfirm: async () => {
                try {
                    showToast(`Starting batch for ${queueIds.length} images...`, 'INFO');
                    if (user.role !== 'ADMIN' && !user.email.includes('admin')) {
                        await userService.addCredits(user.email, -cost);
                        setUser(prev => prev ? { ...prev, credits: Math.max(0, prev.credits - cost) } : null);
                    }
                    const queueImages = images.filter(img => queueIds.includes(img.id));
                    const groupedQueue: Record<string, StagedImage[]> = {};
                    const ungroupedQueue: StagedImage[] = [];
                    queueImages.forEach(img => {
                        if (img.groupId) {
                            if (!groupedQueue[img.groupId]) groupedQueue[img.groupId] = [];
                            groupedQueue[img.groupId].push(img);
                        } else { ungroupedQueue.push(img); }
                    });
                    for (const img of ungroupedQueue) { await handleStage(img.id, 'STAGING', undefined, undefined, { skipCharge: true, suppressToast: true }); }
                    for (const groupId of Object.keys(groupedQueue)) {
                        const groupItems = groupedQueue[groupId];
                        const scannedItems: StagedImage[] = [];
                        for(const item of groupItems) {
                            try { scannedItems.push(await ensureAnalysis(item)); } catch (e) { scannedItems.push(item); }
                        }
                        let masterRef: string | undefined = undefined;
                        let masterDna: string | undefined = undefined;
                        for (let i = 0; i < scannedItems.length; i++) {
                            const result = await handleStage(scannedItems[i].id, 'STAGING', masterRef, masterDna, { skipCharge: true, suppressToast: true });
                            if (result && !masterRef) { masterRef = result.stagedBase64; masterDna = result.designDna; }
                        }
                    }
                    showToast("Batch complete!", 'SUCCESS');
                    setSelectedImageIds(new Set());
                } catch (globalError: any) { showToast(`Batch failed: ${globalError.message}`, 'ERROR'); }
            }
        });
    };

    const handleEnterAdvancedMode = async (imgId: string) => {
        let img = images.find(i => i.id === imgId);
        if (!img) return;
        if (img.status === ProcessingStatus.IDLE || !img.layers || img.layers.length === 0) {
            showToast("Initializing Design Environment...", 'INFO');
            try { 
                 img = await ensureAnalysis(img); 
                 if (!img.layers || img.layers.length === 0) { showToast("AI didn't detect initial objects. Please use 'Box Tool' to add them manually.", 'WARNING'); }
            } catch(e: any) { showToast("Auto-detection failed. You can add boxes manually.", 'WARNING'); }
        }
        setConfirmState({ show: true, title: 'Enter Advanced AI Designer?', message: 'This pro workspace allows for precise structural editing.\n\n⚠️ NOTE: Rendering in this mode costs 3 Credits.', onConfirm: () => setCanvasImageId(imgId) });
    };

    return (
        <div className="min-h-screen bg-black text-slate-200 font-sans selection:bg-indigo-500/30 overflow-hidden flex flex-col">
            <Toast toast={toast} onClose={() => setToast({ ...toast, show: false })} />
            <ConfirmDialog state={confirmState} onClose={() => setConfirmState({...confirmState, show: false})} />
            <BuyCreditsModal show={showBuyCredits} onClose={() => setShowBuyCredits(false)} />
            <ResumeDialog show={showResumeModal} onResume={handleResumeSession} onStartNew={handleStartNewSession} />
            {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
            {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
            {comparisonImage && <ImageComparisonModal original={comparisonImage.originalUrl} staged={comparisonImage.stagedUrl} onClose={() => setComparisonImage(null)} />}
            {activeCanvasImage && user && (<DesignCanvas image={activeCanvasImage} userCredits={user.role === 'ADMIN' || user.email.includes('admin') ? 999999 : user.credits} onClose={() => setCanvasImageId(null)} onNotify={showToast} onUpdateLayers={(layers) => { const updated = { ...activeCanvasImage, layers }; const newList = images.map(img => img.id === activeCanvasImage.id ? updated : img); persistImages(newList); }} onUpdateImage={(newBase64) => { const updated = { ...activeCanvasImage, stagedUrl: newBase64, originalBase64: newBase64 }; const newList = images.map(img => img.id === activeCanvasImage.id ? updated : img); persistImages(newList); }} onDeductCredits={async (amount) => { if (user.role !== 'ADMIN' && !user.email.includes('admin')) { await userService.addCredits(user.email, -amount); setUser(prev => prev ? { ...prev, credits: Math.max(0, prev.credits - amount) } : null); } }} />)}
            {view === 'AUTH' && <LandingPage onLoginSuccess={handleLoginSuccess} onNotify={showToast} />}
            {view !== 'AUTH' && user && (
                <>
                    <header className="h-20 border-b border-slate-800 bg-black flex items-center justify-between px-8 shrink-0 z-50">
                        <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setImages([]); setView('UPLOAD'); }}><div className="bg-indigo-600 h-10 w-10 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-900/50"><HomeModernIcon className="h-6 w-6 text-white"/></div><h1 className="font-black text-2xl tracking-tight text-white">EstateVision<span className="text-indigo-500">.ai</span></h1></div>
                        <div className="flex items-center gap-4">
                            {(user.role === 'ADMIN' || user.email.includes('admin')) && <button onClick={() => setShowAdmin(true)} className="px-4 py-2 bg-indigo-900/30 text-indigo-300 border border-indigo-500/30 rounded-full text-xs font-bold uppercase hover:bg-indigo-900/50"><ShieldCheckIcon className="h-4 w-4 inline mr-1"/> Admin</button>}
                            <label className="cursor-pointer px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full text-xs font-bold uppercase transition-all flex items-center gap-2 transform hover:scale-105"><CloudArrowUpIcon className="h-4 w-4" /> Upload New<input type="file" multiple accept="image/*" className="hidden" onChange={handleGlobalUpload} /></label>
                            <button onClick={() => setShowBuyCredits(true)} className="hidden md:flex items-center gap-2 px-4 py-2 bg-slate-900 rounded-full border border-slate-800 hover:border-amber-500/50"><CurrencyDollarIcon className="h-5 w-5 text-amber-400" /><span className="text-sm font-bold text-amber-100">{user.role === 'ADMIN' || user.email.includes('admin') ? '∞ Unlimited' : `${user.credits} Credits`}</span>{user.role !== 'ADMIN' && !user.email.includes('admin') && <PlusIcon className="h-3 w-3 text-amber-400 ml-1"/>}</button>
                            <button onClick={() => setShowHelp(true)} className="text-slate-400 hover:text-white"><QuestionMarkCircleIcon className="h-6 w-6" /></button>
                            <button onClick={handleLogout} className="text-sm font-bold text-slate-400 hover:text-white ml-4">Sign Out</button>
                        </div>
                    </header>
                    <main className="flex-grow flex flex-col relative bg-black overflow-hidden">
                        {view === 'UPLOAD' && (
                            <div className="absolute inset-0 flex items-center justify-center p-10">
                                <label className="group cursor-pointer flex flex-col items-center justify-center w-full max-w-2xl h-96 rounded-3xl border-2 border-dashed border-slate-800 bg-slate-900/20 hover:bg-slate-900/40 hover:border-indigo-500/50 transition-all duration-300">
                                    <div className="bg-slate-900 p-6 rounded-full mb-6 group-hover:scale-110 transition-transform shadow-xl"><CloudArrowUpIcon className="h-16 w-16 text-indigo-500" /></div>
                                    <h2 className="text-3xl font-bold text-white mb-2">Upload Room Photos</h2>
                                    <p className="text-slate-400 text-lg mb-8">Supported formats: JPG, PNG</p>
                                    <span className="px-8 py-3 bg-indigo-600 rounded-full text-white font-bold shadow-lg shadow-indigo-500/20 group-hover:bg-indigo-500 transition-colors">Select Files</span>
                                    <input type="file" multiple accept="image/*" className="hidden" onChange={handleGlobalUpload} />
                                </label>
                            </div>
                        )}
                        {view === 'STAGING' && (
                            <div className="flex-grow overflow-y-auto p-8">
                                {(selectedImageIds.size > 0 || images.length > 0) && (
                                    <div className="max-w-[1920px] mx-auto mb-6 flex justify-between items-center bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-700 shadow-xl sticky top-0 z-40">
                                        <div className="flex items-center gap-4">
                                            {selectedImageIds.size > 0 ? (
                                                <><span className="text-sm font-bold text-white bg-indigo-600 px-3 py-1 rounded-full">{selectedImageIds.size} Selected</span><button onClick={() => setSelectedImageIds(new Set())} className="text-xs text-slate-400 hover:text-white underline">Clear</button><div className="h-6 w-px bg-slate-700 mx-2"></div><button onClick={handleLinkSelected} className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-bold uppercase flex items-center gap-2"><LinkIcon className="h-4 w-4"/> Link as Same Room</button><button onClick={handleUnlinkSelected} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded-lg text-xs font-bold uppercase flex items-center gap-2"><LinkSlashIcon className="h-4 w-4"/> Unlink</button></>
                                            ) : (
                                                <><span className="text-sm text-slate-400 font-bold">Bulk Actions</span><button onClick={handleAutoGroup} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded-lg text-xs font-bold uppercase flex items-center gap-2"><Square2StackIcon className="h-4 w-4"/> Auto-Group Rooms</button></>
                                            )}
                                        </div>
                                        <button onClick={handleProcessAll} className="px-6 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white rounded-xl font-bold text-xs uppercase tracking-wide shadow-lg shadow-emerald-900/20 flex items-center gap-2 transition-all transform hover:scale-105"><PlayCircleIcon className="h-5 w-5"/> {selectedImageIds.size > 0 ? `Process Selected (${selectedImageIds.size})` : `Process Remaining`}</button>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 max-w-[1920px] mx-auto pb-20">
                                    {images.map((img) => (
                                        <div key={img.id} className={`w-full bg-slate-950 rounded-3xl border shadow-2xl overflow-visible flex flex-col relative animate-in fade-in zoom-in-95 duration-300 transition-all ${selectedImageIds.has(img.id) ? 'border-indigo-500 ring-2 ring-indigo-500/50' : 'border-slate-800 hover:border-slate-600'}`}>
                                            <div className="absolute top-3 right-3 z-50" onClick={(e) => { e.stopPropagation(); handleToggleSelection(img.id); }}><div className={`w-6 h-6 rounded-full border-2 cursor-pointer flex items-center justify-center transition-all ${selectedImageIds.has(img.id) ? 'bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-500/50' : 'bg-black/40 border-white/50 hover:bg-black/60 hover:border-white'}`}>{selectedImageIds.has(img.id) && <CheckIcon className="h-4 w-4 text-white"/>}</div></div>
                                            {img.groupId && <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-40 text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-lg flex items-center gap-1 border border-white/20 backdrop-blur-md" style={{ backgroundColor: stringToColor(img.groupId) }}><LinkIcon className="h-3 w-3"/> Linked View</div>}
                                            <div className={`relative aspect-[4/3] bg-black w-full group border-b border-slate-900 rounded-t-3xl overflow-hidden ${img.originalUrl ? 'cursor-pointer' : ''}`} onClick={() => img.originalUrl && setComparisonImage(img)}>
                                                {img.originalUrl ? (
                                                    <>
                                                        <img src={img.stagedUrl || img.originalUrl} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" alt="Staging Canvas"/>
                                                        {img.status === ProcessingStatus.ANALYZING && (<div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center z-30"><div className="relative mb-4"><div className="absolute inset-0 bg-indigo-500/30 rounded-full animate-ping"></div><div className="relative bg-slate-900 p-4 rounded-full border border-indigo-500/50 shadow-xl shadow-indigo-900/50"><CubeIcon className="h-8 w-8 text-indigo-400 animate-pulse"/></div></div><span className="text-white font-bold text-sm tracking-widest uppercase animate-pulse">Analyzing...</span></div>)}
                                                        {img.status !== ProcessingStatus.ANALYZING && <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]"><div className="bg-black/60 text-white px-4 py-2 rounded-full flex items-center gap-2 backdrop-blur-md border border-white/10"><MagnifyingGlassPlusIcon className="h-5 w-5 text-indigo-400"/><span className="text-xs font-bold uppercase tracking-wider">Compare View</span></div></div>}
                                                        <button onClick={(e) => handleResetCard(img.id, e)} className="absolute top-3 left-3 p-2 bg-rose-500/80 hover:bg-rose-600 text-white rounded-full backdrop-blur-sm shadow-lg transition-all transform hover:scale-105 z-20"><TrashIcon className="h-5 w-5"/></button>
                                                    </>
                                                ) : (
                                                    <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer bg-slate-900/50 hover:bg-slate-900 transition-colors group"><CloudArrowUpIcon className="h-12 w-12 text-slate-600 group-hover:text-indigo-500 transition-colors mb-2"/><span className="text-sm font-bold text-slate-400 group-hover:text-white">Upload Photo</span><input type="file" accept="image/*" className="hidden" onChange={(e) => handleCardUpload(e, img.id)} /></label>
                                                )}
                                            </div>
                                            <div className="p-6 bg-slate-950 flex flex-col flex-grow gap-4 rounded-b-3xl">
                                                <div className={`flex flex-col flex-grow ${(!img.originalUrl || img.status === ProcessingStatus.ANALYZING) ? 'opacity-30 pointer-events-none grayscale' : ''}`}>
                                                    <div className="flex items-center gap-2 mb-2"><div className={`h-1.5 w-1.5 rounded-full ${img.status === ProcessingStatus.ANALYZING ? 'bg-amber-500 animate-ping' : img.status === ProcessingStatus.SCANNED ? 'bg-emerald-500' : img.status === ProcessingStatus.IDLE ? 'bg-blue-500' : 'bg-slate-600'}`}></div><span className={`text-[10px] font-bold uppercase tracking-widest ${img.status === ProcessingStatus.ANALYZING ? 'text-amber-500' : img.status === ProcessingStatus.SCANNED ? 'text-emerald-500' : img.status === ProcessingStatus.IDLE ? 'text-blue-500' : 'text-slate-500'}`}>{img.status === ProcessingStatus.ANALYZING ? 'Analyzing Structure...' : img.status === ProcessingStatus.SCANNED ? 'AI Analysis Complete' : 'Ready'}</span></div>
                                                    <div className="mb-2"><label className="text-[9px] font-bold text-slate-600 uppercase mb-2 block tracking-wider">Room Type</label><select className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-white focus:border-indigo-500 outline-none transition-colors cursor-pointer" value={img.userInputs.roomType} onChange={(e) => updateCardState(img.id, { userInputs: { ...img.userInputs, roomType: e.target.value } })}>{ROOM_CATEGORIES.map(group => (<optgroup key={group.category} label={group.category} className="bg-slate-900 text-slate-400 font-bold">{group.types.map(type => (<option key={type} value={type} className="text-white font-normal">{type}</option>))}</optgroup>))}</select></div>
                                                    <div className="mb-2"><label className="text-[9px] font-bold text-slate-600 uppercase mb-2 block tracking-wider">Design Style</label><select className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-white focus:border-indigo-500 outline-none cursor-pointer" value={DESIGN_PRESETS.find(p => p.label === img.userInputs.style)?.id || 'modern'} onChange={(e) => handleStyleChange(img.id, e.target.value)}>{DESIGN_PRESETS.map(preset => (<option key={preset.id} value={preset.id}>{preset.label}</option>))}</select></div>
                                                    <div className="mb-2">
                                                        <div className="flex justify-between items-center mb-1">
                                                            <label className="text-[9px] font-bold text-slate-600 uppercase block tracking-wider">AI Instructions</label>
                                                            <button onClick={() => setShowPromptLib(showPromptLib === img.id ? null : img.id)} className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
                                                                <SparklesIcon className="h-3 w-3"/> Prompt Library
                                                            </button>
                                                        </div>
                                                        <textarea className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-white outline-none focus:border-indigo-500 resize-none h-20" placeholder="Add specific details (e.g. Add a leather sectional sofa...)" value={img.userInputs.customPrompt || ''} onChange={(e) => updateCardState(img.id, { userInputs: { ...img.userInputs, customPrompt: e.target.value } })}/>
                                                        
                                                        {showPromptLib === img.id && (
                                                            <div className="mt-2 p-3 bg-slate-900 border border-slate-700 rounded-xl space-y-2.5 shadow-2xl animate-in fade-in duration-200 z-10">
                                                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex justify-between items-center border-b border-slate-800 pb-1.5">
                                                                    <span>Realtor Prompt Library ({img.userInputs.roomType})</span>
                                                                    <button onClick={() => setShowPromptLib(null)} className="text-slate-500 hover:text-white font-mono">✕</button>
                                                                </div>
                                                                <div className="space-y-3 max-h-56 overflow-y-auto pt-1 pr-1">
                                                                    {REALTOR_PROMPT_LIBRARY.map((catGroup) => (
                                                                        <div key={catGroup.category} className="space-y-1">
                                                                            <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-wider block">{catGroup.category}</span>
                                                                            <div className="flex flex-wrap gap-1.5">
                                                                                {catGroup.prompts.map((promptText, pIdx) => (
                                                                                    <button 
                                                                                        key={pIdx} 
                                                                                        onClick={() => addPromptFromLib(img.id, promptText)}
                                                                                        className="text-[10px] font-bold bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white px-2.5 py-1 rounded-lg border border-slate-700 transition-colors text-left"
                                                                                    >
                                                                                        + {promptText}
                                                                                    </button>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <button onClick={() => handleEnterAdvancedMode(img.id)} className="w-full mb-4 py-3 rounded-xl border border-slate-800 bg-slate-900/50 hover:bg-slate-900 hover:border-slate-600 text-slate-400 hover:text-indigo-300 font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-2 transition-all group"><PencilSquareIcon className="h-4 w-4 group-hover:scale-110 transition-transform"/> Advanced AI Designer</button>
                                                    <div className="flex gap-3 pt-2 border-t border-slate-900 mt-auto">
                                                        <button onClick={() => handleStage(img.id, 'DECLUTTER')} disabled={img.status === ProcessingStatus.RENDERING} className="flex-1 py-3 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-900/30 hover:border-rose-500/30 text-rose-400 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"><NoSymbolIcon className="h-4 w-4"/> Declutter</button>
                                                        <button onClick={() => handleStage(img.id, 'STAGING')} disabled={img.status === ProcessingStatus.RENDERING} className="flex-[2] py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs shadow-lg shadow-indigo-900/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50">{img.status === ProcessingStatus.RENDERING ? <ArrowPathIcon className="h-4 w-4 animate-spin"/> : <SparklesIcon className="h-4 w-4"/>} {img.status === ProcessingStatus.RENDERING ? 'Processing...' : 'Stage Room'}</button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </main>
                </>
            )}
        </div>
    );
};