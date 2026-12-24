import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc, addDoc, updateDoc } from 'firebase/firestore';
import { Car, Clock, User, Trash2, Plus, Monitor, Wrench, Settings, Eye, EyeOff, Edit2, Save, X, Download, FileText, MessageSquare, AlertTriangle, Lock, ArrowUp, ArrowDown } from 'lucide-react';

// --- INITIALISATION FIREBASE ---
const appId = import.meta.env.VITE_SM_RACING_APP_ID || 'sm-racing-default';
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- CONSTANTES ---
const DEFAULT_CHECKLIST = [
  "État général de la carrosserie", "Fixation des ailes avant", "Fixation des ailes arrière",
  "Intégralité des serrages du train avant", "Intégralité des serrages du train arrière",
  "État des pneumatiques", "État des plaquettes de freins", "Vérification de la pédale de frein",
  "Contrôle de la zone moteur", "Absence de fuite", "Serrages et fixation du moteur",
  "Niveau de liquide de refroidissement", "Niveau de liquide de frein", "Refuel (Litrage)"
];
const DEFAULT_SETUP_FIELDS = [];
const DEFAULT_SESSION_NAMES = [
  "ESSAI 1", "ESSAI 2", "ESSAI 3",
  "QUALIF 1", "QUALIF 2", "QUALIF 3",
  "COURSE 1", "COURSE 2", "COURSE 3",
  "WARM UP", "TRAINING"
];

const defaultCarState = {
  carNumber: '', model: '', category: '',
  carPhoto: '', carImgPosX: 50, carImgPosY: 50, carImgFit: 'cover',
  driverName: '', driverPhoto: '', driverImgPosX: 50, driverImgPosY: 50, driverImgFit: 'cover',
  driverName2: '', driverPhoto2: '', driverImgPosX2: 50, driverImgPosY2: 50, driverImgFit2: 'cover',
  driverName3: '', driverPhoto3: '', driverImgPosX3: 50, driverImgPosY3: 50, driverImgFit3: 'cover',
  targetPressures: { coldFL: '', coldFR: '', coldRL: '', coldRR: '', hotFL: '', hotFR: '', hotRL: '', hotRR: '' }
};

// --- COMPOSANTS UTILITAIRES ---
const compressImageDataUrl = (dataUrl) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 800;
      let scaleSize = 1;
      if (img.width > MAX_WIDTH) {
        scaleSize = MAX_WIDTH / img.width;
      }
      canvas.width = img.width * scaleSize;
      canvas.height = img.height * scaleSize;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = dataUrl;
  });
};

const ImageCropperModal = ({ src, onCrop, onCancel }) => {
  const imgRef = React.useRef(null);
  const [box, setBox] = useState(null);
  const [start, setStart] = useState(null);

  const getPos = (e) => {
    const rect = imgRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(clientX - rect.left, rect.width)),
      y: Math.max(0, Math.min(clientY - rect.top, rect.height))
    };
  };

  const handleStart = (e) => {
    const pos = getPos(e);
    setStart(pos);
    setBox({ x: pos.x, y: pos.y, w: 0, h: 0 });
  };

  const handleMove = (e) => {
    if (!start) return;
    const pos = getPos(e);
    setBox({
      x: Math.min(start.x, pos.x),
      y: Math.min(start.y, pos.y),
      w: Math.abs(pos.x - start.x),
      h: Math.abs(pos.y - start.y)
    });
  };

  const handleEnd = () => {
    setStart(null);
  };

  const handleCrop = () => {
    if (!box || box.w < 10 || box.h < 10) {
      onCrop(src);
      return;
    }
    const img = imgRef.current;
    const scaleX = img.naturalWidth / img.width;
    const scaleY = img.naturalHeight / img.height;

    const canvas = document.createElement('canvas');
    canvas.width = box.w * scaleX;
    canvas.height = box.h * scaleY;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(
      img,
      box.x * scaleX,
      box.y * scaleY,
      box.w * scaleX,
      box.h * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );
    onCrop(canvas.toDataURL('image/jpeg', 0.9));
  };

  return (
    <div className="fixed inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center p-4">
      <h3 className="text-white font-black italic tracking-widest text-lg sm:text-xl mb-4 text-center">
        RECADRAGE<br /><span className="text-xs sm:text-sm text-zinc-400 font-bold">Glissez sur l'image pour recadrer (Laissez vide pour garder l'original)</span>
      </h3>
      <div
        className="relative border-2 border-zinc-700 bg-black overflow-hidden shadow-2xl touch-none"
        onPointerDown={handleStart}
        onPointerMove={handleMove}
        onPointerUp={handleEnd}
        onPointerCancel={handleEnd}
      >
        <img
          ref={imgRef}
          src={src}
          alt="Cropper"
          className="max-w-full max-h-[60vh] object-contain pointer-events-none select-none"
          draggable={false}
        />
        {box && (
          <div
            className="absolute border-2 border-red-500 bg-red-500/30"
            style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          />
        )}
      </div>
      <div className="flex gap-3 sm:gap-4 mt-6 sm:mt-8 w-full max-w-sm">
        <button onClick={onCancel} className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold text-white transition-colors">ANNULER</button>
        <button onClick={handleCrop} className="flex-1 py-3 bg-red-600 hover:bg-red-500 rounded-lg font-black italic tracking-wider text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] transition-colors">VALIDER</button>
      </div>
    </div>
  );
};

const Card = ({ children, className = '', ...props }) => (
  <div className={`bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-xl ${className}`} {...props}>
    {children}
  </div>
);

const Button = ({ children, onClick, className = '' }) => (
  <button
    onClick={onClick}
    className={`bg-red-600 hover:bg-red-700 text-white font-black italic tracking-wider rounded-lg transition-colors flex items-center justify-center gap-2 ${className}`}
  >
    {children}
  </button>
);

const useCountdown = (targetDateStr) => {
  const [timeLeft, setTimeLeft] = useState({ str: '--:--:--', isUrgent: false, isPassed: false });

  useEffect(() => {
    if (!targetDateStr) {
      setTimeLeft({ str: '--:--:--', isUrgent: false, isPassed: false });
      return;
    }

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const target = new Date(targetDateStr).getTime();
      const difference = target - now;

      if (difference <= 0) {
        setTimeLeft({ str: '00:00:00', isUrgent: true, isPassed: true });
      } else {
        const h = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((difference % (1000 * 60)) / 1000);

        const isUrgent = difference <= 5 * 60 * 1000;

        setTimeLeft({
          str: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`,
          isUrgent,
          isPassed: false
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetDateStr]);

  return timeLeft;
};

const useElementSize = (ref) => {
  const [size, setSize] = useState({ width: 480, height: 360 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => update());
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [ref]);

  return size;
};

// --- VUES PRINCIPALES ---

const TVMonitorView = ({ schedules, cars, settings, checklistPoints, authMechanic, isKioskMode, initialTvMode }) => {
  const isPiloteOnly = Boolean(isKioskMode && initialTvMode === 'pilote');
  const [mode, setMode] = useState(isPiloteOnly ? 'pilote' : (initialTvMode || 'pilote'));
  const [nowTime, setNowTime] = useState(Date.now());
  const [tvCarFilter, setTvCarFilter] = useState('all');

  useEffect(() => {
    if (isPiloteOnly) {
      setMode('pilote');
      setTvCarFilter('all');
      return;
    }
    if (initialTvMode) {
      setMode(initialTvMode);
    }
  }, [isPiloteOnly, initialTvMode]);

  useEffect(() => {
    if (!isPiloteOnly && authMechanic) setMode('meca');
  }, [authMechanic, isPiloteOnly]);

  useEffect(() => {
    const interval = setInterval(() => setNowTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const themeColor = settings?.themeColor || '#dc2626';
  const themeGlow = settings?.themeColor ? `${settings.themeColor}80` : 'rgba(220,38,38,0.8)';
  const tvFont = settings?.tvFont || "'Inter', sans-serif";

  const bgStyle = {
    backgroundColor: 'transparent',
    fontFamily: tvFont,
    backgroundImage: settings?.bgStyle === 'clean'
      ? 'none'
      : `repeating-linear-gradient(45deg, rgba(17,17,17,0.35) 25%, transparent 25%, transparent 75%, rgba(17,17,17,0.35) 75%, rgba(17,17,17,0.35)), repeating-linear-gradient(45deg, rgba(17,17,17,0.35) 25%, rgba(5,5,5,0.25) 25%, rgba(5,5,5,0.25) 75%, rgba(17,17,17,0.35) 75%, rgba(17,17,17,0.35))`,
    backgroundPosition: '0 0, 10px 10px',
    backgroundSize: '20px 20px'
  };

  const visibleSchedules = schedules.filter(s => s.displayOnTV !== false);
  const activeSchedules = [];
  const schedulesByCar = {};

  visibleSchedules.forEach(s => {
    if (!schedulesByCar[s.carId]) schedulesByCar[s.carId] = [];
    schedulesByCar[s.carId].push(s);
  });

  Object.entries(schedulesByCar).forEach(([carId, carSchedules]) => {
    let active = carSchedules.find(s => {
      if (s.trackTime) return new Date(s.trackTime).getTime() > nowTime;
      if (s.preGridTime) return new Date(s.preGridTime).getTime() + (60 * 60 * 1000) > nowTime;
      return false;
    });

    if (!active) {
      let lastFinishedTime = 0;
      carSchedules.forEach(s => {
        if (s.trackTime || s.preGridTime) {
          const endTime = s.trackTime
            ? new Date(s.trackTime).getTime()
            : new Date(s.preGridTime).getTime() + (60 * 60 * 1000);
          if (endTime <= nowTime && endTime > lastFinishedTime) {
            lastFinishedTime = endTime;
          }
        }
      });

      const postSessionMaintenances = carSchedules.filter(s =>
        !s.trackTime && !s.preGridTime && (lastFinishedTime === 0 || (s.createdAt || 0) > lastFinishedTime)
      );

      if (postSessionMaintenances.length > 0) {
        active = postSessionMaintenances[postSessionMaintenances.length - 1];
      } else {
        active = {
          id: `standby-maint-${carId}`,
          carId: carId,
          sessionName: 'MAINTENANCE',
          preGridTime: null,
          trackTime: null,
          techStatus: 'red',
          checklist: [],
          displayOnTV: true
        };
      }
    }

    if (active) activeSchedules.push(active);
  });

  if (mode === 'meca') {
    cars.forEach(car => {
      const hasActiveSession = activeSchedules.some(s => s.carId === car.id);
      if (!hasActiveSession) {
        activeSchedules.push({
          id: `dummy-${car.id}`,
          carId: car.id,
          sessionName: 'MAINTENANCE',
          preGridTime: null,
          trackTime: null,
          techStatus: 'red',
          checklist: [],
          displayOnTV: true
        });
      }
    });
  }

  activeSchedules.sort((a, b) => {
    const timeA = a.preGridTime ? new Date(a.preGridTime).getTime() : Infinity;
    const timeB = b.preGridTime ? new Date(b.preGridTime).getTime() : Infinity;
    if (timeA === timeB) return 0;
    return timeA - timeB;
  });

  const displayedSchedules = isPiloteOnly || tvCarFilter === 'all'
    ? activeSchedules
    : activeSchedules.filter(s => s.carId === tvCarFilter);

  const renderLogo = (pos, className = "h-20 object-contain") => {
    const hasTeam = settings?.teamLogo && (settings.teamLogoPos || 'header-left') === pos;
    const hasLegacySponsor = settings?.sponsorLogo && (settings.sponsorLogoPos || 'bottom-right') === pos;
    if (!hasTeam && !hasLegacySponsor) return null;
    return (
      <div className={`flex gap-4 items-center z-40 ${pos.includes('bottom') ? 'p-2.5 sm:p-3 bg-zinc-900/80 rounded-xl backdrop-blur-md border border-zinc-800 shadow-2xl' : ''}`}>
        {hasTeam && <img src={settings.teamLogo} alt="Team" className={className} />}
        {hasLegacySponsor && <img src={settings.sponsorLogo} alt="Sponsors Legacy" className={className} />}
      </div>
    );
  };

  const sponsorList = (settings?.sponsors || []).filter(s => Boolean(s?.image));
  const sponsorCount = sponsorList.length;
  const hasSponsors = sponsorCount > 0;

  const cardCount = displayedSchedules.length;
  const isCompactLayout = cardCount >= 3;
  const isDenseLayout = cardCount >= 5;
  const isUltraDenseLayout = cardCount >= 7;

  const sponsorBannerHeightPx = isUltraDenseLayout
    ? (sponsorCount <= 6 ? 60 : 54)
    : isDenseLayout
      ? (sponsorCount <= 6 ? 72 : 64)
      : sponsorCount <= 4
        ? 84
        : 76;

  const sponsorLogoHeightPx = Math.max(32, Math.round(sponsorBannerHeightPx * 0.68));

  const sponsorGapPx =
    sponsorCount <= 4 ? 16 : sponsorCount <= 8 ? 12 : 8;

  const navOffsetPx = isKioskMode ? 0 : 68;
  const totalBottomReservedPx = navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 8 : 12);

  const getGridLayoutClasses = (count) => {
    if (count <= 1) return 'grid-cols-1 max-w-3xl mx-auto w-full md:grid-rows-1';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2 md:grid-rows-1';
    if (count === 3) return 'grid-cols-1 md:grid-cols-3 md:grid-rows-1';
    if (count === 4) return 'grid-cols-1 sm:grid-cols-2 md:grid-rows-2';
    if (count <= 6) return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 md:grid-rows-2';
    if (count <= 8) return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4 md:grid-rows-2';
    return 'grid-cols-1 sm:grid-cols-2 md:grid-cols-5 md:grid-rows-2';
  };

  const densityMode = cardCount >= 7 ? 'dense' : cardCount >= 4 ? 'compact' : 'normal';

  return (
    <div
      className={`min-h-full md:h-full w-full overflow-y-auto md:overflow-hidden flex flex-col text-white ${isUltraDenseLayout ? 'p-2 sm:p-2.5 sm:px-4 sm:pt-2.5' : 'p-2.5 sm:p-3.5 sm:px-5 sm:pt-3'} relative`}
      style={{ ...bgStyle, paddingBottom: `${totalBottomReservedPx}px` }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,700;0,900&family=Montserrat:ital,wght@0,400;0,700;0,900&family=Oswald:wght@400;700&family=Rajdhani:wght@400;700&family=Teko:wght@400;700&display=swap');
      `}</style>

      <div className="fixed left-3 sm:left-6 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-left', 'h-14 sm:h-20 md:h-28 object-contain')}</div>
      <div className="fixed left-1/2 transform -translate-x-1/2 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-center', 'h-14 sm:h-20 md:h-28 object-contain')}</div>
      <div className="fixed right-3 sm:right-6 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-right', 'h-14 sm:h-20 md:h-28 object-contain')}</div>

      {hasSponsors && (
        <div
          className="fixed left-0 right-0 w-full bg-zinc-950/95 backdrop-blur-xl border-t-2 border-zinc-800 z-40 shadow-[0_-10px_30px_rgba(0,0,0,0.85)] flex items-center justify-center pointer-events-none px-3 sm:px-6"
          style={{
            bottom: `${navOffsetPx}px`,
            height: `${sponsorBannerHeightPx}px`,
            borderTopColor: themeColor,
          }}
        >
          <div
            className="w-full h-full grid items-center justify-items-center"
            style={{
              gridTemplateColumns: `repeat(${sponsorCount}, minmax(0, 1fr))`,
              gap: `${sponsorGapPx}px`,
            }}
          >
            {sponsorList.map((s) => (
              <div
                key={s.id}
                className="w-full flex items-center justify-center overflow-hidden px-1 sm:px-2"
                style={{
                  height: `${sponsorLogoHeightPx}px`,
                  maxWidth: '260px',
                }}
              >
                <img
                  src={s.image}
                  alt="Sponsor"
                  className="w-full h-full object-contain object-center drop-shadow-xl select-none"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={`flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 border-b-2 flex-shrink-0 ${isUltraDenseLayout ? 'mb-2 pb-1.5' : isCompactLayout ? 'mb-2.5 pb-2' : 'mb-3 pb-2.5'}`} style={{ borderColor: themeColor }}>
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {renderLogo('header-left', isUltraDenseLayout ? 'h-10 sm:h-12 object-contain' : 'h-11 sm:h-14 md:h-16 object-contain')}
          <div className="flex flex-col min-w-0">
            <h1 className={`${isUltraDenseLayout ? 'text-xl sm:text-3xl' : isCompactLayout ? 'text-2xl sm:text-4xl' : 'text-2xl sm:text-4xl md:text-5xl'} font-black tracking-tighter italic text-white uppercase leading-none truncate`} style={{ textShadow: `0 0 15px ${themeGlow}` }}>
              {settings?.tvTitle || "SM RACING"}
            </h1>
            <span className={`${isUltraDenseLayout ? 'text-[11px] sm:text-sm' : isCompactLayout ? 'text-xs sm:text-base' : 'text-xs sm:text-lg md:text-xl'} uppercase tracking-widest font-bold mt-0.5 leading-none truncate`} style={{ color: themeColor }}>
              {settings?.tvSubtitle || "LIVE MONITORING"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2.5 flex-wrap">
          {!isPiloteOnly && (
            <div className={`bg-zinc-900 border border-zinc-700 rounded-xl flex items-center shadow-xl flex-1 sm:flex-initial min-w-0 ${isUltraDenseLayout ? 'px-2 py-1 text-xs' : 'px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm'}`}>
              <Car size={isUltraDenseLayout ? 14 : 16} className="mr-1.5 flex-shrink-0" style={{ color: themeColor }} />
              <select
                value={tvCarFilter}
                onChange={(e) => setTvCarFilter(e.target.value)}
                className="bg-transparent text-white font-black italic tracking-wider focus:outline-none uppercase cursor-pointer appearance-none truncate w-full"
              >
                <option value="all">TOUTES LES VOITURES</option>
                {cars.map(c => <option key={c.id} value={c.id} className="bg-zinc-900 text-white">#{c.carNumber} - {[c.driverName, c.driverName2, c.driverName3].filter(Boolean).join(' / ')}</option>)}
              </select>
            </div>
          )}

          {!isPiloteOnly && !authMechanic && (
            <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-1 flex shadow-xl pointer-events-auto flex-shrink-0">
              <button
                onClick={() => setMode('pilote')}
                className={`${isUltraDenseLayout ? 'px-2.5 py-1 text-[11px] sm:text-xs' : 'px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm'} rounded-lg font-black italic tracking-wider transition-colors whitespace-nowrap ${mode === 'pilote' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'pilote' ? themeColor : 'transparent' }}
              >
                PILOTE
              </button>
              <button
                onClick={() => setMode('meca')}
                className={`${isUltraDenseLayout ? 'px-2.5 py-1 text-[11px] sm:text-xs' : 'px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm'} rounded-lg font-black italic tracking-wider transition-colors whitespace-nowrap ${mode === 'meca' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'meca' ? themeColor : 'transparent' }}
              >
                ZONE MECA
              </button>
            </div>
          )}

          <div className={`bg-zinc-900/80 border border-zinc-700 rounded-xl flex items-center gap-1.5 sm:gap-2.5 shadow-xl pointer-events-auto flex-shrink-0 ${isUltraDenseLayout ? 'px-2.5 py-1' : 'px-2.5 sm:px-4 py-1.5'}`}>
            <Clock className={isUltraDenseLayout ? 'w-4 h-4' : 'w-4 h-4 sm:w-6 sm:h-6'} style={{ color: themeColor }} />
            <div className={`${isUltraDenseLayout ? 'text-sm sm:text-lg' : 'text-sm sm:text-2xl'} font-mono font-bold leading-none whitespace-nowrap`}>{new Date(nowTime).toLocaleTimeString()}</div>
          </div>
          {renderLogo('header-right', isUltraDenseLayout ? 'h-10 sm:h-12 object-contain' : 'h-11 sm:h-14 md:h-16 object-contain')}
        </div>
      </div>

      <div className={`grid ${getGridLayoutClasses(cardCount)} ${isUltraDenseLayout ? 'gap-2' : isDenseLayout ? 'gap-2.5 sm:gap-3' : isCompactLayout ? 'gap-3 sm:gap-3.5' : 'gap-3 sm:gap-5'} flex-1 md:min-h-0`}>
        {displayedSchedules.map(schedule => {
          const car = cars.find(c => c.id === schedule.carId);
          if (!car) return null;
          return (
            <MonitorCard
              key={schedule.id}
              schedule={schedule}
              car={car}
              mode={mode}
              themeColor={themeColor}
              checklistPoints={checklistPoints}
              density={densityMode}
            />
          );
        })}
        {displayedSchedules.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-12 sm:py-20 h-full">
            {settings?.idlePhoto ? (
              <img src={settings.idlePhoto} alt="Standby" className="max-h-[50vh] sm:max-h-[60vh] max-w-[85%] sm:max-w-[80%] object-contain drop-shadow-2xl" />
            ) : (
              <div className="text-zinc-600 text-2xl sm:text-4xl font-black italic tracking-widest text-center px-4">
                EN ATTENTE DE SESSION...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const MonitorCard = ({ schedule, car, mode, themeColor, checklistPoints, density = 'normal' }) => {
  const cardRef = useRef(null);
  const { width: cardWidth, height: cardHeight } = useElementSize(cardRef);
  const countdown = useCountdown(schedule.preGridTime);
  const isUrgent = countdown.isUrgent;
  const hasAnomaly = (schedule.checklist || []).some((val, i) => checklistPoints[i]?.type === 'binary' && val === 'anomalie');

  const isDense = density === 'dense';
  const isCompact = density === 'compact';
  const isMobileCard = cardWidth < 420;

  const activeDrivers = [car.driverName, car.driverName2, car.driverName3].filter(Boolean);
  const driverNames = activeDrivers.join(' / ') || 'PILOTES';
  const driverCount = Math.max(1, activeDrivers.length);
  const modelCategoryLabel = [car.model, car.category].filter(Boolean).join(' - ');
  const statusLabels = { red: "STANDBY", orange: "IN PROGRESS", green: "READY" };
  const statusTextValue = statusLabels[schedule.techStatus] || "STANDBY";

  const headerInfoWidth = Math.max(110, cardWidth - Math.min(isMobileCard ? 84 : 120, cardWidth * 0.24));
  const longestDriverSegment = Math.max(
    1,
    ...activeDrivers.map(n => n.trim().length),
    Math.ceil(driverNames.length / (driverCount > 1 ? 1.5 : 1))
  );
  const driverFontSizePx = Math.round(
    Math.max(
      isMobileCard ? 12 : 10,
      Math.min(
        isMobileCard
          ? (driverCount >= 3 ? 15 : driverCount === 2 ? 17 : 20)
          : (driverCount >= 3 ? 18 : driverCount === 2 ? 22 : 28),
        (headerInfoWidth / Math.max(8, longestDriverSegment * 0.62)) * (cardHeight < 260 ? 0.85 : 1)
      )
    )
  );

  const sessionText = (schedule.sessionName || '').trim();
  const hasModelLabel = Boolean(modelCategoryLabel);
  const modelFontSizePx = hasModelLabel
    ? Math.round(
        Math.max(
          isMobileCard ? 9 : 7,
          Math.min(
            13,
            (headerInfoWidth * 0.36) / Math.max(5, modelCategoryLabel.length * 0.64)
          )
        )
      )
    : 0;
  const reservedModelWidthPx = hasModelLabel
    ? Math.min(headerInfoWidth * 0.4, Math.ceil(modelCategoryLabel.length * modelFontSizePx * 0.65) + 8)
    : 0;
  const availableSessionWidthPx = Math.max(48, headerInfoWidth - reservedModelWidthPx - 8);
  const sessionFontSizePx = Math.round(
    Math.max(
      isMobileCard ? 10 : 7,
      Math.min(
        17,
        availableSessionWidthPx / Math.max(3, sessionText.length * 0.58)
      )
    )
  );

  const countdownFontSizePx = Math.round(
    Math.max(
      isMobileCard ? 22 : 18,
      Math.min(
        isDense ? 26 : isCompact ? 34 : 48,
        cardWidth * (isMobileCard ? 0.095 : 0.088),
        cardHeight * 0.14
      )
    )
  );
  const estimatedCountdownWidthPx = Math.ceil(countdown.str.length * countdownFontSizePx * 0.62) + 12;
  const availableStatusWidthPx = Math.max(72, cardWidth - estimatedCountdownWidthPx - (isMobileCard ? 28 : 44));

  const statusFontSizePx = Math.round(
    Math.max(
      isMobileCard ? 11 : 9,
      Math.min(
        isDense ? 12 : isCompact ? 15 : 20,
        availableStatusWidthPx / Math.max(7, statusTextValue.length * 0.72),
        cardHeight * 0.06
      )
    )
  );
  const statusPadXPx = Math.max(isMobileCard ? 8 : 6, Math.min(18, Math.round(statusFontSizePx * 0.85)));
  const statusPadYPx = Math.max(isMobileCard ? 5 : 3, Math.min(10, Math.round(statusFontSizePx * 0.45)));

  const drivers = [
    { photo: car.driverPhoto, x: car.driverImgPosX, y: car.driverImgPosY, fit: car.driverImgFit },
    car.driverName2 || car.driverPhoto2 ? { photo: car.driverPhoto2, x: car.driverImgPosX2, y: car.driverImgPosY2, fit: car.driverImgFit2 } : null,
    car.driverName3 || car.driverPhoto3 ? { photo: car.driverPhoto3, x: car.driverImgPosX3, y: car.driverImgPosY3, fit: car.driverImgFit3 } : null,
  ].filter(Boolean);

  const statusStyles = {
    red: "bg-red-600 border-red-400 shadow-[0_0_20px_rgba(220,38,38,0.5)]",
    orange: "bg-orange-500 border-orange-300 shadow-[0_0_20px_rgba(249,115,22,0.5)] text-black",
    green: "bg-green-600 border-green-400 shadow-[0_0_20px_rgba(22,163,74,0.5)]"
  };

  const hasUnreadObservation = car?.managerObservation && !car?.managerObservationRead;

  const carNumberClass = isDense
    ? 'text-lg sm:text-xl'
    : isCompact
      ? 'text-xl sm:text-2xl'
      : 'text-2xl sm:text-3xl lg:text-4xl';

  const gridBoxStyle = isDense
    ? { width: '34px', height: '34px', fontSize: '15px', borderColor: themeColor, fontStyle: 'normal' }
    : isCompact
      ? { width: '40px', height: '40px', fontSize: '18px', borderColor: themeColor, fontStyle: 'normal' }
      : { width: isMobileCard ? '44px' : '62px', height: isMobileCard ? '44px' : '62px', fontSize: isMobileCard ? '19px' : '28px', borderColor: themeColor, fontStyle: 'normal' };

  const photoStageHeightClass = isMobileCard
    ? (isDense ? 'h-32' : isCompact ? 'h-36' : 'h-44')
    : 'flex-1 min-h-0';

  return (
    <div
      ref={cardRef}
      className={`relative flex flex-col md:h-full md:min-h-0 bg-zinc-950 rounded-xl overflow-hidden border-2 transition-all duration-300 ${isUrgent ? 'ring-4 animate-pulse' : ''}`}
      style={{ borderColor: themeColor, boxShadow: isUrgent ? `0 0 40px ${themeColor}` : `0 0 15px ${themeColor}80, inset 0 0 15px ${themeColor}30` }}
    >
      {mode === 'pilote' && countdown.isPassed && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-pulse backdrop-blur-sm">
          <div className={isDense || isMobileCard ? 'text-3xl mb-1' : isCompact ? 'text-4xl mb-2' : 'text-6xl mb-3'}>🏁</div>
          <div className={`${isDense || isMobileCard ? 'text-xl sm:text-2xl' : isCompact ? 'text-3xl' : 'text-5xl'} font-black italic tracking-tighter text-white uppercase text-center leading-none`} style={{ textShadow: `0 0 20px ${themeColor}, 0 0 40px ${themeColor}` }}>
            RACE<br />TIME
          </div>
        </div>
      )}

      {mode === 'meca' && hasAnomaly && (
        <div className={`absolute top-[40%] left-[-10%] w-[120%] bg-red-600/95 text-white text-center font-black italic ${isDense || isMobileCard ? 'text-xs sm:text-sm py-1 border-y-2' : isCompact ? 'text-base py-1.5 border-y-2' : 'text-2xl py-2.5 border-y-4'} transform -rotate-12 shadow-[0_0_40px_rgba(220,38,38,0.8)] border-black z-40 backdrop-blur-md pointer-events-none`}>
          ⚠️ ANOMALIE DÉTECTÉE ⚠️
        </div>
      )}

      <div className="flex bg-zinc-900 border-b border-zinc-800 flex-shrink-0">
        <div className={`${isDense ? 'px-2.5 py-1 border-r-2' : isCompact || isMobileCard ? 'px-3 py-1.5 border-r-2' : 'px-5 py-2 border-r-4'} flex items-center justify-center transform -skew-x-12 -ml-2 border-black shadow-lg z-10`} style={{ backgroundColor: themeColor }}>
          <span className={`${carNumberClass} font-black italic transform skew-x-12 text-white ml-2 leading-none`}>#{car.carNumber}</span>
        </div>
        <div className={`flex-1 ${isDense ? 'px-2 py-1' : isCompact || isMobileCard ? 'px-2.5 sm:px-3 py-1.5' : 'px-4 py-2'} flex flex-col justify-center overflow-hidden min-w-0`}>
          <span
            className="font-black uppercase tracking-wider text-white leading-tight line-clamp-2 break-words"
            style={{ fontSize: `${driverFontSizePx}px` }}
          >
            {driverNames}
          </span>
          <div className={`flex justify-between items-baseline gap-1.5 ${isDense ? 'mt-0.5' : 'mt-0.5'} min-w-0`}>
            <span
              className="font-black italic uppercase tracking-tight leading-tight whitespace-nowrap shrink-0"
              style={{ color: themeColor, fontSize: `${sessionFontSizePx}px` }}
            >
              {sessionText}
            </span>
            {hasModelLabel && (
              <span
                className="font-black italic uppercase tracking-wider text-zinc-400 truncate text-right leading-tight min-w-0"
                style={{ fontSize: `${modelFontSizePx}px` }}
              >
                {modelCategoryLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className={`flex relative bg-black border-b border-zinc-800 ${photoStageHeightClass} overflow-hidden`}>
        <div className="w-1/2 h-full border-r-2 border-zinc-900 relative overflow-hidden bg-zinc-900">
          {car.carPhoto ? (
            <img src={car.carPhoto} alt="Car" className="w-full h-full" style={{ objectPosition: car.carImgPosX !== undefined ? `${car.carImgPosX}% ${car.carImgPosY}%` : (car.carImgPos || 'center'), objectFit: car.carImgFit || 'cover' }} />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-800"><Car size={isDense || isMobileCard ? 24 : isCompact ? 32 : 48} /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
        </div>

        {schedule.gridPosition && (
          <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-zinc-950 text-white font-black flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.8)] ${isDense || isMobileCard ? 'border-2' : 'border-4'} rounded-lg`} style={gridBoxStyle}>
            {schedule.gridPosition}
          </div>
        )}

        <div className="w-1/2 h-full flex relative overflow-hidden bg-zinc-900">
          {drivers.map((d, i) => (
            <div key={i} className="flex-1 h-full relative border-l border-zinc-950">
              {d.photo ? (
                <img src={d.photo} alt={`Driver ${i + 1}`} className="w-full h-full" style={{ objectPosition: d.x !== undefined ? `${d.x}% ${d.y}%` : 'center', objectFit: d.fit || 'cover' }} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-800"><User size={isDense || isMobileCard ? 24 : isCompact ? 32 : 48} /></div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
            </div>
          ))}
        </div>
      </div>

      <div className={`${isDense ? 'p-2' : isCompact || isMobileCard ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4'} bg-gradient-to-b from-zinc-900 to-zinc-950 flex-shrink-0`}>
        <div className="flex justify-between items-center gap-2 min-w-0">
          <div className="flex flex-col min-w-0 flex-shrink-0">
            <span className={`text-zinc-500 ${isDense ? 'text-[9px] mb-0.5' : isCompact || isMobileCard ? 'text-[10px] mb-0.5' : 'text-xs mb-1'} font-bold uppercase tracking-widest truncate`}>PRE GRILLE</span>
            <div
              className={`font-black font-mono tracking-tighter leading-none whitespace-nowrap ${isUrgent ? 'text-red-500' : 'text-white'}`}
              style={{ fontSize: `${countdownFontSizePx}px` }}
            >
              {countdown.str}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 min-w-0">
            <div
              className={`rounded-lg border-2 text-white font-black italic tracking-wider uppercase transform -skew-x-6 whitespace-nowrap leading-none ${statusStyles[schedule.techStatus]}`}
              style={{
                fontSize: `${statusFontSizePx}px`,
                paddingLeft: `${statusPadXPx}px`,
                paddingRight: `${statusPadXPx}px`,
                paddingTop: `${statusPadYPx}px`,
                paddingBottom: `${statusPadYPx}px`,
              }}
            >
              {statusTextValue}
            </div>
            {mode === 'meca' && hasUnreadObservation && (
              <div className={`bg-yellow-500 text-black font-black italic ${isDense || isMobileCard ? 'px-1.5 py-0.5 text-[10px] border' : 'px-2.5 py-0.5 text-xs border-2'} rounded-md shadow-[0_0_15px_rgba(234,179,8,0.9)] animate-pulse border-black flex items-center gap-1 uppercase whitespace-nowrap`}>
                <AlertTriangle size={isDense || isMobileCard ? 11 : 12} /> INFOS TEAM
              </div>
            )}
          </div>
        </div>

        {mode === 'meca' && (
          <div className={`${isDense ? 'mt-1.5 pt-1' : isCompact || isMobileCard ? 'mt-2 pt-1.5' : 'mt-3 pt-2.5'} border-t border-zinc-800/80`}>
            <div className={`flex justify-between items-center gap-2 ${isDense ? 'mb-0.5' : 'mb-1'}`}>
              <span className={`${isDense || isMobileCard ? 'text-[10px] sm:text-xs' : 'text-xs'} font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1 truncate`}>
                <Wrench size={isDense || isMobileCard ? 11 : 12} className="flex-shrink-0" />
                {schedule.currentMechanic ? <span className="text-orange-400 truncate">EN COURS : {schedule.currentMechanic}</span> : <span className="truncate">AVANCEMENT TECHNIQUE</span>}
              </span>
              <span className={`${isDense || isMobileCard ? 'text-[10px] sm:text-xs px-1.5 py-0.5' : 'text-xs px-2 py-0.5'} font-black text-white bg-zinc-800 rounded flex-shrink-0`}>
                {(schedule.checklist || []).filter((c, i) => {
                  const type = checklistPoints[i]?.type || 'binary';
                  if (type === 'binary') return c === 'conforme' || c === 'anomalie';
                  return c && c !== 'pending' && c.trim() !== '';
                }).length || 0} / {checklistPoints.length}
              </span>
            </div>
            <div className={`flex gap-1 ${isDense || isMobileCard ? 'h-2 p-0.5' : 'h-2 p-0.5'} bg-zinc-950 rounded-sm border border-zinc-800`}>
              {(schedule.checklist || []).slice(0, checklistPoints.length).map((status, i) => {
                const type = checklistPoints[i]?.type || 'binary';
                let bgClass = 'bg-zinc-800';
                if (type === 'binary') {
                  if (status === 'conforme') bgClass = 'bg-green-500 shadow-[0_0_8px_rgba(22,163,74,0.8)]';
                  else if (status === 'anomalie') bgClass = 'bg-red-500 shadow-[0_0_8px_rgba(220,38,38,0.8)]';
                } else {
                  if (status && status !== 'pending' && status.trim() !== '') bgClass = 'bg-green-500 shadow-[0_0_8px_rgba(22,163,74,0.8)]';
                }
                return <div key={i} className={`flex-1 rounded-sm transition-all ${bgClass}`} />;
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const handleChecklistUpdate = async (schedule, index, status, updateFn, checklistLength) => {
  const newChecklist = [...(schedule.checklist || Array(checklistLength).fill('pending'))];
  newChecklist[index] = status;

  await updateFn(schedule.id, {
    checklist: newChecklist,
    techStatus: 'orange'
  });
};

const MechanicView = ({ schedules, cars, updateSchedule, addSchedule, updateCar, mechanics, checklistPoints, customSetupFields, authMechanic, setAuthMechanic, settings }) => {
  const [pin, setPin] = useState('');
  const [selectedScheduleId, setSelectedScheduleId] = useState(null);
  const [activeTab, setActiveTab] = useState('checklist');
  const [loginError, setLoginError] = useState('');

  const urlParams = new URLSearchParams(window.location.search);
  const nfcCarId = urlParams.get('nfc_car_id');

  useEffect(() => {
    if (authMechanic && nfcCarId && !selectedScheduleId) {
      const car = cars.find(c => c.id === nfcCarId);
      if (car) {
        const carSchedules = schedules.filter(s => s.carId === nfcCarId);
        if (carSchedules.length > 0) {
          handleSelectSchedule(carSchedules[0]);
        }
      }
    }
  }, [authMechanic, nfcCarId, cars, schedules]);

  const currentSchedule = selectedScheduleId ? schedules.find(s => s.id === selectedScheduleId) : null;
  const currentChecklist = currentSchedule?.checklist || [];
  const allConforme = checklistPoints.length > 0 && checklistPoints.every((pt, idx) => {
    const val = currentChecklist[idx];
    if (pt.type === 'binary') return val === 'conforme';
    return val && val !== 'pending' && val.trim() !== '';
  });

  const car = currentSchedule ? cars.find(c => c.id === currentSchedule.carId) : null;
  const hasUnreadObservation = car?.managerObservation && !car?.managerObservationRead;
  const canValidate = allConforme && !hasUnreadObservation;

  const handleAcknowledge = () => {
    if (car) {
      updateCar(car.id, { managerObservationRead: true });
    }
  };

  const handleSetupUpdate = (field, value) => {
    const currentSetup = currentSchedule.setup || {};
    const newSetup = { ...currentSetup, [field]: value };
    updateSchedule(currentSchedule.id, { setup: newSetup });
  };

  const handleSelectSchedule = (schedule) => {
    setSelectedScheduleId(schedule.id);
    const involved = schedule.involvedMechanics || [];
    if (!involved.includes(authMechanic.name)) {
      involved.push(authMechanic.name);
    }
    if (schedule.techStatus === 'red') {
      updateSchedule(schedule.id, {
        currentMechanic: authMechanic.name,
        involvedMechanics: involved,
        techStatus: 'orange'
      });
    } else {
      updateSchedule(schedule.id, {
        currentMechanic: authMechanic.name,
        involvedMechanics: involved
      });
    }
  };

  const handleSelectNoSession = async (car) => {
    const newId = await addSchedule({
      carId: car.id,
      sessionName: 'MAINTENANCE',
      preGridTime: '',
      trackTime: '',
      setup: {},
      displayOnTV: true,
      gridPosition: '',
      involvedMechanics: [authMechanic.name]
    });
    if (newId) {
      setSelectedScheduleId(newId);
      updateSchedule(newId, {
        currentMechanic: authMechanic.name,
        techStatus: 'orange'
      });
    }
  };

  const handleValidateCar = () => {
    if (!canValidate) return;
    updateSchedule(currentSchedule.id, {
      techStatus: 'green',
      currentMechanic: null
    });
    setSelectedScheduleId(null);
  };

  const handleQuitCar = () => {
    updateSchedule(currentSchedule.id, { currentMechanic: null });
    setSelectedScheduleId(null);
  };

  const handleLogin = () => {
    const mechanic = mechanics.find(m => m.pin === pin);
    if (mechanic) {
      setAuthMechanic(mechanic);
      setPin('');
      setLoginError('');
      if (Notification.permission !== "granted") {
        Notification.requestPermission();
      }
    } else {
      setLoginError('Code PIN invalide');
    }
  };

  const scanNFC = async () => {
    if ('NDEFReader' in window) {
      try {
        const ndef = new window.NDEFReader();
        await ndef.scan();
        setLoginError("NFC Prêt: Approchez le téléphone de l'étiquette...");
        ndef.addEventListener("reading", ({ message, serialNumber }) => {
          setLoginError(`Voiture détectée (S/N: ${serialNumber}). Sélectionnez-la dans la liste.`);
        });
      } catch (error) {
        setLoginError("Erreur d'accès NFC. Utilisez la sélection manuelle.");
      }
    } else {
      setLoginError("Le scan NFC n'est pas supporté sur cet appareil. Utilisez la liste.");
    }
  };

  if (!authMechanic) {
    return (
      <div className="min-h-screen bg-black/75 backdrop-blur-[2px] text-white p-4 sm:p-6 flex flex-col items-center justify-center relative z-10 pb-24">
        <div className="bg-zinc-900 p-6 sm:p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-sm text-center">
          <Wrench className="w-14 h-14 sm:w-16 sm:h-16 text-red-600 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl font-black italic tracking-wider mb-2">IDENTIFICATION</h2>
          <p className="text-zinc-400 mb-6 sm:mb-8 font-bold text-sm sm:text-base">ESPACE MÉCANICIEN</p>

          {loginError && <div className="mb-4 text-red-500 font-bold bg-red-900/30 p-2 rounded text-sm">{loginError}</div>}

          <input
            type="tel"
            placeholder="CODE PIN"
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3.5 sm:p-4 text-center text-xl sm:text-2xl tracking-[0.5em] text-white mb-6 focus:border-red-500 focus:outline-none"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            maxLength={4}
          />
          <Button className="w-full py-3.5 sm:py-4 text-lg sm:text-xl" onClick={handleLogin}>
            CONNEXION
          </Button>
        </div>
      </div>
    );
  }

  if (currentSchedule) {
    return (
      <div className="min-h-screen bg-black/75 backdrop-blur-[2px] text-white pb-24">
        <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-3 sm:p-4 flex justify-between items-center gap-2 z-40 shadow-xl">
          <button onClick={handleQuitCar} className="px-3 sm:px-4 py-2 bg-zinc-800 text-white rounded font-bold active:bg-zinc-700 text-sm flex-shrink-0">Retour</button>
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="font-bold text-right leading-tight max-w-[140px] sm:max-w-xs line-clamp-2 min-w-0">
              <div className="text-xs sm:text-sm truncate">{[car?.driverName, car?.driverName2, car?.driverName3].filter(Boolean).join(' / ')}</div>
              <div className="text-[11px] sm:text-xs text-zinc-400 truncate">{currentSchedule.sessionName}</div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-white bg-red-600 px-2.5 sm:px-3 py-1 rounded transform -skew-x-12 flex-shrink-0">#{car?.carNumber}</div>
          </div>
        </div>

        <div className="flex bg-zinc-950 p-2 gap-2 border-b border-zinc-900 sticky top-[65px] sm:top-[73px] z-30">
          <button onClick={() => setActiveTab('checklist')} className={`flex-1 py-3 rounded-lg font-bold text-xs sm:text-sm transition-colors ${activeTab === 'checklist' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-900 text-zinc-500 border border-zinc-800'}`}>CHECKLIST</button>
          <button onClick={() => setActiveTab('setup')} className={`flex-1 py-3 rounded-lg font-bold text-xs sm:text-sm transition-colors ${activeTab === 'setup' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-900 text-zinc-500 border border-zinc-800'}`}>SETUP CHÂSSIS</button>
        </div>

        <div className="p-3 sm:p-4 relative z-10">
          {hasUnreadObservation && (
            <div className="mb-6 bg-yellow-500 text-black p-4 sm:p-5 rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.5)] border-4 border-yellow-300">
              <h3 className="font-black text-lg sm:text-2xl italic mb-3 uppercase flex items-center gap-2">
                <AlertTriangle size={24} className="flex-shrink-0" /> CONSIGNES TEAM MANAGER
              </h3>
              <p className="font-bold text-sm sm:text-lg mb-4 bg-yellow-600/20 p-3 rounded whitespace-pre-wrap">{car.managerObservation}</p>
              <button onClick={handleAcknowledge} className="w-full bg-black text-yellow-500 hover:bg-zinc-900 py-3.5 sm:py-4 rounded-lg font-black tracking-widest uppercase transition-colors text-sm sm:text-lg border-2 border-black">
                J'AI PRIS CONNAISSANCE DES CONSIGNES
              </button>
            </div>
          )}

          <div className={`mb-6 p-3.5 sm:p-4 rounded-xl flex items-center justify-center font-black uppercase tracking-wider text-white border-2 text-sm sm:text-base ${currentSchedule.techStatus === 'green' ? 'bg-green-900/50 border-green-500' : currentSchedule.techStatus === 'orange' ? 'bg-orange-900/50 border-orange-500' : 'bg-red-900/50 border-red-500'}`}>
            Statut : {currentSchedule.techStatus === 'green' ? 'PRÊTE' : currentSchedule.techStatus === 'orange' ? 'EN COURS' : 'NON TERMINÉ'}
          </div>

          {activeTab === 'checklist' && (
            <div className="space-y-3">
              {checklistPoints.map((point, idx) => {
                const currentStatus = currentChecklist[idx] || 'pending';
                const isRefuel = point.label.toLowerCase().includes('refuel') || point.label.toLowerCase().includes('litrage');

                let statusColor = 'bg-zinc-900 border-zinc-800';
                if (point.type === 'binary') {
                  if (currentStatus === 'conforme') statusColor = 'bg-green-900/20 border-green-900';
                  else if (currentStatus === 'anomalie') statusColor = 'bg-red-900/20 border-red-900';
                } else {
                  if (currentStatus && currentStatus !== 'pending' && currentStatus.trim() !== '') statusColor = 'bg-green-900/20 border-green-900';
                }

                return (
                  <div key={idx} className={`p-3.5 sm:p-4 rounded-xl border shadow-sm transition-colors ${statusColor}`}>
                    <div className="font-semibold mb-3 text-sm sm:text-base">{idx + 1}. {point.label}</div>

                    {isRefuel && (
                      <div className="mb-4">
                        <input
                          type="text"
                          placeholder="Indiquer le litrage (ex: 20L)"
                          className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none"
                          value={currentSchedule.refuelAmount || ''}
                          onChange={e => updateSchedule(currentSchedule.id, { refuelAmount: e.target.value })}
                        />
                      </div>
                    )}

                    {point.type === 'binary' ? (
                      <div className="flex gap-2">
                        <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'conforme', updateSchedule, checklistPoints.length)} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-xs sm:text-sm transition-all border ${currentStatus === 'conforme' ? 'bg-green-600 border-green-500 text-white shadow-[0_0_15px_rgba(22,163,74,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>CONFORME</button>
                        <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'anomalie', updateSchedule, checklistPoints.length)} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-xs sm:text-sm transition-all border ${currentStatus === 'anomalie' ? 'bg-red-600 border-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>ANOMALIE</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input type="text" placeholder="Saisir l'information..." defaultValue={currentStatus !== 'pending' ? currentStatus : ''} onBlur={e => handleChecklistUpdate(currentSchedule, idx, e.target.value || 'pending', updateSchedule, checklistPoints.length)} className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" />
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="mt-8 pt-4 border-t border-zinc-800">
                <button onClick={handleValidateCar} disabled={!canValidate} className={`w-full font-black italic text-base sm:text-xl py-4 rounded-xl transition-all ${canValidate ? 'bg-green-600 hover:bg-green-500 text-white shadow-[0_0_20px_rgba(22,163,74,0.4)]' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed border border-zinc-700'}`}>
                  {canValidate ? 'VALIDER ET QUITTER LA VOITURE' : 'EN ATTENTE DE VALIDATION'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'setup' && (
            <div className="space-y-6">
              <Card className="p-4 bg-zinc-900">
                <h3 className="font-bold text-red-500 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Infos Règlement Technique {car?.model ? `(${car.model})` : ''}</h3>
                <textarea
                  className="w-full bg-black border border-zinc-700 rounded p-3 text-zinc-400 focus:outline-none min-h-[100px] cursor-not-allowed opacity-80"
                  placeholder="Aucune information renseignée par l'administrateur."
                  value={typeof settings?.techRegs === 'string' ? settings.techRegs : (settings?.techRegs?.[car?.model] || settings?.techRegs?.default || '')}
                  readOnly
                />
              </Card>

              <Card className="p-4 bg-zinc-900 border-l-4 border-blue-500">
                <h3 className="font-bold text-blue-400 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Pressions Pneus FROID (Bar)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Avant Gauche {car?.targetPressures?.coldFL && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldFL})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressFL || ''} onChange={e => handleSetupUpdate('coldPressFL', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Avant Droit {car?.targetPressures?.coldFR && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldFR})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressFR || ''} onChange={e => handleSetupUpdate('coldPressFR', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Arrière Gauche {car?.targetPressures?.coldRL && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldRL})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressRL || ''} onChange={e => handleSetupUpdate('coldPressRL', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Arrière Droit {car?.targetPressures?.coldRR && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldRR})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressRR || ''} onChange={e => handleSetupUpdate('coldPressRR', e.target.value)} />
                  </div>
                </div>
              </Card>

              <Card className="p-4 bg-zinc-900 border-l-4 border-orange-500">
                <h3 className="font-bold text-orange-500 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Pressions Pneus CHAUD (Bar)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Avant Gauche {car?.targetPressures?.hotFL && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotFL})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressFL || ''} onChange={e => handleSetupUpdate('hotPressFL', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Avant Droit {car?.targetPressures?.hotFR && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotFR})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressFR || ''} onChange={e => handleSetupUpdate('hotPressFR', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Arrière Gauche {car?.targetPressures?.hotRL && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotRL})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressRL || ''} onChange={e => handleSetupUpdate('hotPressRL', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Arrière Droit {car?.targetPressures?.hotRR && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotRR})</span>}</label>
                    <input type="number" step="0.01" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressRR || ''} onChange={e => handleSetupUpdate('hotPressRR', e.target.value)} />
                  </div>
                </div>
              </Card>

              <Card className="p-4 bg-zinc-900">
                <h3 className="font-bold text-red-500 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Géométrie & Aéro</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Carrossage AV</label>
                    <input type="text" placeholder="-3.5°" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.camberF || ''} onChange={e => handleSetupUpdate('camberF', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Carrossage AR</label>
                    <input type="text" placeholder="-2.0°" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.camberR || ''} onChange={e => handleSetupUpdate('camberR', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Parallélisme AV (Toe)</label>
                    <input type="text" placeholder="-1.5mm / Ouv." className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.toeF || ''} onChange={e => handleSetupUpdate('toeF', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Parallélisme AR (Toe)</label>
                    <input type="text" placeholder="+1.0mm / Pince" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.toeR || ''} onChange={e => handleSetupUpdate('toeR', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Chasse AV (Caster)</label>
                    <input type="text" placeholder="8.5°" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.casterF || ''} onChange={e => handleSetupUpdate('casterF', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Chasse AR (Caster)</label>
                    <input type="text" placeholder="8.0°" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.casterR || ''} onChange={e => handleSetupUpdate('casterR', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Barre Stab AV</label>
                    <select className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.arbF || ''} onChange={e => handleSetupUpdate('arbF', e.target.value)}>
                      <option value="">Sélectionner</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Barre Stab AR</label>
                    <select className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.arbR || ''} onChange={e => handleSetupUpdate('arbR', e.target.value)}>
                      <option value="">Sélectionner</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-zinc-400 mb-1">Hauteur de Caisse (mm)</label>
                    <input type="text" placeholder="AV: 60mm / AR: 75mm" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.rideHeight || ''} onChange={e => handleSetupUpdate('rideHeight', e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-zinc-400 mb-1">Aileron / Aéro</label>
                    <select className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.aero || ''} onChange={e => handleSetupUpdate('aero', e.target.value)}>
                      <option value="">Sélectionner</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                    </select>
                  </div>

                  <div className="sm:col-span-2 border-t border-zinc-800 pt-4 mt-2">
                    <label className="block text-sm font-bold text-red-500 mb-3 uppercase tracking-wider">Réglages Amortisseurs (Clics)</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                      <div className="bg-black p-3 rounded border border-zinc-800">
                        <label className="block text-[11px] text-zinc-400 font-bold mb-2">Avant Gauche (FL)</label>
                        <div className="flex gap-2">
                          <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compFL || ''} onChange={e => handleSetupUpdate('compFL', e.target.value)} />
                          <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebFL || ''} onChange={e => handleSetupUpdate('rebFL', e.target.value)} />
                        </div>
                      </div>
                      <div className="bg-black p-3 rounded border border-zinc-800">
                        <label className="block text-[11px] text-zinc-400 font-bold mb-2">Avant Droit (FR)</label>
                        <div className="flex gap-2">
                          <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compFR || ''} onChange={e => handleSetupUpdate('compFR', e.target.value)} />
                          <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebFR || ''} onChange={e => handleSetupUpdate('rebFR', e.target.value)} />
                        </div>
                      </div>
                      <div className="bg-black p-3 rounded border border-zinc-800">
                        <label className="block text-[11px] text-zinc-400 font-bold mb-2">Arrière Gauche (RL)</label>
                        <div className="flex gap-2">
                          <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compRL || ''} onChange={e => handleSetupUpdate('compRL', e.target.value)} />
                          <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebRL || ''} onChange={e => handleSetupUpdate('rebRL', e.target.value)} />
                        </div>
                      </div>
                      <div className="bg-black p-3 rounded border border-zinc-800">
                        <label className="block text-[11px] text-zinc-400 font-bold mb-2">Arrière Droit (RR)</label>
                        <div className="flex gap-2">
                          <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compRR || ''} onChange={e => handleSetupUpdate('compRR', e.target.value)} />
                          <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebRR || ''} onChange={e => handleSetupUpdate('rebRR', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="p-4 bg-zinc-900">
                <h3 className="font-bold text-blue-400 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Poids (Voiture & Pilotes)</h3>

                <div className="mb-4">
                  <label className="block text-xs text-zinc-400 mb-1">Poids de la Voiture (kg)</label>
                  <input type="number" step="0.5" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.carWeight || ''} onChange={e => handleSetupUpdate('carWeight', e.target.value)} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Pilote 1 (kg)</label>
                    <input type="number" step="0.5" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight1 || ''} onChange={e => handleSetupUpdate('driverWeight1', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Pilote 2 (kg)</label>
                    <input type="number" step="0.5" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight2 || ''} onChange={e => handleSetupUpdate('driverWeight2', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Pilote 3 (kg)</label>
                    <input type="number" step="0.5" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight3 || ''} onChange={e => handleSetupUpdate('driverWeight3', e.target.value)} />
                  </div>
                </div>

                {(() => {
                  const d1 = parseFloat(currentSchedule.setup?.driverWeight1) || 0;
                  const d2 = parseFloat(currentSchedule.setup?.driverWeight2) || 0;
                  const d3 = parseFloat(currentSchedule.setup?.driverWeight3) || 0;
                  const cw = parseFloat(currentSchedule.setup?.carWeight) || 0;
                  const count = (d1 > 0 ? 1 : 0) + (d2 > 0 ? 1 : 0) + (d3 > 0 ? 1 : 0);

                  if (count > 0 || cw > 0) {
                    const avg = count > 0 ? (d1 + d2 + d3) / count : 0;
                    const totalEstim = cw + avg;

                    return (
                      <div className="mt-3 flex flex-col gap-2">
                        {count > 0 && (
                          <div className="p-2 bg-blue-900/30 border border-blue-800 rounded flex justify-between items-center text-sm font-bold">
                            <span className="text-blue-400">Moyenne Pilotes :</span>
                            <span className="text-white">{avg.toFixed(1)} kg</span>
                          </div>
                        )}
                        <div className="p-2 bg-blue-700/40 border border-blue-500 rounded flex justify-between items-center text-sm font-black shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                          <span className="text-blue-200 uppercase tracking-wide">Poids Estimé (Auto + Moy. Pilotes) :</span>
                          <span className="text-white text-base">{totalEstim.toFixed(1)} kg</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
              </Card>

              <Card className="p-4 bg-zinc-900">
                <h3 className="font-bold text-blue-400 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Poids par Roue & Coupelles</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="bg-black p-3 rounded-lg border border-zinc-800">
                    <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Avant Gauche (FL)</label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightFL || ''} onChange={e => handleSetupUpdate('weightFL', e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchFL || ''} onChange={e => handleSetupUpdate('springPerchFL', e.target.value)} />
                      </div>
                    </div>
                  </div>

                  <div className="bg-black p-3 rounded-lg border border-zinc-800">
                    <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Avant Droit (FR)</label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightFR || ''} onChange={e => handleSetupUpdate('weightFR', e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchFR || ''} onChange={e => handleSetupUpdate('springPerchFR', e.target.value)} />
                      </div>
                    </div>
                  </div>

                  <div className="bg-black p-3 rounded-lg border border-zinc-800">
                    <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Arrière Gauche (RL)</label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightRL || ''} onChange={e => handleSetupUpdate('weightRL', e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchRL || ''} onChange={e => handleSetupUpdate('springPerchRL', e.target.value)} />
                      </div>
                    </div>
                  </div>

                  <div className="bg-black p-3 rounded-lg border border-zinc-800">
                    <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Arrière Droit (RR)</label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightRR || ''} onChange={e => handleSetupUpdate('weightRR', e.target.value)} />
                      </div>
                      <div className="flex-1">
                        <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                        <input type="number" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2.5 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchRR || ''} onChange={e => handleSetupUpdate('springPerchRR', e.target.value)} />
                      </div>
                    </div>
                  </div>
                </div>

                {(() => {
                  const fl = parseFloat(currentSchedule.setup?.weightFL) || 0;
                  const fr = parseFloat(currentSchedule.setup?.weightFR) || 0;
                  const rl = parseFloat(currentSchedule.setup?.weightRL) || 0;
                  const rr = parseFloat(currentSchedule.setup?.weightRR) || 0;
                  const total = fl + fr + rl + rr;
                  if (total > 0) {
                    const crossKg = fr + rl;
                    const targetCrossKg = total / 2;
                    const crossPct = (crossKg / total) * 100;
                    const frontPct = ((fl + fr) / total) * 100;

                    const deltaKg = targetCrossKg - crossKg;
                    const adjMm = (Math.abs(deltaKg) / 2).toFixed(1);

                    let suggestion = "✅ Parfaitement équilibré (Cross ~50%)";
                    let actionClass = "text-green-400";

                    if (deltaKg > 2) {
                      suggestion = `🎯 Pour viser 50% (+${deltaKg.toFixed(0)}kg Diag) : Monter AVD/ARG de ~${adjMm}mm, Baisser AVG/ARD de ~${adjMm}mm`;
                      actionClass = "text-orange-400";
                    } else if (deltaKg < -2) {
                      suggestion = `🎯 Pour viser 50% (${deltaKg.toFixed(0)}kg Diag) : Baisser AVD/ARG de ~${adjMm}mm, Monter AVG/ARD de ~${adjMm}mm`;
                      actionClass = "text-orange-400";
                    }

                    return (
                      <div className="mt-4 p-3 bg-black border border-zinc-700 rounded-lg flex flex-col gap-2 text-sm font-bold shadow-lg">
                        <div className="flex justify-between">
                          <span className="text-zinc-400">Poids Total (Balance):</span>
                          <span className="text-white">{total.toFixed(1)} kg</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-400">Diagonale (Cross Weight FR+RL):</span>
                          <span className={Math.abs(crossPct - 50) < 0.5 ? "text-green-400" : "text-white"}>{crossPct.toFixed(1)} %</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-400">Répartition Avant:</span>
                          <span className="text-white">{frontPct.toFixed(1)} %</span>
                        </div>
                        <div className={`mt-3 pt-3 border-t border-zinc-800 ${actionClass} text-xs`}>
                          💡 SUGGESTION : {suggestion}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
              </Card>

              {customSetupFields.length > 0 && (
                <Card className="p-4 bg-zinc-900">
                  <h3 className="font-bold text-red-500 mb-4 uppercase tracking-wider text-sm border-b border-zinc-800 pb-2">Contrôles Setup Personnalisés</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {customSetupFields.map((field, idx) => (
                      <div key={idx}>
                        <label className="block text-xs text-zinc-400 mb-1">{field}</label>
                        <input type="text" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.[`custom_${idx}`] || ''} onChange={e => handleSetupUpdate(`custom_${idx}`, e.target.value)} />
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const allowedCars = cars.filter(car => {
    if (!authMechanic.assignedCars || authMechanic.assignedCars.length === 0) return true;
    return authMechanic.assignedCars.includes(car.id);
  });

  return (
    <div className="min-h-screen bg-black/75 backdrop-blur-[2px] text-white p-3 sm:p-4 relative z-10 pb-24">

      {cars.some(car => car.managerObservation && !car.managerObservationRead && allowedCars.some(ac => ac.id === car.id)) && (
        <div className="fixed top-16 sm:top-20 left-3 sm:left-4 right-3 sm:right-4 z-50 pointer-events-none">
          <div className="bg-yellow-500 text-black p-3 sm:p-4 rounded-xl shadow-[0_0_40px_rgba(234,179,8,0.8)] border-4 border-yellow-300 animate-bounce text-center font-black italic tracking-wider sm:tracking-widest text-sm sm:text-xl flex items-center justify-center gap-2 sm:gap-3 uppercase">
            <AlertTriangle size={24} className="flex-shrink-0" />
            <span>ALERTE MANAGER : UNE VOITURE REQUIERT VOTRE ATTENTION !</span>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center gap-2 mb-6 bg-zinc-900 p-3.5 sm:p-4 rounded-xl border border-zinc-800 shadow-lg mt-2 sm:mt-4">
        <div className="flex items-center gap-3 min-w-0">
          <Wrench className="text-red-500 w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0" />
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black italic tracking-tight">BONJOUR,</h2>
            <div className="text-red-500 font-bold uppercase text-sm sm:text-base truncate">{authMechanic.name}</div>
          </div>
        </div>
        <button onClick={() => setAuthMechanic(null)} className="px-3 sm:px-4 py-2 bg-zinc-800 text-white rounded font-bold text-xs sm:text-sm active:bg-zinc-700 flex-shrink-0">Quitter</button>
      </div>

      {loginError && <div className="mb-4 p-3 bg-zinc-900 text-red-400 text-sm font-bold border border-zinc-800 rounded">{loginError}</div>}

      <div className="flex gap-2 mb-6">
        <button onClick={scanNFC} className="flex-1 bg-zinc-800 border border-zinc-700 text-white py-3.5 px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 active:bg-zinc-700">
          SCANNER NFC (SÉLECTION AUTO)
        </button>
      </div>

      <h3 className="text-zinc-500 font-black italic mb-3 text-xs sm:text-sm">OU SÉLECTION MANUELLE :</h3>
      <div className="grid grid-cols-1 gap-3 sm:gap-4">
        {allowedCars.length === 0 && (
          <div className="text-center p-6 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-500 font-bold italic">
            AUCUNE VOITURE NE VOUS EST ATTRIBUÉE.
          </div>
        )}
        {allowedCars.map(car => {
          const carSchedules = schedules.filter(s => s.carId === car.id);

          const visibleSchedules = carSchedules.filter(s => {
            const isMaintenance = !s.trackTime && !s.preGridTime;
            return !isMaintenance || s.techStatus !== 'green';
          });

          return (
            <React.Fragment key={car.id}>
              {visibleSchedules.map(schedule => (
                <div key={schedule.id} onClick={() => handleSelectSchedule(schedule)} className="bg-zinc-900 p-3.5 sm:p-4 rounded-xl border border-zinc-800 flex items-center justify-between gap-2 active:bg-zinc-800 transition-colors shadow-lg cursor-pointer">
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className="text-xl sm:text-2xl font-black text-white bg-red-600 px-2.5 sm:px-3 py-1 rounded transform -skew-x-12 flex-shrink-0">#{car.carNumber}</div>
                    <div className="min-w-0">
                      <div className="font-bold text-white leading-tight line-clamp-1 text-sm sm:text-base">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                      <div className="text-xs sm:text-sm font-black italic text-zinc-400 truncate">{schedule.sessionName}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                    {car.managerObservation && !car.managerObservationRead && (
                      <div className="bg-yellow-500 text-black px-2 py-1 rounded font-black italic text-[11px] sm:text-xs animate-pulse flex items-center gap-1 whitespace-nowrap"><AlertTriangle size={13} /> INFOS</div>
                    )}
                    <div className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 ${schedule.techStatus === 'green' ? 'bg-green-500 border-green-300' : schedule.techStatus === 'orange' ? 'bg-orange-500 border-orange-300' : 'bg-red-500 border-red-300'}`} />
                  </div>
                </div>
              ))}

              <div onClick={() => handleSelectNoSession(car)} className="bg-zinc-900/40 p-3.5 sm:p-4 rounded-xl border border-zinc-800 border-dashed flex items-center justify-between gap-2 shadow-lg cursor-pointer hover:border-zinc-500 active:bg-zinc-800 transition-colors">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div className="text-lg sm:text-xl font-black text-zinc-600 bg-zinc-900 px-2.5 sm:px-3 py-1 rounded transform -skew-x-12 flex-shrink-0">#{car.carNumber}</div>
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-500 leading-tight line-clamp-1 text-sm sm:text-base">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                    <div className="text-xs sm:text-sm font-black italic text-zinc-400 truncate">+ NOUVEAU CONTRÔLE (MAINTENANCE)</div>
                  </div>
                </div>
                <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-2 bg-transparent border-zinc-600 flex-shrink-0" />
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

const AdminView = ({ cars, schedules, mechanics, settings, addCar, deleteCar, updateCar, addSchedule, updateSchedule, deleteSchedule, addMechanic, updateMechanic, deleteMechanic, updateSettings, checklistPoints, customSetupFields, sessionNames }) => {
  const [activeTab, setActiveTab] = useState('cars');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedMechanicLink, setCopiedMechanicLink] = useState(false);

  const [newCar, setNewCar] = useState(defaultCarState);
  const [editingCarId, setEditingCarId] = useState(null);
  const [newSchedule, setNewSchedule] = useState({ carId: '', sessionName: '', preGridTime: '', trackTime: '', setup: {}, displayOnTV: true, gridPosition: '' });
  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [newMechanic, setNewMechanic] = useState({ name: '', pin: '', assignedCars: [] });
  const [editingMechanicId, setEditingMechanicId] = useState(null);
  const [cropRequest, setCropRequest] = useState(null);

  const [adminAuth, setAdminAuth] = useState(false);
  const [adminPin, setAdminPin] = useState('');

  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deletePin, setDeletePin] = useState('');

  const adminsExist = settings?.admins && settings.admins.length > 0;
  const uniqueModels = [...new Set(cars.map(c => c.model).filter(Boolean))];

  if (adminsExist && !adminAuth) {
    return (
      <div className="min-h-screen bg-black/75 backdrop-blur-[2px] text-white p-4 sm:p-6 flex flex-col items-center justify-center relative z-10 pb-24">
        <div className="bg-zinc-900 p-6 sm:p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-sm text-center">
          <Lock className="w-14 h-14 sm:w-16 sm:h-16 text-red-600 mx-auto mb-4" />
          <h2 className="text-2xl sm:text-3xl font-black italic tracking-wider mb-2">VERROUILLÉ</h2>
          <p className="text-zinc-400 mb-6 sm:mb-8 font-bold text-sm sm:text-base">ACCÈS ADMINISTRATEUR REQUIS</p>

          {errorMsg && <div className="mb-4 text-red-500 font-bold bg-red-900/30 p-2 rounded text-sm">{errorMsg}</div>}

          <input
            type="password"
            placeholder="CODE PIN"
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3.5 sm:p-4 text-center text-xl sm:text-2xl tracking-[0.5em] text-white mb-6 focus:border-red-500 focus:outline-none"
            value={adminPin}
            onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, ''))}
          />
          <Button className="w-full py-3.5 sm:py-4 text-lg sm:text-xl" onClick={() => {
            if (settings.admins.includes(adminPin)) {
              setAdminAuth(true);
              setAdminPin('');
              setErrorMsg('');
            } else {
              setErrorMsg('Code PIN Administrateur invalide');
            }
          }}>
            DÉVERROUILLER
          </Button>
        </div>
      </div>
    );
  }

  const handleExportCSV = () => {
    const headers = [
      "Voiture", "Modèle", "Catégorie", "Pilote", "Session", "Position Grille", "Statut Technique", "Mécanicien(s)", "Heure Pré-grille", "Heure Piste",
      "Consignes Team Manager", "Litrage Carburant",
      "Règlement Tech",
      "Press Cible Froid AVG", "Press Cible Froid AVD", "Press Cible Froid ARG", "Press Cible Froid ARD",
      "Press Cible Chaud AVG", "Press Cible Chaud AVD", "Press Cible Chaud ARG", "Press Cible Chaud ARD",
      "Press Froid AVG", "Press Froid AVD", "Press Froid ARG", "Press Froid ARD",
      "Press Chaud AVG", "Press Chaud AVD", "Press Chaud ARG", "Press Chaud ARD",
      "Carrossage AV", "Carrossage AR", "Parallélisme AV", "Parallélisme AR", "Chasse AV", "Chasse AR", "Barre Stab AV", "Barre Stab AR", "Hauteur Caisse", "Aéro",
      "Comp AVG", "Dét AVG", "Comp AVD", "Dét AVD", "Comp ARG", "Dét ARG", "Comp ARD", "Dét ARD",
      "Poids Voiture", "Poids Pilote 1", "Poids Pilote 2", "Poids Pilote 3", "Moyenne Pilotes",
      "Poids AVG", "Poids AVD", "Poids ARG", "Poids ARD", "Poids Total", "Croisé (%)", "Avant (%)",
      "Coupelle AVG", "Coupelle AVD", "Coupelle ARG", "Coupelle ARD",
      ...checklistPoints.map(p => `Checklist: ${p.label.replace(/,/g, '')}`),
      ...customSetupFields.map(f => `Setup Custom: ${f.replace(/,/g, '')}`)
    ];

    const sortedSchedules = [...schedules].sort((a, b) => {
      const carA = cars.find(c => c.id === a.carId)?.carNumber || "";
      const carB = cars.find(c => c.id === b.carId)?.carNumber || "";
      if (carA !== carB) return String(carA).localeCompare(String(carB));
      return new Date(a.preGridTime) - new Date(b.preGridTime);
    });

    const csvRows = sortedSchedules.map(s => {
      const car = cars.find(c => c.id === s.carId) || {};
      const fl = parseFloat(s.setup?.weightFL) || 0;
      const fr = parseFloat(s.setup?.weightFR) || 0;
      const rl = parseFloat(s.setup?.weightRL) || 0;
      const rr = parseFloat(s.setup?.weightRR) || 0;
      const total = fl + fr + rl + rr;
      const cross = total > 0 ? (((fr + rl) / total) * 100).toFixed(1) : "";
      const front = total > 0 ? (((fl + fr) / total) * 100).toFixed(1) : "";

      const d1 = parseFloat(s.setup?.driverWeight1) || 0;
      const d2 = parseFloat(s.setup?.driverWeight2) || 0;
      const d3 = parseFloat(s.setup?.driverWeight3) || 0;
      const dCount = (d1 > 0 ? 1 : 0) + (d2 > 0 ? 1 : 0) + (d3 > 0 ? 1 : 0);
      const dAvg = dCount > 0 ? ((d1 + d2 + d3) / dCount).toFixed(1) : "";

      const row = [
        car.carNumber || "N/A",
        car.model || "",
        car.category || "",
        [car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ') || "N/A",
        s.sessionName || "N/A",
        s.gridPosition || "N/A",
        s.techStatus === 'green' ? 'PRÊTE' : s.techStatus === 'orange' ? 'EN COURS' : 'NON TERMINÉ',
        (s.involvedMechanics && s.involvedMechanics.length > 0) ? s.involvedMechanics.join(' / ') : (s.currentMechanic || "Aucun"),
        s.preGridTime ? new Date(s.preGridTime).toLocaleString() : "N/A",
        s.trackTime ? new Date(s.trackTime).toLocaleString() : "N/A",
        car.managerObservation || "",
        s.refuelAmount || "",
        (typeof settings?.techRegs === 'string' ? settings.techRegs : (settings?.techRegs?.[car.model] || settings?.techRegs?.default || "")),
        car.targetPressures?.coldFL || "", car.targetPressures?.coldFR || "", car.targetPressures?.coldRL || "", car.targetPressures?.coldRR || "",
        car.targetPressures?.hotFL || "", car.targetPressures?.hotFR || "", car.targetPressures?.hotRL || "", car.targetPressures?.hotRR || "",
        s.setup?.coldPressFL || "", s.setup?.coldPressFR || "", s.setup?.coldPressRL || "", s.setup?.coldPressRR || "",
        s.setup?.hotPressFL || "", s.setup?.hotPressFR || "", s.setup?.hotPressRL || "", s.setup?.hotPressRR || "",
        s.setup?.camberF || "", s.setup?.camberR || "", s.setup?.toeF || "", s.setup?.toeR || "", s.setup?.casterF || "", s.setup?.casterR || "", s.setup?.arbF || "", s.setup?.arbR || "", s.setup?.rideHeight || "", s.setup?.aero || "",
        s.setup?.compFL || "", s.setup?.rebFL || "", s.setup?.compFR || "", s.setup?.rebFR || "", s.setup?.compRL || "", s.setup?.rebRL || "", s.setup?.compRR || "", s.setup?.rebRR || "",
        s.setup?.carWeight || "", s.setup?.driverWeight1 || "", s.setup?.driverWeight2 || "", s.setup?.driverWeight3 || "", dAvg,
        s.setup?.weightFL || "", s.setup?.weightFR || "", s.setup?.weightRL || "", s.setup?.weightRR || "", total || "", cross, front,
        s.setup?.springPerchFL || "", s.setup?.springPerchFR || "", s.setup?.springPerchRL || "", s.setup?.springPerchRR || "",
        ...checklistPoints.map((_, i) => s.checklist && s.checklist[i] ? s.checklist[i] : "Non Fait"),
        ...customSetupFields.map((_, i) => s.setup?.[`custom_${i}`] || "")
      ];
      return row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",");
    });

    const csvContent = headers.join(",") + "\r\n" + csvRows.join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `SM_RACING_Historique_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSettingPhotoSelect = (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCropRequest({
        src: ev.target.result,
        onCrop: async (croppedSrc) => {
          const compressed = await compressImageDataUrl(croppedSrc);
          updateSettings({ [field]: compressed });
          setCropRequest(null);
        }
      });
    };
    reader.readAsDataURL(file);
    e.target.value = null;
  };

  const handleAddSponsor = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCropRequest({
        src: ev.target.result,
        onCrop: async (croppedSrc) => {
          const compressed = await compressImageDataUrl(croppedSrc);
          const currentSponsors = settings?.sponsors || [];
          updateSettings({
            sponsors: [...currentSponsors, { id: Date.now().toString(), image: compressed }]
          });
          setCropRequest(null);
        }
      });
    };
    reader.readAsDataURL(file);
    e.target.value = null;
  };

  const deleteSponsor = (id) => {
    const currentSponsors = settings?.sponsors || [];
    updateSettings({ sponsors: currentSponsors.filter(s => s.id !== id) });
  };

  const moveChecklistPointTo = (fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= checklistPoints.length || fromIndex === toIndex) return;
    const newChecklist = [...checklistPoints];
    const [movedItem] = newChecklist.splice(fromIndex, 1);
    newChecklist.splice(toIndex, 0, movedItem);
    updateSettings({ checklist: newChecklist });
  };

  const handlePhotoSelect = (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCropRequest({
        src: ev.target.result,
        onCrop: async (croppedSrc) => {
          const compressed = await compressImageDataUrl(croppedSrc);
          setNewCar(prev => ({ ...prev, [field]: compressed }));
          setCropRequest(null);
        }
      });
    };
    reader.readAsDataURL(file);
    e.target.value = null;
  };

  const handleSaveCar = () => {
    if (!newCar.carNumber || !newCar.driverName) {
      setErrorMsg('Numéro et Pilote 1 sont requis pour la voiture.');
      return;
    }
    setErrorMsg('');
    if (editingCarId) {
      updateCar(editingCarId, newCar);
      setEditingCarId(null);
    } else {
      addCar(newCar);
    }
    setNewCar(defaultCarState);
  };

  const handleEditCar = (car) => {
    setNewCar({
      ...defaultCarState,
      ...car,
      carImgPosX: car.carImgPosX !== undefined ? car.carImgPosX : 50,
      carImgPosY: car.carImgPosY !== undefined ? car.carImgPosY : 50,
      driverImgPosX: car.driverImgPosX !== undefined ? car.driverImgPosX : 50,
      driverImgPosY: car.driverImgPosY !== undefined ? car.driverImgPosY : 50,
      driverImgPosX2: car.driverImgPosX2 !== undefined ? car.driverImgPosX2 : 50,
      driverImgPosY2: car.driverImgPosY2 !== undefined ? car.driverImgPosY2 : 50,
      driverImgPosX3: car.driverImgPosX3 !== undefined ? car.driverImgPosX3 : 50,
      driverImgPosY3: car.driverImgPosY3 !== undefined ? car.driverImgPosY3 : 50,
      carImgFit: car.carImgFit || 'cover',
      driverImgFit: car.driverImgFit || 'cover',
      driverImgFit2: car.driverImgFit2 || 'cover',
      driverImgFit3: car.driverImgFit3 || 'cover'
    });
    setEditingCarId(car.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditCar = () => {
    setEditingCarId(null);
    setNewCar(defaultCarState);
  };

  const handleDeleteCarConfirm = () => {
    if (adminsExist) {
      if (settings.admins.includes(deletePin)) {
        deleteCar(deleteConfirmId);
        setDeleteConfirmId(null);
        setDeletePin('');
      } else {
        alert("Code PIN invalide !");
      }
    } else {
      deleteCar(deleteConfirmId);
      setDeleteConfirmId(null);
    }
  };

  const handleSaveSchedule = () => {
    if (!newSchedule.carId || !newSchedule.sessionName) {
      setErrorMsg('Voiture et Nom de session sont requis.');
      return;
    }
    setErrorMsg('');
    if (editingScheduleId) {
      updateSchedule(editingScheduleId, newSchedule);
      setEditingScheduleId(null);
    } else {
      addSchedule({ ...newSchedule, displayOnTV: newSchedule.displayOnTV !== false });
    }
    setNewSchedule({ carId: '', sessionName: '', preGridTime: '', trackTime: '', setup: {}, displayOnTV: true, gridPosition: '' });
  };

  const handleEditSchedule = (schedule) => {
    setNewSchedule({
      carId: schedule.carId,
      sessionName: schedule.sessionName,
      preGridTime: schedule.preGridTime,
      trackTime: schedule.trackTime,
      setup: schedule.setup || {},
      displayOnTV: schedule.displayOnTV !== false,
      gridPosition: schedule.gridPosition || ''
    });
    setEditingScheduleId(schedule.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditSchedule = () => {
    setEditingScheduleId(null);
    setNewSchedule({ carId: '', sessionName: '', preGridTime: '', trackTime: '', setup: {}, displayOnTV: true, gridPosition: '' });
  };

  const handleSaveMechanic = () => {
    if (!newMechanic.name || newMechanic.pin.length !== 4) {
      setErrorMsg('Nom et code PIN à 4 chiffres sont requis.');
      return;
    }
    setErrorMsg('');
    if (editingMechanicId) {
      updateMechanic(editingMechanicId, newMechanic);
      setEditingMechanicId(null);
    } else {
      addMechanic(newMechanic);
    }
    setNewMechanic({ name: '', pin: '', assignedCars: [] });
  };

  const handleEditMechanic = (mechanic) => {
    setNewMechanic({
      name: mechanic.name,
      pin: mechanic.pin,
      assignedCars: mechanic.assignedCars || []
    });
    setEditingMechanicId(mechanic.id);
  };

  const cancelEditMechanic = () => {
    setEditingMechanicId(null);
    setNewMechanic({ name: '', pin: '', assignedCars: [] });
  };

  const getNFCLink = (carId) => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?nfc_car_id=${carId}`;
  };

  const getMechanicToolLink = () => {
    if (typeof window === 'undefined') return '?mechanic=true';
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?mechanic=true`;
  };

  const handleCopyMechanicLink = async () => {
    const link = getMechanicToolLink();
    try {
      await navigator.clipboard.writeText(link);
      setCopiedMechanicLink(true);
      s
