import React, { useState } from 'react';
import { 
    XMarkIcon, SparklesIcon, PencilSquareIcon, 
    CursorArrowRippleIcon, RectangleGroupIcon, 
    CubeIcon, SwatchIcon, LightBulbIcon, NoSymbolIcon,
    LinkIcon, PlayCircleIcon, CheckIcon, Square2StackIcon
} from '@heroicons/react/24/outline';

interface HelpModalProps {
    onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
    const [activeTab, setActiveTab] = useState<'FAST' | 'GROUPS' | 'ADVANCED'>('FAST');

    return (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 animate-in fade-in duration-200">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>

            {/* Modal Content */}
            <div className="relative bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col h-[85vh]">
                
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-950">
                    <h2 className="text-2xl font-black text-white tracking-tight">
                        Help & <span className="text-indigo-500">Documentation</span>
                    </h2>
                    <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                        <XMarkIcon className="h-8 w-8" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800 bg-slate-950/50">
                    <button 
                        onClick={() => setActiveTab('FAST')}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'FAST' 
                            ? 'text-white border-b-2 border-indigo-500 bg-indigo-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <SparklesIcon className="h-5 w-5" /> Fast Stage
                    </button>
                    <button 
                        onClick={() => setActiveTab('GROUPS')}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'GROUPS' 
                            ? 'text-white border-b-2 border-amber-500 bg-amber-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <Square2StackIcon className="h-5 w-5" /> Groups & Batch
                    </button>
                    <button 
                        onClick={() => setActiveTab('ADVANCED')}
                        className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                            activeTab === 'ADVANCED' 
                            ? 'text-white border-b-2 border-emerald-500 bg-emerald-500/5' 
                            : 'text-slate-500 hover:text-slate-300 hover:bg-slate-900'
                        }`}
                    >
                        <PencilSquareIcon className="h-5 w-5" /> Advanced Designer
                    </button>
                </div>

                {/* Content Container */}
                <div className="flex-grow overflow-y-auto p-8 bg-slate-900">
                    
                    {/* --- FAST STAGE GUIDE --- */}
                    {activeTab === 'FAST' && (
                        <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
                            <div className="bg-indigo-900/20 border border-indigo-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <SparklesIcon className="h-6 w-6 text-indigo-400"/> Quick Start
                                </h3>
                                <p className="text-indigo-200 text-sm leading-relaxed">
                                    The Fast Stage Designer is designed for speed. It uses full-image AI processing to automatically detect the room type and apply a cohesive style transformation in a single click. **Costs 1 Credit per image.**
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Key Features</h4>
                                    
                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><SwatchIcon className="h-6 w-6 text-sky-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">Room Categories</h5>
                                            <p className="text-slate-400 text-xs mt-1">Select the exact room type (e.g., "Primary Bedroom" vs "Guest Bedroom") from the dropdown. This helps the AI place appropriate furniture.</p>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><LightBulbIcon className="h-6 w-6 text-amber-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">Prompt Library</h5>
                                            <p className="text-slate-400 text-xs mt-1">Stuck on ideas? Use the library to instantly inject detailed instructions like "Add tall indoor plants" or "Install pendant lighting".</p>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <div className="bg-slate-800 p-3 rounded-lg h-fit"><NoSymbolIcon className="h-6 w-6 text-rose-400"/></div>
                                        <div>
                                            <h5 className="font-bold text-white text-sm">Declutter Mode</h5>
                                            <p className="text-slate-400 text-xs mt-1">Use the "Declutter" button to strip a room of existing furniture while keeping walls and floors intact, creating a clean slate.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Best Practices</h4>
                                    <ul className="space-y-3 text-sm text-slate-300">
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Lighting:</strong> Ensure your source photo is well-lit. AI performs best when it can clearly see corners and depth.</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Custom Prompts:</strong> Be specific. Instead of "nice chair", try "modern white boucle armchair".</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <span className="text-indigo-500 font-bold">•</span>
                                            <span><strong>Comparisons:</strong> Hover over the finished image to access the "Compare View" slider to verify structural integrity.</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- GROUPS & BATCH GUIDE (NEW) --- */}
                    {activeTab === 'GROUPS' && (
                        <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
                            <div className="bg-amber-900/20 border border-amber-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <LinkIcon className="h-6 w-6 text-amber-400"/> Multi-View Consistency
                                </h3>
                                <p className="text-amber-200 text-sm leading-relaxed">
                                    Ensure furniture and style consistency across different angles of the same room. By linking photos, the AI generates a "Style DNA" from the first image and applies it to the others.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">How to Link Photos</h4>
                                    
                                    <div className="relative pl-6 border-l-2 border-slate-800 space-y-6">
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">1</span>
                                            <h5 className="text-white font-bold text-sm flex items-center gap-2">Select Images <CheckIcon className="h-4 w-4 text-slate-500"/></h5>
                                            <p className="text-slate-400 text-xs mt-1">Click the checkbox in the top-right corner of the photo cards you want to group together.</p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">2</span>
                                            <h5 className="text-white font-bold text-sm flex items-center gap-2">Click "Link as Same Room" <LinkIcon className="h-4 w-4 text-indigo-400"/></h5>
                                            <p className="text-slate-400 text-xs mt-1">A floating action bar will appear. Click "Link" to create a group. They will share a color-coded "Linked View" badge.</p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-amber-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">3</span>
                                            <h5 className="text-white font-bold text-sm">Process</h5>
                                            <p className="text-slate-400 text-xs mt-1">When you stage one image, the others in the group will automatically reference its style.</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Bulk Processing</h4>
                                    
                                    <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 flex gap-4">
                                        <div className="bg-emerald-900/30 p-2 rounded-lg h-fit">
                                            <PlayCircleIcon className="h-6 w-6 text-emerald-400"/>
                                        </div>
                                        <div>
                                            <h5 className="text-white font-bold text-sm">"Process Remaining" Button</h5>
                                            <p className="text-slate-400 text-xs mt-1 mb-2">
                                                Automatically stages all uploaded photos one by one.
                                            </p>
                                            <div className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider bg-emerald-900/20 px-2 py-1 rounded inline-block">
                                                Smart Sequencing
                                            </div>
                                            <p className="text-slate-500 text-[10px] mt-1">
                                                The system intelligently processes "Group Masters" first, creates the Style DNA, and then processes the "Linked Views" to ensure consistency automatically.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* --- ADVANCED GUIDE --- */}
                    {activeTab === 'ADVANCED' && (
                        <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                             <div className="bg-emerald-900/20 border border-emerald-500/30 p-6 rounded-2xl">
                                <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                    <PencilSquareIcon className="h-6 w-6 text-emerald-400"/> Architect Mode
                                </h3>
                                <p className="text-emerald-200 text-sm leading-relaxed">
                                    The Advanced AI Designer gives you granular control. Define specific "Layers" (Zones) to add furniture or change materials without affecting the rest of the photo.
                                    <br/><br/>
                                    <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold text-xs uppercase border border-emerald-500/30">Cost: 3 Credits per Render</span>
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-6">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Toolbar Guide</h4>
                                    
                                    <div className="grid grid-cols-[auto_1fr] gap-4 items-center">
                                        <div className="p-2 bg-slate-800 rounded-lg text-emerald-400"><CursorArrowRippleIcon className="h-6 w-6"/></div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Select / Move</span>
                                            <span className="text-slate-400 text-xs">Click to select layers. Drag the center of a shape to move it. Drag points to reshape.</span>
                                        </div>

                                        <div className="p-2 bg-slate-800 rounded-lg text-emerald-400"><RectangleGroupIcon className="h-6 w-6"/></div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Draw Box (Add Item)</span>
                                            <span className="text-slate-400 text-xs">Click and drag to draw a box. Useful for placing rectangular objects like art or rugs.</span>
                                        </div>

                                        <div className="p-2 bg-slate-800 rounded-lg text-emerald-400"><PencilSquareIcon className="h-6 w-6"/></div>
                                        <div>
                                            <span className="text-white font-bold text-sm block">Polygon Editor</span>
                                            <span className="text-slate-400 text-xs">For complex shapes. <strong>Click any edge</strong> to add a new point. Drag points to match room perspective.</span>
                                        </div>
                                    </div>

                                    <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                                        <h5 className="text-emerald-400 font-bold text-xs uppercase mb-2">Pro Tip: Polygons</h5>
                                        <p className="text-slate-300 text-xs">
                                            Walls and floors are rarely perfect rectangles in photos. Use the "Convert to Polygon" button on any box layer, then drag the corners to match the perspective lines of the room.
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="text-lg font-bold text-white border-b border-slate-800 pb-2">Workflow</h4>
                                    
                                    <div className="relative pl-6 border-l-2 border-slate-800 space-y-6">
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-emerald-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">1</span>
                                            <h5 className="text-white font-bold text-sm">Define the Area</h5>
                                            <p className="text-slate-400 text-xs mt-1">Use "Draw Box" to mark an area. If it's a wall or floor, convert it to a polygon and adjust the points to fit the perspective.</p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-emerald-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">2</span>
                                            <h5 className="text-white font-bold text-sm">Set the Prompt</h5>
                                            <p className="text-slate-400 text-xs mt-1">In the right panel, type exactly what you want in that zone. <br/><em className="text-slate-500">Ex: "Accent wall with dark navy paint" or "Modern oak hardwood flooring"</em></p>
                                        </div>
                                        <div className="relative">
                                            <span className="absolute -left-[31px] bg-slate-800 text-emerald-400 font-bold rounded-full w-6 h-6 flex items-center justify-center text-xs">3</span>
                                            <h5 className="text-white font-bold text-sm">Render Layer</h5>
                                            <p className="text-slate-400 text-xs mt-1">Click "Generate Scene". The AI will renovate the scene based on your definitions. Note: This high-precision render costs 3 credits.</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};