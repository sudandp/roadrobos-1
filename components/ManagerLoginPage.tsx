import React, { useState } from 'react';
import { type AdminUser } from '../types';
import { KeyIcon } from './icons/Icons';
import { signIn } from '../src/auth';
import { requirePortalRole } from '../src/adminAccess';
import { bikeImages } from '../src/assets/bikeImports';

interface ManagerLoginPageProps {
  onLoginSuccess: (user: AdminUser) => void;
  onBackToHome: () => void;
  onGoToAdminLogin?: () => void;
}

const showcaseBikes = [
  {
    id: 'ather',
    name: 'Ather 450X Gen 3',
    tagline: 'Smart Connected EV Scooter',
    image: bikeImages.ather450x[0],
    badge: '⚡ 100% Electric Fleet',
    specs: 'Top Speed: 90 km/h • 146 km TrueRange',
    accentColor: '#10B981',
  },
  {
    id: 'bmw',
    name: 'BMW G310 R',
    tagline: 'Premium German Roadster',
    image: bikeImages.bmwg310r[0],
    badge: '🏍️ Performance Superbike',
    specs: '313cc • 34 BHP • Dual Channel ABS',
    accentColor: '#38BDF8',
  },
  {
    id: 'yamaha',
    name: 'Yamaha MT-15 V2',
    tagline: 'Hyper Naked Street Fighter',
    image: bikeImages.yamahamt15[0],
    badge: '🔥 Urban Aggressor',
    specs: '155cc Liquid-Cooled • VVA System',
    accentColor: '#F59E0B',
  },
];

const ManagerLoginPage: React.FC<ManagerLoginPageProps> = ({
  onLoginSuccess,
  onBackToHome,
  onGoToAdminLogin
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'General Manager' | 'Service Manager'>('General Manager');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentBikeIdx, setCurrentBikeIdx] = useState(0);

  const isGeneralManager = selectedRole === 'General Manager';
  const currentBike = showcaseBikes[currentBikeIdx];

  const handleNextBike = () => {
    setCurrentBikeIdx((prev) => (prev + 1) % showcaseBikes.length);
  };

  const handlePrevBike = () => {
    setCurrentBikeIdx((prev) => (prev - 1 + showcaseBikes.length) % showcaseBikes.length);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const result = await signIn(email.trim(), password);

      if (result.success && result.user) {
        const allowedRoles = isGeneralManager
          ? ['generalmanager'] as const
          : ['servicemanager', 'service_manager'] as const;
        const portalRole = await requirePortalRole(result.user.id, allowedRoles);
        if (!portalRole) {
          setError(`This account does not have ${selectedRole} access.`);
          return;
        }
        const managerUser: AdminUser = {
          id: result.user.id,
          name:
            (result.user as any).name ||
            (result.user as any).user_metadata?.name ||
            (isGeneralManager ? 'General Manager' : 'Service Manager'),
          email: result.user.email || '',
          role: {
            id: isGeneralManager ? 'generalmanager' : 'servicemanager',
            name: selectedRole,
            permissions: []
          },
          passwordHash: ''
        };
        onLoginSuccess(managerUser);
      } else {
        setError(result.error || 'Invalid manager credentials. Please verify and try again.');
      }
    } catch (err) {
      setError('An error occurred during authentication.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen py-4 px-3 sm:px-6 lg:px-8 flex flex-col justify-center items-center font-sans relative overflow-x-hidden">
      {/* Subtle organic background lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-30" xmlns="http://www.w3.org/2000/svg">
        <path d="M-100,180 C300,40 600,400 1200,80 C1500,-80 1800,280 2100,120" fill="none" stroke="#E2DAD0" strokeWidth="1.5" />
        <path d="M-50,550 C400,300 800,750 1400,400 C1800,180 2000,650 2300,450" fill="none" stroke="#E2DAD0" strokeWidth="1.5" />
      </svg>

      <div className="w-full max-w-5xl relative z-10 my-auto">
        {/* Top bar with back button & portal badge */}
        <div className="mb-3 flex items-center justify-between px-1">
          <button
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:text-slate-950 transition-colors bg-white/90 backdrop-blur-xs px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs hover:shadow-xs"
          >
            <span>←</span>
            <span>Back to RoAd RoBo's</span>
          </button>

          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900/80 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            Manager Operations Desk
          </span>
        </div>

        {/* Master Split Card */}
        <div className="bg-white rounded-[28px] sm:rounded-[32px] border-[1.5px] border-[#084C3E]/30 shadow-[0_20px_50px_-10px_rgba(4,36,28,0.15)] overflow-hidden flex flex-col md:flex-row relative">
          
          {/* LEFT COLUMN: Login Form Area */}
          <div className="w-full md:w-[48%] p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-white z-10">
            <div>
              {/* Brand Header */}
              <div className="flex items-center gap-2.5 mb-5 cursor-pointer" onClick={onBackToHome}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs transition-colors ${
                  isGeneralManager
                    ? 'bg-gradient-to-br from-primary via-[#084C3E] to-primary-light'
                    : 'bg-gradient-to-br from-amber-600 via-orange-600 to-amber-500'
                }`}>
                  <span className="text-white font-black text-sm tracking-tight">RR</span>
                </div>
                <div>
                  <span className="text-lg font-extrabold text-slate-900 tracking-tight block leading-none">
                    RoAd <span className={isGeneralManager ? 'text-primary' : 'text-amber-600'}>RoBo's</span>
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                    Operations & Fleet Hub
                  </span>
                </div>
              </div>

              {/* Title & Subtitle */}
              <div className="mb-4">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E1B4B] tracking-tight font-heading">
                  Welcome Back!
                </h1>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Please Log in to your {selectedRole} portal.
                </p>
              </div>

              {/* Segmented Pill Role Selector */}
              <div className="flex p-1 bg-[#F4F7FB] border border-slate-200 rounded-xl mb-4">
                <button
                  type="button"
                  onClick={() => setSelectedRole('General Manager')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                    isGeneralManager
                      ? 'bg-white text-primary shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>🏢</span>
                  <span>General Manager</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedRole('Service Manager')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                    !isGeneralManager
                      ? 'bg-white text-amber-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>🔧</span>
                  <span>Service Manager</span>
                </button>
              </div>

              {/* Error Alert */}
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl p-3 mb-4 flex items-start gap-2">
                  <svg className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleLogin} noValidate className="space-y-3.5">
                {/* Email Address */}
                <div>
                  <div className="border border-slate-300 focus-within:border-emerald-600 focus-within:ring-1 focus-within:ring-emerald-600 rounded-xl px-3.5 py-2 transition-all bg-white">
                    <label htmlFor="manager-email" className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="manager-email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isGeneralManager ? 'general@roadrobos.com' : 'service@roadrobos.com'}
                      className="w-full bg-transparent text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none mt-0.5"
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="border border-slate-300 focus-within:border-emerald-600 focus-within:ring-1 focus-within:ring-emerald-600 rounded-xl px-3.5 py-2 transition-all bg-white relative">
                    <label htmlFor="manager-password" className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Password
                    </label>
                    <div className="flex items-center justify-between mt-0.5">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="manager-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full bg-transparent text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none pr-8"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-slate-400 hover:text-slate-700 transition-colors p-0.5"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Options Row */}
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span className="text-slate-500 font-medium text-[11px]">Remember me</span>
                  </label>
                  <a
                    href="mailto:support@roadrobos.com?subject=Manager%20Password%20Reset"
                    className="text-[#E06A55] hover:text-[#C5533F] font-semibold text-[11px] transition-colors"
                  >
                    Forgot password?
                  </a>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`flex-1 text-white font-bold text-xs py-3 px-5 rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] ${
                      isGeneralManager
                        ? 'bg-[#084C3E] hover:bg-[#04241C]'
                        : 'bg-amber-700 hover:bg-amber-800'
                    }`}
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Authenticating...</span>
                      </div>
                    ) : (
                      <>
                        <KeyIcon className="w-3.5 h-3.5" />
                        <span>Login as {selectedRole.split(' ')[0]}</span>
                      </>
                    )}
                  </button>

                  {onGoToAdminLogin && (
                    <button
                      type="button"
                      onClick={onGoToAdminLogin}
                      className="border border-slate-300 hover:border-slate-400 text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 font-bold text-xs py-3 px-4 rounded-xl transition-all whitespace-nowrap"
                    >
                      Admin Portal
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Bottom Agreement */}
            <p className="text-[10px] text-slate-400 mt-5 pt-3 border-t border-slate-100 leading-relaxed">
              By signing in you agree to our{' '}
              <a href="/terms-of-service" className="text-slate-600 underline hover:text-slate-900">
                Terms of Service
              </a>{' '}
              and that you have read our{' '}
              <a href="/privacy-policy" className="text-slate-600 underline hover:text-slate-900">
                Privacy Policy
              </a>
              .
            </p>
          </div>

          {/* FLOATING CENTER BADGE */}
          <button
            type="button"
            onClick={handleNextBike}
            title="Preview Next Fleet Bike"
            className="hidden md:flex absolute left-[48%] top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 shadow-md shadow-amber-400/30 items-center justify-center text-slate-950 z-30 border-2 border-white transition-all duration-300 hover:scale-110 active:scale-95"
          >
            <svg className="w-3.5 h-3.5 ml-0.5 text-slate-950" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>

          {/* RIGHT COLUMN: Client-Focused Smart Bike Rental Showcase */}
          <div className="w-full md:w-[52%] relative min-h-[340px] md:min-h-[500px] bg-gradient-to-br from-[#063328] via-[#04241C] to-[#021812] overflow-hidden flex flex-col justify-between p-6 sm:p-8 text-white">
            
            {/* Ambient Lighting & Speed Grid Accent */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_40%,rgba(16,185,129,0.18)_0%,transparent_60%)] pointer-events-none"></div>
            
            {/* Subtle Circuit / Speed Overlay */}
            <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="fleet-grid-mgr" width="30" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 30 0 L 0 0 0 30" fill="none" stroke="white" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#fleet-grid-mgr)" />
            </svg>

            {/* Top Bar: Telematics & City Badge */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full text-[10px] font-bold text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                <span>OPERATIONS NETWORK LIVE</span>
              </div>

              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-[10px] font-semibold text-slate-300 border border-white/10">
                <span>📍 Bangalore Hub</span>
              </div>
            </div>

            {/* Center: Prominent High-End Bike Cutout with Radial Stage & Floating Feature Pills */}
            <div className="relative z-10 my-auto flex flex-col items-center justify-center py-2">
              {/* Glowing Stage Platform */}
              <div className="relative w-full max-w-[340px] sm:max-w-[380px] h-[190px] sm:h-[220px] flex items-center justify-center">
                {/* Radial Glow underneath bike */}
                <div className={`absolute bottom-2 w-48 sm:w-60 h-10 rounded-full blur-xl transform scale-y-50 ${
                  isGeneralManager ? 'bg-emerald-400/25' : 'bg-amber-400/25'
                }`}></div>
                <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/10 via-transparent to-transparent rounded-3xl pointer-events-none"></div>

                {/* Bike Image with smooth transition */}
                <img
                  key={currentBike.id}
                  src={currentBike.image}
                  alt={currentBike.name}
                  className="max-h-[170px] sm:max-h-[200px] w-auto object-contain drop-shadow-[0_15px_25px_rgba(0,0,0,0.6)] transform hover:scale-105 transition-all duration-500 animate-fadeIn"
                />

                {/* Floating Micro-Badge on top of bike */}
                <div className="absolute top-1 left-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-emerald-500/30 text-[10px] font-bold text-emerald-300 shadow-sm">
                  <span>{currentBike.badge}</span>
                </div>
              </div>

              {/* Quick Bike Features Row */}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-slate-200">
                  ⚡ GPS Tracking
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-slate-200">
                  🛡️ Comprehensive Insurance
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-slate-200">
                  🔑 Keyless Unlock
                </span>
              </div>
            </div>

            {/* Bottom Bar: Bike Title & Interactive Navigation Carousel */}
            <div className="relative z-10 flex items-end justify-between pt-2 border-t border-white/10">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                    {currentBike.name}
                  </h3>
                </div>
                <p className="text-[11px] text-emerald-300 font-medium">
                  {currentBike.specs}
                </p>
              </div>

              {/* Interactive < Prev / Next > Switcher */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevBike}
                  aria-label="Previous bike"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-xs text-white transition-colors"
                >
                  ←
                </button>
                <div className="px-2.5 py-0.5 rounded-full bg-white text-slate-900 text-[11px] font-black tracking-tight shadow-sm">
                  {currentBikeIdx + 1} / {showcaseBikes.length}
                </div>
                <button
                  type="button"
                  onClick={handleNextBike}
                  aria-label="Next bike"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-xs text-white transition-colors"
                >
                  →
                </button>
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};

export default ManagerLoginPage;
