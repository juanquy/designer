import React, { useState } from 'react';
import { 
    XMarkIcon, SparklesIcon, PencilSquareIcon, 
    CursorArrowRippleIcon, RectangleGroupIcon, 
    CubeIcon, SwatchIcon, LightBulbIcon, NoSymbolIcon,
    LinkIcon, PlayCircleIcon, CheckIcon, Square2StackIcon,
    PhotoIcon, AdjustmentsHorizontalIcon, EyeIcon, LockClosedIcon, HandRaisedIcon
} from '@heroicons/react/24/outline';

interface HelpModalProps {
    onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
    const [activeTab, setActiveTab] = useState<'FAST' | 'GROUPS' | 'ADVANCED' | 'SHORTCUTS'>('FAST');

    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>

            {/* Modal Content */}
            <div className="relative bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col h-[85vh]">
                
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950">
                    <h2 className="text-2xl font-black text-white tracking-tight">
                        EstateVision.ai <span className="text-indigo-500">Documentation & Help</span>
                    </h2>
                    <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                        <XMarkIcon className="h-8 w-8" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800 bg-slate-950/50">
                    <button 
                        onClick={() => setActiveTab('FAST')}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'FAST' 
                            ? 'text-white border-b-2 border-indigo-500 bg-indigo-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <SparklesIcon className="h-4 w-4" /> Fast Stage
                    </button>
                    <button 
                        onClick={() => setActiveTab('GROUPS')}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'GROUPS' 
                            ? 'text-white border-b-2 border-amber-500 bg-amber-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <Square2StackIcon className="h-4 w-4" /> Groups & Batch
                    </button>
                    <button 
                        onClick={() => setActiveTab('ADVANCED')}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'ADVANCED' 
                            ? 'text-white border-b-2 border-emerald-500 bg-emerald-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <PencilSquareIcon className="h-4 w-4" /> Pro Studio Designer
                    </button>
                    <button 
                        onClick={() => setActiveTab('SHORTCUTS')}
                        className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'SHORTCUTS' 
                            ? 'text-white border-b-2 border-purple-500 bg-purple-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <AdjustmentsHorizontalIcon className="h-4 w-4" /> Keyboard Shortcuts
                    </button>
                </div>

                {/* Content Container */}
                <div className="flex-grow overflow-y-auto p-8 bg-slate-900">
                    
                    {/* --- FAST STAGE GUIDE --- */}
                    {activeTab === 'FAST' && (
                        <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
                            <div className="bg-indigo-900/20 border border-indigo-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <SparklesIcon className="h-6 w-6 text-indigo-400"/> Fast Staging Overview
                                </h3>
                                <p className="text-indigo-200 text-sm leading-relaxed">
                                    Fast Stage automatically analyzes your room photo using Google's **gemini-2.5-flash-image** and **gemini-3.1-flash-image** vision models. It applies a cohesive style transformation in seconds. **Costs 1 Credit per image.**
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Key Features</h4>
                                    
                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><LightBulbIcon className="h-6 w-6 text-amber-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">✨ Prompt Library</h5>
                                            <p className="text-slate-400 text-xs mt-1">Click the <strong>✨ Prompt Library</strong> button above the AI Instructions box to choose preset prompts like <em>"Add a leather sectional sofa"</em> or <em>"Install modern pendant lighting"</em>.</p>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><SwatchIcon className="h-6 w-6 text-sky-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">Room Categories & Styles</h5>
                                            <p className="text-slate-400 text-xs mt-1">Select from over 30 room types (e.g. Primary Bedroom, Sunroom, Home Office) and curated design presets (Modern, Scandinavian, Japandi, Industrial).</p>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><NoSymbolIcon className="h-6 w-6 text-rose-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">Declutter Mode</h5>
                                            <p className="text-slate-400 text-xs mt-1">Click <strong>Declutter</strong> to strip existing furniture while preserving walls, flooring, windows, and light sources.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Pro Tips</h4>
                                    <ul className="space-y-3 text-sm text-slate-300">
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Lighting:</strong> Ensure source photos are well-lit. AI performs best when room depth and corners are clear.</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Specific Prompts:</strong> Type specific furniture descriptions like <em>"modern white boucle armchair with black iron legs"</em>.</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Compare View:</strong> Click any processed image card to open the before/after comparison view.</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- GROUPS & BATCH GUIDE --- */}
                    {activeTab === 'GROUPS' && (
                        <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
                            <div className="bg-amber-900/20 border border-amber-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <LinkIcon className="h-6 w-6 text-amber-400"/> Multi-View Consistency (Style DNA)
                                </h3>
                                <p className="text-amber-200 text-sm leading-relaxed">
                                    Ensure furniture and style consistency across different angles of the same room. By linking photos, the AI generates a shared <strong>Style DNA</strong> from the master photo and replicates it across all linked camera views.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">How to Link Room Angles</h4>
                                    
                                    <div className="relative pl-6 border-l-2 border-slate-800 space-y-6">
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">1</span>
                                            <h5 className="text-white font-bold text-sm flex items-center gap-2">Select Images <CheckIcon className="h-4 w-4 text-slate-500"/></h5>
                                            <p className="text-slate-400 text-xs mt-1">Check the checkbox in the top-right corner of cards belonging to the same room.</p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">2</span>
                                            <h5 className="text-white font-bold text-sm flex items-center gap-2">Click "Link as Same Room" <LinkIcon className="h-4 w-4 text-indigo-400"/></h5>
                                            <p className="text-slate-400 text-xs mt-1">Click <strong>Link as Same Room</strong> in the top toolbar. A color-coded <em>Linked View</em> badge will bind them.</p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">3</span>
                                            <h5 className="text-white font-bold text-sm">Batch Process</h5>
                                            <p className="text-slate-400 text-xs mt-1">When you click <strong>Process Remaining</strong>, the master angle is staged first, and its Style DNA is automatically inherited by the other views.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Batch Processing</h4>
                                    
                                    <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 flex gap-4">
                                        <div className="bg-emerald-900/30 p-2 rounded-lg h-fit">
                                            <PlayCircleIcon className="h-6 w-6 text-emerald-400"/>
                                        </div>
                                        <div>
                                            <h5 className="text-white font-bold text-sm">"Process Remaining" Action</h5>
                                            <p className="text-slate-400 text-xs mt-1 mb-2">
                                                Stages all pending room photos in your workspace sequentially.
                                            </p>
                                            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider bg-emerald-900/20 px-2 py-1 rounded inline-block">
                                                Automated Sequence
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- PRO STUDIO DESIGNER GUIDE --- */}
                    {activeTab === 'ADVANCED' && (
                        <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                             <div className="bg-emerald-900/20 border border-emerald-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <PencilSquareIcon className="h-6 w-6 text-emerald-400"/> Photoshop-Grade Studio Environment
                                </h3>
                                <p className="text-emerald-200 text-sm leading-relaxed">
                                    The **Advanced AI Designer** gives you full 3D spatial control inspired by Photoshop and Figma. Define specific layers, change paint swatches, adjust materials, or attach visual reference photos. **Costs 3 Credits per 4K Render.**
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Toolbar & HUD Guide</h4>
                                    
                                    <div className="grid grid-cols-[auto_1fr] gap-4 items-center">
                                        <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 font-bold text-xs">V</div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Select / Move (V)</span>
                                            <span className="text-slate-400 text-xs">Select, resize, and move bounding boxes or polygon points.</span>
                                        </div>

                                        <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 font-bold text-xs">W</div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Magic Wand Auto-Segment (W)</span>
                                            <span className="text-slate-400 text-xs">Single-click any sofa, wall, or window to auto-segment AI boundaries.</span>
                                        </div>

                                        <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 font-bold text-xs">B</div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">3D Box Tool (B)</span>
                                            <span className="text-slate-400 text-xs">Draw 3D insertion regions for furniture, rugs, or wall art.</span>
                                        </div>

                                        <div className="p-2 bg-slate-800 rounded-lg text-indigo-400 font-bold text-xs">P</div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Vector Pen / 4-Point Polygon (P)</span>
                                            <span className="text-slate-400 text-xs">Draw 4-point perspective polygons to match tilted floor or wall planes.</span>
                                        </div>
                                    </div>

                                    <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 space-y-2">
                                        <h5 className="text-emerald-400 font-bold text-xs uppercase flex items-center gap-1.5">
                                            <AdjustmentsHorizontalIcon className="h-4 w-4"/> 3D Perspective Grid HUD
                                        </h5>
                                        <p className="text-slate-300 text-xs">
                                            Toggle <strong>Grid Snap</strong> in the top options bar to render 3D horizon lines and radial floor grid lines across the canvas for precision perspective alignment.
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Right Inspector Panel Tabs</h4>
                                    
                                    <div className="space-y-4 text-xs">
                                        <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                                            <h5 className="text-indigo-400 font-bold text-sm mb-1 flex items-center gap-1.5"><RectangleGroupIcon className="h-4 w-4"/> 1. Layers Tab</h5>
                                            <p className="text-slate-400">Reorder layers, adjust opacity sliders, hide/lock elements, and group into <em>Room Structure</em> vs <em>Furniture & Assets</em>.</p>
                                        </div>

                                        <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                                            <h5 className="text-amber-400 font-bold text-sm mb-1 flex items-center gap-1.5"><SwatchIcon className="h-4 w-4"/> 2. Materials & Swatches Tab</h5>
                                            <p className="text-slate-400">Choose paint swatches (*Sherwin-Williams, Benjamin Moore*), hex color pickers, surface finishes (*Matte, Satin, Gloss, Metallic*), and textures (*Wood Paneling, Exposed Brick, Polished Concrete*).</p>
                                        </div>

                                        <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                                            <h5 className="text-emerald-400 font-bold text-sm mb-1 flex items-center gap-1.5"><PhotoIcon className="h-4 w-4"/> 3. AI Photo Match Tab</h5>
                                            <p className="text-slate-400">Upload a photo of a real furniture piece. The AI will clone its exact style, material, and texture into your specified layer region.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- KEYBOARD SHORTCUTS GUIDE --- */}
                    {activeTab === 'SHORTCUTS' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                            <div className="bg-purple-900/20 border border-purple-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <AdjustmentsHorizontalIcon className="h-6 w-6 text-purple-400"/> Pro Studio Keyboard Shortcuts
                                </h3>
                                <p className="text-purple-200 text-sm leading-relaxed">
                                    Master these keyboard shortcuts to navigate and edit in the **Advanced AI Designer** like a pro.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Select & Transform Tool</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">V</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Magic Wand Auto-Segment</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">W</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Draw 3D Box Tool</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">B</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Vector Pen / 4-Point Polygon</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">P</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Pan Hand Tool</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">H or Space</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Undo / Redo</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">Ctrl + Z / Y</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Delete Selected Layer</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">Delete / Backspace</kbd>
                                </div>

                                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex justify-between items-center">
                                    <span className="text-slate-300 font-bold text-sm">Deselect Active Layer</span>
                                    <kbd className="bg-slate-800 text-indigo-400 px-3 py-1 rounded-md font-mono text-xs font-bold border border-slate-700">Escape</kbd>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};