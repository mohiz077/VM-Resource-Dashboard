import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Server, Activity, Plus, Settings, LayoutDashboard, RefreshCw, AlertCircle, TerminalSquare, Trash2, Copy, Check, X, Terminal, Lock, User, KeyRound, Eye, EyeOff, Clock } from 'lucide-react';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => localStorage.getItem('isLoggedIn') === 'true');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, activity, settings

  const [vms, setVms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newVmName, setNewVmName] = useState('');
  const [newVmCpu, setNewVmCpu] = useState('1');
  const [newVmRam, setNewVmRam] = useState(1);
  const [newVmDisk, setNewVmDisk] = useState(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedVm, setSelectedVm] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  const [activities, setActivities] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState(null);

  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showSshKey, setShowSshKey] = useState(false);

  const [newSshPassword, setNewSshPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordUpdateSuccess, setPasswordUpdateSuccess] = useState(false);

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!authUsername.trim() || !authPassword.trim()) return;
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      const endpoint = isLoginMode ? 'login' : 'signup';
      const response = await axios.post(`http://localhost:5000/api/auth/${endpoint}`, {
        username: authUsername,
        password: authPassword
      });
      setUser(response.data.user);
      setIsLoggedIn(true);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      localStorage.setItem('isLoggedIn', 'true');
    } catch (err) {
      console.error("Auth Error:", err);
      setAuthError(err.response?.data?.error || err.message || 'Authentication failed.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const fetchVms = async () => {
    if (!user) return;
    try {
      setIsRefreshing(true);
      setError(null);
      const response = await axios.get(`http://localhost:5000/api/vms?user_id=${user.id}`);
      setVms(response.data);
    } catch (err) {
      console.error("API Fetch Error:", err);
      setError(err.message || 'Network Error: Failed to fetch VMs from backend.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleCreateVm = async (e) => {
    e.preventDefault();
    if (!newVmName.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await axios.post('http://localhost:5000/api/vms/create', {
        vm_name: newVmName,
        cpus: newVmCpu,
        memory: parseFloat(newVmRam) === 0.5 ? '512M' : `${newVmRam}G`,
        disk: `${newVmDisk}G`,
        user_id: user.id
      });
      setNewVmName('');
      setNewVmRam(1);
      setNewVmDisk(5);
      setIsCreateModalOpen(false);
      fetchVms();
    } catch (err) {
      console.error("Creation Error:", err);
      const backendError = err.response?.data?.error;
      const backendDetails = err.response?.data?.details;
      setError(backendDetails ? `${backendError}: ${backendDetails}` : (backendError || err.message || 'Failed to create VM.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteVm = async (id) => {
    if (!window.confirm("Are you sure you want to delete this VM?")) return;

    setActionLoadingId(id);
    setError(null);
    try {
      await axios.delete(`http://localhost:5000/api/vms/${id}`);
      fetchVms();
      if (selectedVm && selectedVm.id === id) {
        setSelectedVm(null);
      }
    } catch (err) {
      console.error("Deletion Error:", err);
      setError(err.response?.data?.error || err.message || 'Failed to delete VM.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!newSshPassword.trim() || !selectedVm) return;

    setIsUpdatingPassword(true);
    setPasswordUpdateSuccess(false);
    try {
      await axios.put(`http://localhost:5000/api/vms/${selectedVm.id}/password`, {
        password: newSshPassword
      });
      setPasswordUpdateSuccess(true);
      setSelectedVm({ ...selectedVm, ssh_key: newSshPassword });
      setVms(vms.map(vm => vm.id === selectedVm.id ? { ...vm, ssh_key: newSshPassword } : vm));
      setNewSshPassword('');
      setTimeout(() => setPasswordUpdateSuccess(false), 3000);
    } catch (err) {
      console.error("Password Update Error:", err);
      alert(err.response?.data?.error || err.message || 'Failed to update password.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  useEffect(() => {
    if (selectedVm) {
      setShowSshKey(false);
    }
  }, [selectedVm]);

  useEffect(() => {
    if (isLoggedIn && user) {
      fetchVms();
    }
  }, [isLoggedIn, user]);

  const fetchActivities = async () => {
    if (!user) return;
    try {
      setActivitiesLoading(true);
      setActivitiesError(null);
      const response = await axios.get(`http://localhost:5000/api/activity/${user.id}`);
      setActivities(response.data);
    } catch (err) {
      console.error("API Fetch Error:", err);
      setActivitiesError(err.message || 'Network Error: Failed to fetch activities.');
    } finally {
      setActivitiesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'activity' && user) {
      fetchActivities();
    }
  }, [activeTab, user]);

  const getStatusIndicator = (status) => {
    const s = status?.toLowerCase();
    if (s === 'running') {
      return <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.9)]"></div>;
    }
    if (s === 'starting' || s === 'launching' || s === 'creating') {
      return <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-pulse shadow-[0_0_12px_rgba(250,204,21,0.9)]"></div>;
    }
    if (s === 'error') {
      return <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.9)]"></div>;
    }
    return <div className="w-2.5 h-2.5 rounded-full bg-slate-500"></div>;
  };

  const getStatusTextClass = (status) => {
    const s = status?.toLowerCase();
    if (s === 'running') return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    if (s === 'starting' || s === 'launching' || s === 'creating') return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30';
    if (s === 'error') return 'text-red-400 bg-red-500/10 border-red-500/30';
    return 'text-slate-400 bg-slate-500/10 border-slate-500/30';
  };

  if (!isLoggedIn) {
    return (
      <div className="flex h-screen bg-slate-950 items-center justify-center p-4 selection:bg-indigo-500/30 relative overflow-hidden">
        {/* Decorative background blur */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[100px] pointer-events-none"></div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md shadow-[0_0_40px_rgba(0,0,0,0.5)] overflow-hidden relative z-10">
          <div className="p-10">
            <div className="flex items-center gap-3 mb-8 justify-center">
              <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 shadow-[0_0_20px_rgba(79,70,229,0.2)]">
                <Server className="w-8 h-8 text-indigo-400" />
              </div>
              <h1 className="text-3xl font-bold text-white tracking-tight drop-shadow-md">LVM Cloud</h1>
            </div>

            <h2 className="text-xl font-semibold text-slate-200 mb-6 text-center">
              {isLoginMode ? 'Sign in to your account' : 'Create a new account'}
            </h2>

            {authError && (
              <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3 text-red-400 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{authError}</p>
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Username</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type="text"
                    required
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-4 py-3.5 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    placeholder="Enter your username"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-500" />
                  </div>
                  <input
                    type={showAuthPassword ? "text" : "password"}
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-11 pr-12 py-3.5 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all shadow-inner"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword(!showAuthPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-500 hover:text-white transition-colors"
                  >
                    {showAuthPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isAuthLoading}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3.5 rounded-xl font-bold transition-all duration-300 shadow-[0_4px_14px_rgba(79,70,229,0.39)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.5)] transform hover:-translate-y-0.5 border border-indigo-500/50 mt-6 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isAuthLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : null}
                {isLoginMode ? 'Sign In' : 'Sign Up'}
              </button>
            </form>

            <div className="mt-8 text-center">
              <button
                onClick={() => { setIsLoginMode(!isLoginMode); setAuthError(null); }}
                className="text-slate-400 hover:text-indigo-400 text-sm font-medium transition-colors"
              >
                {isLoginMode ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30 overflow-hidden">

      {/* Sidebar */}
      <aside className="w-20 lg:w-64 bg-slate-900 border-r border-slate-800 flex flex-col items-center lg:items-start py-6 shadow-2xl z-20">
        <div className="flex items-center gap-3 px-0 lg:px-6 mb-10 w-full justify-center lg:justify-start">
          <div className="p-2.5 bg-indigo-500/10 rounded-xl border border-indigo-500/20 shadow-[0_0_15px_rgba(79,70,229,0.2)] shrink-0">
            <Server className="w-6 h-6 text-indigo-400" />
          </div>
          <h1 className="text-xl font-bold text-white hidden lg:block tracking-tight drop-shadow-md">LVM Cloud</h1>
        </div>

        <nav className="w-full flex flex-col gap-2 px-3">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-xl border transition-all justify-center lg:justify-start ${activeTab === 'dashboard' ? 'bg-indigo-600/15 text-indigo-400 border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent hover:border-slate-700/50'}`}
          >
            <LayoutDashboard className="w-5 h-5 shrink-0" />
            <span className="font-semibold hidden lg:block">Dashboard</span>
          </button>
          <button
            onClick={() => setActiveTab('activity')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-xl border transition-all justify-center lg:justify-start ${activeTab === 'activity' ? 'bg-indigo-600/15 text-indigo-400 border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent hover:border-slate-700/50'}`}
          >
            <Activity className="w-5 h-5 shrink-0" />
            <span className="font-medium hidden lg:block">Activity</span>
          </button>
        </nav>

        <div className="mt-auto w-full px-3 flex flex-col gap-2">
          <div className="mb-4 px-3 hidden lg:flex items-center gap-3 py-2 bg-slate-950/50 rounded-lg border border-slate-800/50">
            <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold border border-indigo-500/30">
              {user?.username?.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-xs text-slate-400">Logged in as</p>
              <p className="text-sm font-bold text-white">{user?.username}</p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-xl border transition-all justify-center lg:justify-start ${activeTab === 'settings' ? 'bg-indigo-600/15 text-indigo-400 border-indigo-500/30 shadow-inner' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border-transparent hover:border-slate-700/50'}`}
          >
            <Settings className="w-5 h-5 shrink-0" />
            <span className="font-medium hidden lg:block">Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">

        {/* Top Bar */}
        <header className="h-20 border-b border-slate-800 bg-slate-900/80 backdrop-blur-xl flex items-center justify-between px-8 shrink-0 shadow-sm z-10">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight capitalize">{activeTab}</h2>
          </div>
          <div className="flex items-center gap-4">
            {activeTab === 'dashboard' && (
              <>
                <button
                  onClick={fetchVms}
                  disabled={isRefreshing}
                  className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white transition-all duration-200 shadow-sm"
                  title="Refresh List"
                >
                  <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
                </button>
                <button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold transition-all duration-300 shadow-[0_4px_14px_rgba(79,70,229,0.39)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.5)] transform hover:-translate-y-0.5 border border-indigo-500/50"
                >
                  <Plus className="w-5 h-5" />
                  Deploy New VM
                </button>
              </>
            )}
            {activeTab === 'activity' && (
              <button
                onClick={fetchActivities}
                disabled={activitiesLoading}
                className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white transition-all duration-200 shadow-sm"
                title="Refresh Activities"
              >
                <RefreshCw className={`w-5 h-5 ${activitiesLoading ? 'animate-spin text-indigo-400' : ''}`} />
              </button>
            )}
            <button
              onClick={() => {
                setIsLoggedIn(false);
                setUser(null);
                localStorage.removeItem('user');
                localStorage.removeItem('isLoggedIn');
              }}
              className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-white border border-slate-700 hover:bg-slate-800 rounded-xl transition-all"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Content Scrollable Area */}
        <div className="flex-1 overflow-auto p-8 relative">

          {/* Subtle background glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>

          <div className="relative z-10 h-full">

            {/* --- DASHBOARD VIEW --- */}
            {activeTab === 'dashboard' && (
              <>
                {/* Error State */}
                {error && (
                  <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-5 flex items-center gap-4 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                    <AlertCircle className="w-6 h-6 shrink-0" />
                    <p className="text-sm font-semibold">{error}</p>
                  </div>
                )}

                {/* Loading State */}
                {loading && !vms.length && (
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 animate-pulse shadow-xl">
                    <div className="h-12 bg-slate-800 rounded-xl mb-4"></div>
                    <div className="space-y-3">
                      {[1, 2, 3, 4].map(i => <div key={i} className="h-16 bg-slate-800/50 rounded-xl"></div>)}
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {!loading && !error && vms.length === 0 && (
                  <div className="text-center py-28 px-6 border border-dashed border-slate-700 rounded-3xl bg-slate-900/50 shadow-inner">
                    <div className="inline-flex p-4 rounded-2xl bg-slate-800/80 mb-5 border border-slate-700/50 shadow-md">
                      <TerminalSquare className="w-10 h-10 text-slate-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-200 mb-2 drop-shadow-sm">No Instances Found</h2>
                    <p className="text-slate-500 max-w-sm mx-auto text-sm font-medium">You haven't deployed any virtual machines yet. Click 'Deploy New VM' to get started.</p>
                  </div>
                )}

                {/* VM Table */}
                {!loading && !error && vms.length > 0 && (
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.4)]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-950 border-b border-slate-800 text-xs uppercase tracking-widest text-slate-400 font-bold">
                          <th className="py-5 px-6 w-20">ID</th>
                          <th className="py-5 px-6">Name</th>
                          <th className="py-5 px-6">IP Address</th>
                          <th className="py-5 px-6">Resources</th>
                          <th className="py-5 px-6">Status</th>
                          <th className="py-5 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {vms.map((vm) => (
                          <tr key={vm.id} className="hover:bg-slate-800/40 transition-all duration-200 group">
                            <td className="py-4 px-6 text-sm text-slate-500 font-mono font-medium">#{vm.id}</td>
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-4">
                                <div className="p-2.5 bg-slate-800 rounded-xl border border-slate-700 text-slate-300 group-hover:text-indigo-400 group-hover:border-indigo-500/30 transition-all shadow-sm">
                                  <Server className="w-4 h-4" />
                                </div>
                                <span className="font-bold text-slate-200 group-hover:text-white transition-colors text-base">{vm.vm_name}</span>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-sm font-mono text-slate-400 font-medium">
                              {vm.ip_address || <span className="text-slate-600 italic">Pending...</span>}
                            </td>
                            <td className="py-4 px-6">
                              <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
                                <span className="bg-slate-950 px-2 py-1 rounded-md border border-slate-800">{vm.cpu_cores} vCPU</span>
                                <span className="bg-slate-950 px-2 py-1 rounded-md border border-slate-800">{vm.ram_gb} GB RAM</span>
                              </div>
                            </td>
                            <td className="py-4 px-6">
                              <div className={`inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wider shadow-sm ${getStatusTextClass(vm.status)}`}>
                                {getStatusIndicator(vm.status)}
                                {vm.status}
                              </div>
                            </td>
                            <td className="py-4 px-6 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedVm(vm)}
                                  className="text-slate-400 hover:text-indigo-400 text-sm font-bold transition-all px-3 py-1.5 rounded-lg hover:bg-indigo-500/10 border border-transparent hover:border-indigo-500/20 active:scale-95 flex items-center gap-1.5"
                                >
                                  <Settings className="w-4 h-4" />
                                  Manage
                                </button>
                                <button
                                  onClick={() => handleDeleteVm(vm.id)}
                                  disabled={actionLoadingId === vm.id}
                                  className={`text-slate-400 hover:text-red-400 text-sm font-bold transition-all px-3 py-1.5 rounded-lg hover:bg-red-500/10 border border-transparent hover:border-red-500/20 active:scale-95 flex items-center gap-1.5 ${actionLoadingId === vm.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                  {actionLoadingId === vm.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {/* --- ACTIVITY VIEW --- */}
            {activeTab === 'activity' && (
              <div className="h-full flex flex-col">
                {activitiesError && (
                  <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-5 flex items-center gap-4 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                    <AlertCircle className="w-6 h-6 shrink-0" />
                    <p className="text-sm font-semibold">{activitiesError}</p>
                  </div>
                )}
                
                {activitiesLoading && activities.length === 0 ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 animate-pulse shadow-xl flex-1">
                    <div className="space-y-4">
                      {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-16 bg-slate-800/50 rounded-xl"></div>)}
                    </div>
                  </div>
                ) : activities.length === 0 && !activitiesError ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center py-20 px-6 border border-dashed border-slate-700/50 rounded-3xl bg-slate-900/30 max-w-lg w-full backdrop-blur-sm">
                      <div className="inline-flex p-4 rounded-2xl bg-slate-800/80 mb-5 border border-slate-700/50 shadow-md">
                        <Activity className="w-10 h-10 text-slate-400" />
                      </div>
                      <h2 className="text-2xl font-bold text-slate-200 mb-2">No recent activity</h2>
                      <p className="text-slate-500 text-sm font-medium leading-relaxed">System logs, VM creations, and deletions will appear here once they occur. Everything looks quiet right now.</p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.4)] flex-1 flex flex-col">
                    <div className="p-6 border-b border-slate-800 flex justify-between items-center shrink-0">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-indigo-400" />
                        System Activity Log
                      </h3>
                      <span className="bg-indigo-500/10 text-indigo-400 py-1 px-3 rounded-full text-xs font-bold border border-indigo-500/20">
                        {activities.length} Events
                      </span>
                    </div>
                    <div className="divide-y divide-slate-800 flex-1 overflow-y-auto">
                      {activities.map(activity => (
                        <div key={activity.id} className="p-5 hover:bg-slate-800/40 transition-colors flex items-start gap-4 group">
                          <div className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${
                            activity.action === 'CREATED' 
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 group-hover:bg-emerald-500/20 group-hover:border-emerald-500/40' 
                              : activity.action === 'DELETED'
                                ? 'bg-red-500/10 border-red-500/20 text-red-400 group-hover:bg-red-500/20 group-hover:border-red-500/40'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}>
                            {activity.action === 'CREATED' ? <Plus className="w-5 h-5" /> : 
                             activity.action === 'DELETED' ? <Trash2 className="w-5 h-5" /> : 
                             <Activity className="w-5 h-5" />}
                          </div>
                          
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <h4 className="font-bold text-slate-200">
                                {activity.action === 'CREATED' ? 'VM Created' : 
                                 activity.action === 'DELETED' ? 'VM Deleted' : 
                                 activity.action}
                              </h4>
                              <span className="text-xs text-slate-500 flex items-center gap-1 font-medium bg-slate-950 px-2 py-1 rounded-md border border-slate-800">
                                <Clock className="w-3 h-3" />
                                {new Date(activity.created_at).toLocaleString()}
                              </span>
                            </div>
                            
                            <p className="text-sm text-slate-400">
                              {activity.action === 'CREATED' ? (
                                <>Virtual machine <span className="text-white font-mono font-medium bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 mx-1">{activity.vm_name}</span> was successfully deployed with {activity.ram_gb}GB RAM.</>
                              ) : activity.action === 'DELETED' ? (
                                <>Virtual machine <span className="text-white font-mono font-medium bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 mx-1">{activity.vm_name}</span> has been permanently deleted.</>
                              ) : (
                                <>Action {activity.action} on VM {activity.vm_name}</>
                              )}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* --- SETTINGS VIEW --- */}
            {activeTab === 'settings' && (
              <div className="max-w-3xl">
                <h3 className="text-xl font-bold text-white mb-6">Account Settings</h3>
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-lg">
                  <div className="flex items-center gap-6 pb-8 border-b border-slate-800">
                    <div className="w-20 h-20 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 text-3xl font-bold border-2 border-indigo-500/30">
                      {user?.username?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-white">{user?.username}</h4>
                      <p className="text-slate-400 text-sm">Member since 2026</p>
                    </div>
                  </div>
                  <div className="pt-8">
                    <p className="text-slate-500 italic text-sm">More settings coming soon in future updates.</p>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </main>

      {/* Create VM Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden relative">
            <button onClick={() => setIsCreateModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
              <X className="w-6 h-6" />
            </button>
            <div className="p-8">
              <h2 className="text-2xl font-bold text-white mb-2">Deploy New VM</h2>
              <p className="text-slate-400 text-sm mb-6">Enter a unique name for your new virtual machine. </p>

              <form onSubmit={handleCreateVm}>
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-slate-300 mb-2">VM Name</label>
                  <input
                    type="text"
                    required
                    pattern="[a-zA-Z0-9-]+"
                    title="Only alphanumeric characters and hyphens allowed"
                    value={newVmName}
                    onChange={(e) => setNewVmName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    placeholder="e.g. web-server-01"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">RAM (Memory)</label>
                    <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-inner">
                      <button
                        type="button"
                        onClick={() => setNewVmRam(prev => Math.max(0.5, parseFloat(prev || 0) - 0.5))}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                      >
                        <span className="text-xl font-bold w-5 h-5 flex items-center justify-center">-</span>
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="2"
                        value={newVmRam}
                        onChange={(e) => setNewVmRam(e.target.value)}
                        className="w-full bg-transparent text-center text-white focus:outline-none font-semibold text-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setNewVmRam(prev => Math.min(2, parseFloat(prev || 0) + 0.5))}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                      >
                        <span className="text-xl font-bold w-5 h-5 flex items-center justify-center">+</span>
                      </button>
                      <span className="text-slate-500 pr-3 font-medium text-sm select-none">GB</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">Min 0.5GB (0.5 = 512MB)</p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-300 mb-2">Disk Space</label>
                    <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-inner">
                      <button
                        type="button"
                        onClick={() => setNewVmDisk(prev => Math.max(4, parseInt(prev || 0) - 1))}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                      >
                        <span className="text-xl font-bold w-5 h-5 flex items-center justify-center">-</span>
                      </button>
                      <input
                        type="number"
                        step="1"
                        min="4"
                        max="200"
                        value={newVmDisk}
                        onChange={(e) => setNewVmDisk(e.target.value)}
                        className="w-full bg-transparent text-center text-white focus:outline-none font-semibold text-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setNewVmDisk(prev => Math.min(200, parseInt(prev || 0) + 1))}
                        className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors active:scale-95"
                      >
                        <span className="text-xl font-bold w-5 h-5 flex items-center justify-center">+</span>
                      </button>
                      <span className="text-slate-500 pr-3 font-medium text-sm select-none">GB</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">Min 4GB</p>
                  </div>
                </div>
                <div className="flex gap-3 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl font-semibold text-slate-300 hover:bg-slate-800 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !newVmName.trim()}
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                    Deploy VM
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SSH Details Modal */}
      {selectedVm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setSelectedVm(null)} className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors">
              <X className="w-6 h-6" />
            </button>
            <div className="p-8">
              <div className="flex items-center gap-4 mb-6">
                <div className="p-3 bg-indigo-500/10 rounded-xl border border-indigo-500/20 text-indigo-400">
                  <Terminal className="w-8 h-8" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">{selectedVm.vm_name}</h2>
                  <div className="flex items-center gap-2 mt-1">
                    {getStatusIndicator(selectedVm.status)}
                    <span className={`text-xs font-bold uppercase tracking-wider ${getStatusTextClass(selectedVm.status).split(' ')[0]}`}>{selectedVm.status}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center justify-between group">
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">IP Address</p>
                    <p className="text-white font-mono text-lg">{selectedVm.ip_address || 'Pending...'}</p>
                  </div>
                  <button
                    onClick={() => copyToClipboard(selectedVm.ip_address, 'ip')}
                    disabled={!selectedVm.ip_address}
                    className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50"
                  >
                    {copiedField === 'ip' ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center justify-between group">
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">SSH Details</p>
                    <p className="text-slate-400 text-sm mb-1">Username: <span className="text-white font-mono">{selectedVm.ssh_user || 'ubuntu'}</span></p>
                    <div className="flex items-center gap-2">
                      <p className="text-slate-400 text-sm">Password: <span className={`text-white font-mono transition-all ${showSshKey ? '' : 'blur-sm select-none'}`}>{selectedVm.ssh_key || 'ubuntu-lvm-secure-2026'}</span></p>
                      <button onClick={() => setShowSshKey(!showSshKey)} className="text-slate-500 hover:text-white transition-colors" title="Toggle password visibility">
                        {showSshKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => copyToClipboard(selectedVm.ssh_key || 'ubuntu-lvm-secure-2026', 'pass')}
                    className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
                  >
                    {copiedField === 'pass' ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Connect via Terminal</p>
                  <div className="flex items-center justify-between gap-4 bg-slate-900 rounded-lg p-3 border border-slate-800">
                    <code className="text-emerald-400 text-sm font-mono flex-1 overflow-x-auto whitespace-nowrap">
                      ssh {selectedVm.ssh_user || 'ubuntu'}@{selectedVm.ip_address || '<IP>'}
                    </code>
                    <button
                      onClick={() => copyToClipboard(`ssh ${selectedVm.ssh_user || 'ubuntu'}@${selectedVm.ip_address}`, 'ssh')}
                      disabled={!selectedVm.ip_address}
                      className="p-1.5 rounded-md text-slate-400 hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50 shrink-0"
                    >
                      {copiedField === 'ssh' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Change Password Section */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mt-6 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 bg-indigo-500 h-full"></div>
                  <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-indigo-400" />
                    Change SSH Password
                  </h3>
                  <form onSubmit={handleUpdatePassword} className="flex items-end gap-3">
                    <div className="flex-1 relative">
                      <label className="block text-xs text-slate-400 mb-1.5">New Password</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={newSshPassword}
                          onChange={(e) => setNewSshPassword(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 pr-10 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all"
                          placeholder="Enter new password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={isUpdatingPassword || !newSshPassword}
                      className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-indigo-600 text-white px-4 py-2 text-sm rounded-lg font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 hover:border-indigo-500"
                    >
                      {isUpdatingPassword ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Update'}
                    </button>
                  </form>
                  {passwordUpdateSuccess && (
                    <p className="text-emerald-400 text-xs font-semibold mt-3 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Password updated successfully in DB and VM
                    </p>
                  )}
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
