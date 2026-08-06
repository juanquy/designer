import React, { useState } from 'react';
import { HomeModernIcon } from '@heroicons/react/24/outline';
import { userService } from './services/userService';
import { logger } from './services/loggerService';
import { AppUser } from './types';

interface LandingPageProps {
    onLoginSuccess: (user: AppUser) => void;
    onNotify: (msg: string, type: 'SUCCESS' | 'ERROR' | 'INFO' | 'WARNING') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onLoginSuccess, onNotify }) => {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            let u: AppUser | null = null;
            if (isRegister) {
                u = await userService.registerUser(email, password, name);
                onNotify('Account created! Please login.', 'SUCCESS');
                setIsRegister(false);
            } else {
                u = await userService.authenticate(email, password);
                if (u) {
                    logger.info(`User logged in: ${u.email}`);
                    onLoginSuccess(u);
                } else {
                    onNotify('Invalid credentials', 'ERROR');
                }
            }
        } catch (err: any) {
            onNotify(err.message || 'Authentication failed', 'ERROR');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-black relative overflow-hidden font-sans">
            {/* Background Image (Restored) */}
            <div className="absolute inset-0 z-0">
                <img 
                    src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=2000&auto=format&fit=crop" 
                    className="w-full h-full object-cover opacity-40" 
                    alt="Luxury Home Background"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent"></div>
            </div>
            
            <div className="z-10 bg-black/60 backdrop-blur-xl p-10 rounded-3xl border border-white/10 shadow-2xl w-full max-w-md ring-1 ring-white/10 animate-in fade-in zoom-in-95 duration-500">
                <div className="flex justify-center mb-8">
                    <div className="relative group">
                        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl blur opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200"></div>
                        <div className="relative bg-black p-4 rounded-xl ring-1 ring-white/10">
                            <HomeModernIcon className="h-10 w-10 text-white"/>
                        </div>
                    </div>
                </div>
                
                <h1 className="text-4xl font-black text-white text-center mb-2 tracking-tight">
                    EstateVision<span className="text-indigo-500">.ai</span>
                </h1>
                <p className="text-indigo-200/60 text-center text-sm mb-10 font-medium tracking-wide">
                    Professional Virtual Staging Suite
                </p>
                
                <form onSubmit={handleAuth} className="space-y-5">
                    {isRegister && (
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-400 uppercase ml-1">Full Name</label>
                            <input 
                                type="text" 
                                placeholder="Your Name" 
                                className="w-full bg-black/50 border border-slate-700/50 rounded-xl p-4 text-white placeholder:text-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all" 
                                value={name}
                                onChange={e => setName(e.target.value)}
                                required 
                            />
                        </div>
                    )}
                    
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1">Access ID</label>
                        <input 
                            type="email" 
                            placeholder="Email Address" 
                            className="w-full bg-black/50 border border-slate-700/50 rounded-xl p-4 text-white placeholder:text-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all" 
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            required 
                        />
                    </div>
                    
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1">Secure Key</label>
                        <input 
                            type="password" 
                            placeholder="Password" 
                            className="w-full bg-black/50 border border-slate-700/50 rounded-xl p-4 text-white placeholder:text-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all" 
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            required 
                        />
                    </div>
                    
                    <button 
                        type="submit" 
                        disabled={isLoading}
                        className="w-full bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold py-4 rounded-xl shadow-lg shadow-indigo-500/20 transition-all transform hover:scale-[1.02] mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isLoading ? 'Processing...' : (isRegister ? 'Create Account' : 'Enter Studio')}
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <button onClick={() => setIsRegister(!isRegister)} className="text-xs font-bold text-slate-500 hover:text-white transition-colors uppercase tracking-wide">
                        {isRegister ? 'Already have an account? Sign In' : "New User? Create Account"}
                    </button>
                </div>
            </div>
        </div>
    );
};