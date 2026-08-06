import React, { useState, useEffect } from 'react';
import { 
  ShieldCheckIcon, UsersIcon, CreditCardIcon, CommandLineIcon, 
  ArrowLeftOnRectangleIcon, InformationCircleIcon, XMarkIcon,
  UserPlusIcon, KeyIcon, AdjustmentsHorizontalIcon, ServerIcon, CheckCircleIcon, ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { AppUser, CreditPackage, LogEntry, UserRole } from './types';
import { userService } from './services/userService';
import { logger } from './services/loggerService';

type AdminTab = 'STATUS' | 'USERS' | 'PACKAGES' | 'LOGS';

interface AdminPanelProps {
    onClose: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
    const [activeTab, setActiveTab] = useState<AdminTab>('STATUS');
    const [users, setUsers] = useState<AppUser[]>([]);
    const [packages, setPackages] = useState<CreditPackage[]>([]);
    const [settings, setSettings] = useState<Record<string, string>>({});
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [systemHealth, setSystemHealth] = useState<any>(null);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    // Add User Modal State
    const [showAddUserModal, setShowAddUserModal] = useState(false);
    const [newUser, setNewUser] = useState({
        email: '',
        name: '',
        password: '',
        role: 'USER' as UserRole
    });

    useEffect(() => {
        userService.getAllUsers().then(setUsers);
        userService.getPackages().then(setPackages);
        userService.getSettings().then(setSettings);
        setLogs(logger.getLogs());
        
        // Fetch Health
        fetch(`${process.env.VITE_API_URL || '/api'}/health`)
            .then(r => r.json())
            .then(setSystemHealth)
            .catch(() => setSystemHealth(null));

    }, [refreshTrigger]);

    const handleAddCredits = async (email: string) => {
        const amount = prompt("Enter credits to add (or negative to subtract):", "10");
        if (amount && !isNaN(parseInt(amount))) {
            await userService.addCredits(email, parseInt(amount));
            setRefreshTrigger(p => p + 1);
        }
    };

    const handleUpdateRole = async (email: string, newRole: UserRole) => {
        if(confirm(`Change role for ${email} to ${newRole}?`)) {
            await userService.updateUser(email, { role: newRole });
            setRefreshTrigger(p => p + 1);
        }
    };

    const handleResetPassword = async (email: string) => {
        const newPass = prompt(`Enter new password for ${email}:`);
        if (newPass) {
            await userService.updatePassword(email, newPass);
            alert(`Password updated for ${email}`);
        }
    };

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await userService.registerUser(newUser.email, newUser.password, newUser.name, newUser.role);
            alert("User created successfully!");
            setShowAddUserModal(false);
            setNewUser({ email: '', name: '', password: '', role: 'USER' });
            setRefreshTrigger(p => p + 1);
        } catch (error: any) {
            alert("Failed to create user: " + error.message);
        }
    };

    const handleUpdatePackage = async (pkg: CreditPackage) => {
        await userService.updatePackage(pkg);
        alert('Package updated');
        setRefreshTrigger(p => p + 1);
    };

    const handleUpdateSetting = async (key: string, value: string) => {
        await userService.updateSetting(key, value);
        setRefreshTrigger(p => p + 1);
        alert('Setting updated');
    };

    return (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={onClose}></div>
            <div className="relative bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-6xl shadow-2xl overflow-hidden flex h-[85vh] animate-in zoom-in-95 duration-200">
                
                {/* Sidebar */}
                <div className="w-64 bg-slate-950 border-r border-slate-800 p-6 flex flex-col gap-2">
                    <h3 className="text-xl font-black text-white mb-8 flex items-center gap-2 px-2">
                        <ShieldCheckIcon className="h-6 w-6 text-indigo-500"/> Admin
                    </h3>
                    
                    {[
                        { id: 'STATUS', icon: ServerIcon, label: 'System Status' },
                        { id: 'USERS', icon: UsersIcon, label: 'Users' },
                        { id: 'PACKAGES', icon: CreditCardIcon, label: 'Packages' },
                        { id: 'LOGS', icon: CommandLineIcon, label: 'System Logs' },
                    ].map((item) => (
                        <button 
                            key={item.id}
                            onClick={() => setActiveTab(item.id as AdminTab)}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${activeTab === item.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-900 hover:text-white'}`}
                        >
                            <item.icon className="h-5 w-5"/> {item.label}
                        </button>
                    ))}
                    
                    <div className="mt-auto pt-6 border-t border-slate-800">
                        <button onClick={onClose} className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm text-slate-500 hover:text-white transition-colors w-full">
                            <ArrowLeftOnRectangleIcon className="h-5 w-5"/> Close Panel
                        </button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-grow flex flex-col overflow-hidden bg-slate-900">
                    <div className="h-20 border-b border-slate-800 flex items-center px-8 bg-slate-900 justify-between">
                        <h2 className="text-2xl font-bold text-white">
                            {activeTab === 'STATUS' && 'System Health'}
                            {activeTab === 'USERS' && 'User Management'}
                            {activeTab === 'PACKAGES' && 'Stripe & Credit Packages'}
                            {activeTab === 'LOGS' && 'System Activity Logs'}
                        </h2>
                        <button onClick={onClose} className="text-slate-500 hover:text-white"><XMarkIcon className="h-6 w-6"/></button>
                    </div>

                    <div className="flex-grow overflow-y-auto p-8 relative">

                        {/* STATUS TAB */}
                        {activeTab === 'STATUS' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {/* DATABASE */}
                                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 relative overflow-hidden">
                                    <div className="relative z-10">
                                        <h3 className="text-slate-500 font-bold uppercase text-xs mb-2">Database Connection</h3>
                                        {systemHealth?.database === 'CONNECTED' || systemHealth?.database === 'ACTIVE' ? (
                                            <div className="text-emerald-500 font-black text-2xl flex items-center gap-2">
                                                <CheckCircleIcon className="h-8 w-8"/> ACTIVE
                                            </div>
                                        ) : (
                                            <div className="text-rose-500 font-black text-2xl flex items-center gap-2">
                                                <ExclamationTriangleIcon className="h-8 w-8"/> ERROR
                                            </div>
                                        )}
                                        <p className="text-slate-600 text-xs mt-2">{systemHealth?.database_type || 'Cloudflare D1 / Serverless SQL'}</p>
                                    </div>
                                    <div className="absolute -right-4 -bottom-4 opacity-5 text-slate-400">
                                        <ServerIcon className="h-32 w-32"/>
                                    </div>
                                </div>

                                {/* STRIPE */}
                                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 relative overflow-hidden">
                                    <div className="relative z-10">
                                        <h3 className="text-slate-500 font-bold uppercase text-xs mb-2">Payment System</h3>
                                        {systemHealth?.stripe === 'READY' ? (
                                            <div className="text-emerald-500 font-black text-2xl flex items-center gap-2">
                                                <CheckCircleIcon className="h-8 w-8"/> READY
                                            </div>
                                        ) : (
                                            <div className="text-amber-500 font-black text-xl flex items-center gap-2">
                                                <ExclamationTriangleIcon className="h-6 w-6"/> {systemHealth?.stripe || 'UNKNOWN'}
                                            </div>
                                        )}
                                        <p className="text-slate-600 text-xs mt-2">Stripe API</p>
                                    </div>
                                    <div className="absolute -right-4 -bottom-4 opacity-5 text-slate-400">
                                        <CreditCardIcon className="h-32 w-32"/>
                                    </div>
                                </div>

                                {/* WEBHOOK SECURITY */}
                                <div className={`p-6 rounded-2xl border relative overflow-hidden ${systemHealth?.webhook === 'SECURE' ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-rose-950/20 border-rose-500/30'}`}>
                                    <div className="relative z-10">
                                        <h3 className={`${systemHealth?.webhook === 'SECURE' ? 'text-emerald-500' : 'text-rose-500'} font-bold uppercase text-xs mb-2`}>Webhook Security</h3>
                                        {systemHealth?.webhook === 'SECURE' ? (
                                            <>
                                                <div className="text-white font-black text-2xl flex items-center gap-2">
                                                    <ShieldCheckIcon className="h-8 w-8 text-emerald-500"/> SECURE
                                                </div>
                                                <p className="text-emerald-200/50 text-xs mt-2">Signature Verified</p>
                                            </>
                                        ) : (
                                            <>
                                                <div className="text-white font-black text-2xl flex items-center gap-2">
                                                    <InformationCircleIcon className="h-8 w-8 text-rose-500"/> INSECURE
                                                </div>
                                                <p className="text-rose-200/50 text-xs mt-2">Running in Dev Mode (Spoofable)</p>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                        
                        {/* USERS TAB */}
                        {activeTab === 'USERS' && (
                            <div className="space-y-4">
                                <div className="flex justify-end">
                                    <button 
                                        onClick={() => setShowAddUserModal(true)}
                                        className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg transition-colors"
                                    >
                                        <UserPlusIcon className="h-4 w-4" /> Add User
                                    </button>
                                </div>

                                <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                                    <table className="w-full text-left text-sm text-slate-400">
                                        <thead className="text-xs uppercase bg-slate-900 text-slate-300 font-bold">
                                            <tr>
                                                <th className="p-4">User</th>
                                                <th className="p-4">Role</th>
                                                <th className="p-4">Credits</th>
                                                <th className="p-4">Status</th>
                                                <th className="p-4 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800">
                                            {users.map(u => (
                                                <tr key={u.id} className="hover:bg-slate-900/50 transition-colors">
                                                    <td className="p-4">
                                                        <div className="font-bold text-white">{u.email}</div>
                                                        <div className="text-xs text-slate-600">{u.name}</div>
                                                    </td>
                                                    <td className="p-4">
                                                        <select 
                                                            value={u.role} 
                                                            onChange={(e) => handleUpdateRole(u.email, e.target.value as UserRole)}
                                                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-indigo-500"
                                                        >
                                                            <option value="USER">USER</option>
                                                            <option value="VIP">VIP</option>
                                                            <option value="ADMIN">ADMIN</option>
                                                        </select>
                                                    </td>
                                                    <td className="p-4 font-mono text-indigo-400">{u.credits}</td>
                                                    <td className="p-4">
                                                        {u.isOnline ? <span className="text-emerald-500 text-xs font-bold">● Online</span> : <span className="text-slate-600 text-xs">Offline</span>}
                                                    </td>
                                                    <td className="p-4 text-right space-x-2 flex justify-end">
                                                        <button onClick={() => handleAddCredits(u.email)} className="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">Credits</button>
                                                        <button onClick={() => handleResetPassword(u.email)} className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1" title="Reset Password"><KeyIcon className="h-3 w-3"/> Reset</button>
                                                        <button onClick={async () => { if(confirm('Delete user?')) { await userService.deleteUser(u.email); setRefreshTrigger(p=>p+1); } }} className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors">Delete</button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* PACKAGES TAB */}
                        {activeTab === 'PACKAGES' && (
                            <div className="space-y-6">
                                {/* Global Configuration */}
                                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800">
                                    <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                                        <AdjustmentsHorizontalIcon className="h-5 w-5 text-indigo-400"/> Global Configuration
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                         <div className="space-y-1">
                                            <label className="text-xs font-bold text-slate-500 uppercase">Initial User Credits</label>
                                            <div className="flex gap-2">
                                                <input 
                                                    type="number"
                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                                                    value={settings['initial_credits'] || '3'}
                                                    onChange={(e) => setSettings({...settings, 'initial_credits': e.target.value})}
                                                />
                                                <button 
                                                    onClick={() => handleUpdateSetting('initial_credits', settings['initial_credits'])}
                                                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 rounded-lg font-bold text-sm transition-colors"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                            <p className="text-xs text-slate-600">Credits assigned to new users upon registration (Default: 3).</p>
                                         </div>
                                    </div>
                                </div>

                                <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-start gap-3">
                                    <InformationCircleIcon className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5"/>
                                    <p className="text-sm text-indigo-200">
                                        Configure the credit packages displayed to users. Paste your Stripe Payment Links (Live or Test mode) into the "Stripe Link" field. 
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 gap-6">
                                    {packages.map((pkg) => (
                                        <div key={pkg.id} className="bg-slate-950 p-6 rounded-2xl border border-slate-800">
                                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                                                <div className="md:col-span-2 space-y-1">
                                                    <label className="text-xs font-bold text-slate-500 uppercase">Package Name</label>
                                                    <input 
                                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:border-indigo-500 outline-none"
                                                        value={pkg.name}
                                                        onChange={(e) => setPackages(packages.map(p => p.id === pkg.id ? {...p, name: e.target.value} : p))}
                                                    />
                                                </div>
                                                <div className="md:col-span-1 space-y-1">
                                                    <label className="text-xs font-bold text-slate-500 uppercase">Price ($)</label>
                                                    <input 
                                                        type="number"
                                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:border-indigo-500 outline-none"
                                                        value={pkg.price}
                                                        onChange={(e) => setPackages(packages.map(p => p.id === pkg.id ? {...p, price: parseInt(e.target.value)} : p))}
                                                    />
                                                </div>
                                                <div className="md:col-span-1 space-y-1">
                                                    <label className="text-xs font-bold text-slate-500 uppercase">Credits</label>
                                                    <input 
                                                        type="number"
                                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white text-sm focus:border-indigo-500 outline-none"
                                                        value={pkg.credits}
                                                        onChange={(e) => setPackages(packages.map(p => p.id === pkg.id ? {...p, credits: parseInt(e.target.value)} : p))}
                                                    />
                                                </div>
                                            </div>

                                            <div className="mb-6 space-y-1">
                                                <label className="text-xs font-bold text-slate-500 uppercase">Stripe Payment Link</label>
                                                <input 
                                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-indigo-300 text-sm font-mono focus:border-indigo-500 outline-none"
                                                    value={pkg.stripeLink || ''}
                                                    placeholder="https://buy.stripe.com/..."
                                                    onChange={(e) => setPackages(packages.map(p => p.id === pkg.id ? {...p, stripeLink: e.target.value} : p))}
                                                />
                                            </div>

                                            <div className="flex justify-between items-center border-t border-slate-800 pt-4">
                                                <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-400 hover:text-white transition-colors">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={pkg.popular} 
                                                        onChange={(e) => setPackages(packages.map(p => p.id === pkg.id ? {...p, popular: e.target.checked} : p))}
                                                        className="rounded bg-slate-800 border-slate-600 text-indigo-500 focus:ring-indigo-500"
                                                    />
                                                    Mark as Popular
                                                </label>
                                                <button 
                                                    onClick={() => handleUpdatePackage(pkg)}
                                                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-bold text-sm shadow-lg transition-all"
                                                >
                                                    Save Changes
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* LOGS TAB */}
                        {activeTab === 'LOGS' && (
                            <div className="bg-black rounded-2xl border border-slate-800 p-4 font-mono text-xs h-full overflow-y-auto">
                                {logs.length === 0 && <div className="text-slate-600 italic">No system logs available.</div>}
                                {logs.map((log) => (
                                    <div key={log.id} className="mb-2 flex gap-3 border-b border-slate-900/50 pb-2">
                                        <span className="text-slate-600 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                                        <span className={`shrink-0 font-bold uppercase w-20 ${
                                            log.type === 'ERROR' ? 'text-rose-500' :
                                            log.type === 'WARNING' ? 'text-amber-500' :
                                            log.type === 'SUCCESS' ? 'text-emerald-500' : 'text-blue-400'
                                        }`}>{log.type}</span>
                                        <span className="text-slate-300 break-all">{log.message}</span>
                                        {log.details && <span className="text-slate-600 hidden xl:block">- {log.details}</span>}
                                    </div>
                                ))}
                            </div>
                        )}
                        
                        {/* ADD USER MODAL */}
                        {showAddUserModal && (
                            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                                <form onSubmit={handleCreateUser} className="bg-slate-900 border border-slate-700 p-8 rounded-2xl shadow-2xl w-full max-w-md space-y-4">
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="text-xl font-bold text-white flex items-center gap-2"><UserPlusIcon className="h-5 w-5 text-indigo-500"/> Add New User</h3>
                                        <button type="button" onClick={() => setShowAddUserModal(false)} className="text-slate-500 hover:text-white"><XMarkIcon className="h-5 w-5"/></button>
                                    </div>
                                    
                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Email</label>
                                        <input 
                                            type="email" required
                                            className="w-full bg-black border border-slate-700 rounded-lg p-2.5 text-white text-sm"
                                            value={newUser.email}
                                            onChange={e => setNewUser({...newUser, email: e.target.value})}
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Name</label>
                                        <input 
                                            type="text" required
                                            className="w-full bg-black border border-slate-700 rounded-lg p-2.5 text-white text-sm"
                                            value={newUser.name}
                                            onChange={e => setNewUser({...newUser, name: e.target.value})}
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Password</label>
                                        <input 
                                            type="password" required
                                            className="w-full bg-black border border-slate-700 rounded-lg p-2.5 text-white text-sm"
                                            value={newUser.password}
                                            onChange={e => setNewUser({...newUser, password: e.target.value})}
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Role</label>
                                        <select 
                                            className="w-full bg-black border border-slate-700 rounded-lg p-2.5 text-white text-sm"
                                            value={newUser.role}
                                            onChange={e => setNewUser({...newUser, role: e.target.value as UserRole})}
                                        >
                                            <option value="USER">User (Standard)</option>
                                            <option value="VIP">VIP</option>
                                            <option value="ADMIN">Administrator</option>
                                        </select>
                                    </div>

                                    <div className="pt-4 flex gap-3">
                                        <button type="button" onClick={() => setShowAddUserModal(false)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-white py-2.5 rounded-lg font-bold text-sm">Cancel</button>
                                        <button type="submit" className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-lg font-bold text-sm">Create User</button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};