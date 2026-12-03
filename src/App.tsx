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
    }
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
         RECADRAGE<br/><span className="text-xs sm:text-sm text-zinc-400 font-bold">Glissez sur l'image pour recadrer (Laissez vide pour garder l'original)</span>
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
            className="max-w-full max-h-[55vh] sm:max-h-[60vh] object-contain pointer-events-none select-none"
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
         <button onClick={onCancel} className="flex-1 py-3.5 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-600 rounded-lg font-bold text-white transition-colors">ANNULER</button>
         <button onClick={handleCrop} className="flex-1 py-3.5 bg-red-600 hover:bg-red-500 active:bg-red-700 rounded-lg font-black italic tracking-wider text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] transition-colors">VALIDER</button>
       </div>
    </div>
  )
}

const Card = ({ children, className = '', ...props }) => (
  <div className={`bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-xl ${className}`} {...props}>
    {children}
  </div>
);

const Button = ({ children, onClick, className = '' }) => (
  <button 
    onClick={onClick}
    className={`bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-black italic tracking-wider rounded-lg transition-colors flex items-center justify-center gap-2 touch-manipulation ${className}`}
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

const TVMonitorView = ({ schedules, cars, settings, checklistPoints, authMechanic, isKioskMode }) => {
  const [mode, setMode] = useState('pilote'); 
  const [nowTime, setNowTime] = useState(Date.now());
  const [tvCarFilter, setTvCarFilter] = useState('all');
  
  useEffect(() => {
    if (authMechanic) setMode('meca');
  }, [authMechanic]);

  useEffect(() => {
    const interval = setInterval(() => setNowTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  
  const themeColor = settings?.themeColor || '#dc2626';
  const themeGlow = settings?.themeColor ? `${settings.themeColor}80` : 'rgba(220,38,38,0.8)';
  const tvFont = settings?.tvFont || "'Inter', sans-serif";

  const bgStyle = {
    backgroundColor: '#050505',
    fontFamily: tvFont,
    backgroundImage: settings?.bgStyle === 'clean' 
      ? 'none' 
      : `repeating-linear-gradient(45deg, #111 25%, transparent 25%, transparent 75%, #111 75%, #111), repeating-linear-gradient(45deg, #111 25%, #050505 25%, #050505 75%, #111 75%, #111)`,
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

  const displayedSchedules = tvCarFilter === 'all' 
    ? activeSchedules 
    : activeSchedules.filter(s => s.carId === tvCarFilter);

  const renderLogo = (pos, className = "h-20 object-contain") => {
    const hasTeam = settings?.teamLogo && (settings.teamLogoPos || 'header-left') === pos;
    const hasLegacySponsor = settings?.sponsorLogo && (settings.sponsorLogoPos || 'bottom-right') === pos;
    if (!hasTeam && !hasLegacySponsor) return null;
    return (
      <div className={`flex gap-4 items-center z-40 ${pos.includes('bottom') ? 'p-3 bg-zinc-900/80 rounded-xl backdrop-blur-md border border-zinc-800 shadow-2xl' : ''}`}>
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
    ? (sponsorCount <= 6 ? 68 : 60)
    : isDenseLayout
      ? (sponsorCount <= 6 ? 82 : 72)
      : sponsorCount <= 4
        ? 100
        : 86;

  const sponsorLogoHeightPx = Math.max(36, Math.round(sponsorBannerHeightPx * 0.68));

  const sponsorGapPx =
    sponsorCount <= 4 ? 28 : sponsorCount <= 8 ? 18 : 12;

  const navOffsetPx = isKioskMode ? 0 : 68;
  const totalBottomReservedPx = navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 8 : 12);

  const getGridLayoutClasses = (count) => {
    if (count <= 1) return 'grid-cols-1 max-w-3xl mx-auto w-full grid-rows-1';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2 md:grid-rows-1';
    if (count === 3) return 'grid-cols-1 md:grid-cols-3 md:grid-rows-1';
    if (count === 4) return 'grid-cols-2 grid-rows-2';
    if (count <= 6) return 'grid-cols-2 md:grid-cols-3 grid-rows-2';
    if (count <= 8) return 'grid-cols-2 md:grid-cols-4 grid-rows-2';
    return 'grid-cols-2 md:grid-cols-5 grid-rows-2';
  };

  const densityMode = cardCount >= 7 ? 'dense' : cardCount >= 4 ? 'compact' : 'normal';

  return (
    <div
      className={`h-full w-full overflow-hidden flex flex-col text-white ${isUltraDenseLayout ? 'p-2.5 px-4 pt-2.5' : 'p-3.5 px-5 pt-3'} relative`}
      style={{ ...bgStyle, paddingBottom: `${totalBottomReservedPx}px` }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,700;0,900&family=Montserrat:ital,wght@0,400;0,700;0,900&family=Oswald:wght@400;700&family=Rajdhani:wght@400;700&family=Teko:wght@400;700&display=swap');
      `}</style>
      
      <div className="fixed left-6 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-left', 'h-20 md:h-28 object-contain')}</div>
      <div className="fixed left-1/2 transform -translate-x-1/2 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-center', 'h-20 md:h-28 object-contain')}</div>
      <div className="fixed right-6 pointer-events-none z-50" style={{ bottom: `${navOffsetPx + (hasSponsors ? sponsorBannerHeightPx + 12 : 20)}px` }}>{renderLogo('bottom-right', 'h-20 md:h-28 object-contain')}</div>

      {hasSponsors && (
        <div
          className="fixed left-0 right-0 w-full bg-zinc-950/95 backdrop-blur-xl border-t-2 border-zinc-800 z-40 shadow-[0_-10px_30px_rgba(0,0,0,0.85)] flex items-center justify-center pointer-events-none px-6"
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
                className="w-full flex items-center justify-center overflow-hidden px-2"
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

      <div className={`flex justify-between items-center border-b-2 flex-shrink-0 ${isUltraDenseLayout ? 'mb-2 pb-1.5' : isCompactLayout ? 'mb-2.5 pb-2' : 'mb-3.5 pb-2.5'}`} style={{ borderColor: themeColor }}>
        <div className="flex items-center gap-4">
          {renderLogo('header-left', isUltraDenseLayout ? 'h-11 md:h-12 object-contain' : 'h-14 md:h-16 object-contain')}
          <div className="flex flex-col">
            <h1 className={`${isUltraDenseLayout ? 'text-2xl md:text-3xl' : isCompactLayout ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl'} font-black tracking-tighter italic text-white uppercase leading-none`} style={{ textShadow: `0 0 15px ${themeGlow}` }}>
              {settings?.tvTitle || "SM RACING"}
            </h1>
            <span className={`${isUltraDenseLayout ? 'text-xs md:text-sm' : isCompactLayout ? 'text-sm md:text-base' : 'text-lg md:text-xl'} uppercase tracking-widest font-bold mt-0.5 leading-none`} style={{ color: themeColor }}>
              {settings?.tvSubtitle || "LIVE MONITORING"}
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-2.5 flex-wrap justify-end">
          <div className={`bg-zinc-900 border border-zinc-700 rounded-xl flex items-center shadow-xl ${isUltraDenseLayout ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'}`}>
            <Car size={isUltraDenseLayout ? 15 : 18} className="mr-2" style={{ color: themeColor }} />
            <select 
              value={tvCarFilter} 
              onChange={(e) => setTvCarFilter(e.target.value)}
              className="bg-transparent text-white font-black italic tracking-wider focus:outline-none uppercase cursor-pointer appearance-none"
            >
              <option value="all">TOUTES LES VOITURES</option>
              {cars.map(c => <option key={c.id} value={c.id} className="bg-zinc-900 text-white">#{c.carNumber} - {[c.driverName, c.driverName2, c.driverName3].filter(Boolean).join(' / ')}</option>)}
            </select>
          </div>

          {!authMechanic && (
            <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-1 flex shadow-xl pointer-events-auto">
              <button 
                onClick={() => setMode('pilote')}
                className={`${isUltraDenseLayout ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-sm'} rounded-lg font-black italic tracking-wider transition-colors ${mode === 'pilote' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'pilote' ? themeColor : 'transparent' }}
              >
                PILOTE
              </button>
              <button 
                onClick={() => setMode('meca')}
                className={`${isUltraDenseLayout ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-sm'} rounded-lg font-black italic tracking-wider transition-colors ${mode === 'meca' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'meca' ? themeColor : 'transparent' }}
              >
                ZONE MECA
              </button>
            </div>
          )}

          <div className={`bg-zinc-900/80 border border-zinc-700 rounded-xl flex items-center gap-2.5 shadow-xl pointer-events-auto ${isUltraDenseLayout ? 'px-3 py-1' : 'px-4 py-1.5'}`}>
             <Clock className={isUltraDenseLayout ? 'w-4 h-4' : 'w-6 h-6'} style={{ color: themeColor }} />
             <div className={`${isUltraDenseLayout ? 'text-lg' : 'text-2xl'} font-mono font-bold leading-none`}>{new Date(nowTime).toLocaleTimeString()}</div>
          </div>
          {renderLogo('header-right', isUltraDenseLayout ? 'h-11 md:h-12 object-contain' : 'h-14 md:h-16 object-contain')}
        </div>
      </div>

      <div className={`grid ${getGridLayoutClasses(cardCount)} ${isUltraDenseLayout ? 'gap-2' : isDenseLayout ? 'gap-3' : isCompactLayout ? 'gap-3.5' : 'gap-5'} flex-1 min-h-0`}>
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
          <div className="col-span-full flex flex-col items-center justify-center py-20 h-full">
            {settings?.idlePhoto ? (
              <img src={settings.idlePhoto} alt="Standby" className="max-h-[60vh] max-w-[80%] object-contain drop-shadow-2xl" />
            ) : (
              <div className="text-zinc-600 text-4xl font-black italic tracking-widest text-center">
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

  const activeDrivers = [car.driverName, car.driverName2, car.driverName3].filter(Boolean);
  const driverNames = activeDrivers.join(' / ') || 'PILOTES';
  const driverCount = Math.max(1, activeDrivers.length);
  const modelCategoryLabel = [car.model, car.category].filter(Boolean).join(' - ');
  const statusLabels = { red: "STANDBY", orange: "IN PROGRESS", green: "READY" };
  const statusTextValue = statusLabels[schedule.techStatus] || "STANDBY";

  const headerInfoWidth = Math.max(100, cardWidth - Math.min(120, cardWidth * 0.22));
  const longestDriverSegment = Math.max(
    1,
    ...activeDrivers.map(n => n.trim().length),
    Math.ceil(driverNames.length / (driverCount > 1 ? 1.5 : 1))
  );
  const driverFontSizePx = Math.round(
    Math.max(
      10,
      Math.min(
        driverCount >= 3 ? 18 : driverCount === 2 ? 22 : 28,
        (headerInfoWidth / Math.max(8, longestDriverSegment * 0.62)) * (cardHeight < 260 ? 0.85 : 1)
      )
    )
  );

  const sessionText = (schedule.sessionName || '').trim();
  const hasModelLabel = Boolean(modelCategoryLabel);
  const modelFontSizePx = hasModelLabel
    ? Math.round(
        Math.max(
          7,
          Math.min(
            13,
            (headerInfoWidth * 0.34) / Math.max(5, modelCategoryLabel.length * 0.64)
          )
        )
      )
    : 0;
  const reservedModelWidthPx = hasModelLabel
    ? Math.min(headerInfoWidth * 0.38, Math.ceil(modelCategoryLabel.length * modelFontSizePx * 0.65) + 8)
    : 0;
  const availableSessionWidthPx = Math.max(48, headerInfoWidth - reservedModelWidthPx - 8);
  const sessionFontSizePx = Math.round(
    Math.max(
      7,
      Math.min(
        17,
        availableSessionWidthPx / Math.max(3, sessionText.length * 0.58)
      )
    )
  );

  const countdownFontSizePx = Math.round(
    Math.max(
      18,
      Math.min(
        isDense ? 26 : isCompact ? 34 : 48,
        cardWidth * 0.088,
        cardHeight * 0.13
      )
    )
  );
  const estimatedCountdownWidthPx = Math.ceil(countdown.str.length * countdownFontSizePx * 0.62) + 12;
  const availableStatusWidthPx = Math.max(64, cardWidth - estimatedCountdownWidthPx - 44);

  const statusFontSizePx = Math.round(
    Math.max(
      9,
      Math.min(
        isDense ? 12 : isCompact ? 15 : 20,
        availableStatusWidthPx / Math.max(7, statusTextValue.length * 0.72),
        cardHeight * 0.055
      )
    )
  );
  const statusPadXPx = Math.max(6, Math.min(18, Math.round(statusFontSizePx * 0.85)));
  const statusPadYPx = Math.max(3, Math.min(10, Math.round(statusFontSizePx * 0.42)));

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
    ? 'text-lg lg:text-xl'
    : isCompact
      ? 'text-xl lg:text-2xl'
      : 'text-3xl lg:text-4xl';

  const gridBoxStyle = isDense
    ? { width: '36px', height: '36px', fontSize: '16px', borderColor: themeColor, fontStyle: 'normal' }
    : isCompact
      ? { width: '46px', height: '46px', fontSize: '20px', borderColor: themeColor, fontStyle: 'normal' }
      : { width: '62px', height: '62px', fontSize: '28px', borderColor: themeColor, fontStyle: 'normal' };

  return (
    <div
      ref={cardRef}
      className={`relative flex flex-col h-full min-h-0 bg-zinc-950 rounded-xl overflow-hidden border-2 transition-all duration-300 ${isUrgent ? 'ring-4 animate-pulse' : ''}`}
      style={{ borderColor: themeColor, boxShadow: isUrgent ? `0 0 40px ${themeColor}` : `0 0 15px ${themeColor}80, inset 0 0 15px ${themeColor}30` }}
    >
      {mode === 'pilote' && countdown.isPassed && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-pulse backdrop-blur-sm">
          <div className={isDense ? 'text-3xl mb-1' : isCompact ? 'text-4xl mb-2' : 'text-6xl mb-3'}>🏁</div>
          <div className={`${isDense ? 'text-xl' : isCompact ? 'text-3xl' : 'text-5xl'} font-black italic tracking-tighter text-white uppercase text-center leading-none`} style={{ textShadow: `0 0 20px ${themeColor}, 0 0 40px ${themeColor}` }}>
            RACE<br/>TIME
          </div>
        </div>
      )}

      {mode === 'meca' && hasAnomaly && (
        <div className={`absolute top-[40%] left-[-10%] w-[120%] bg-red-600/95 text-white text-center font-black italic ${isDense ? 'text-xs py-1 border-y-2' : isCompact ? 'text-base py-1.5 border-y-2' : 'text-2xl py-2.5 border-y-4'} transform -rotate-12 shadow-[0_0_40px_rgba(220,38,38,0.8)] border-black z-40 backdrop-blur-md pointer-events-none`}>
          ⚠️ ANOMALIE DÉTECTÉE ⚠️
        </div>
      )}

      <div className="flex bg-zinc-900 border-b border-zinc-800 flex-shrink-0">
        <div className={`${isDense ? 'px-2.5 py-1 border-r-2' : isCompact ? 'px-3.5 py-1.5 border-r-2' : 'px-5 py-2 border-r-4'} flex items-center justify-center transform -skew-x-12 -ml-2 border-black shadow-lg z-10`} style={{ backgroundColor: themeColor }}>
          <span className={`${carNumberClass} font-black italic transform skew-x-12 text-white ml-2 leading-none`}>#{car.carNumber}</span>
        </div>
        <div className={`flex-1 ${isDense ? 'px-2 py-1' : isCompact ? 'px-3 py-1' : 'px-4 py-2'} flex flex-col justify-center overflow-hidden min-w-0`}>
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

      <div className="flex relative bg-black border-b border-zinc-800 flex-1 min-h-0 overflow-hidden">
        <div className="w-1/2 h-full border-r-2 border-zinc-900 relative overflow-hidden bg-zinc-900">
           {car.carPhoto ? (
             <img src={car.carPhoto} alt="Car" className="w-full h-full" style={{ objectPosition: car.carImgPosX !== undefined ? `${car.carImgPosX}% ${car.carImgPosY}%` : (car.carImgPos || 'center'), objectFit: car.carImgFit || 'cover' }} />
           ) : (
             <div className="w-full h-full flex items-center justify-center text-zinc-800"><Car size={isDense ? 24 : isCompact ? 32 : 48}/></div>
           )}
           <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
        </div>
        
        {schedule.gridPosition && (
           <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-zinc-950 text-white font-black flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.8)] ${isDense ? 'border-2' : 'border-4'} rounded-lg`} style={gridBoxStyle}>
             {schedule.gridPosition}
           </div>
        )}

        <div className="w-1/2 h-full flex relative overflow-hidden bg-zinc-900">
           {drivers.map((d, i) => (
             <div key={i} className="flex-1 h-full relative border-l border-zinc-950">
               {d.photo ? (
                 <img src={d.photo} alt={`Driver ${i+1}`} className="w-full h-full" style={{ objectPosition: d.x !== undefined ? `${d.x}% ${d.y}%` : 'center', objectFit: d.fit || 'cover' }} />
               ) : (
                 <div className="w-full h-full flex items-center justify-center text-zinc-800"><User size={isDense ? 24 : isCompact ? 32 : 48}/></div>
               )}
               <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
             </div>
           ))}
        </div>
      </div>

      <div className={`${isDense ? 'p-2' : isCompact ? 'p-2.5' : 'p-4'} bg-gradient-to-b from-zinc-900 to-zinc-950 flex-shrink-0`}>
        <div className="flex justify-between items-center gap-2 min-w-0">
          <div className="flex flex-col min-w-0 flex-shrink-0">
            <span className={`text-zinc-500 ${isDense ? 'text-[9px] mb-0.5' : isCompact ? 'text-[10px] mb-0.5' : 'text-xs mb-1'} font-bold uppercase tracking-widest truncate`}>PRE GRILLE</span>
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
              <div className={`bg-yellow-500 text-black font-black italic ${isDense ? 'px-1.5 py-0.5 text-[9px] border' : 'px-2.5 py-0.5 text-xs border-2'} rounded-md shadow-[0_0_15px_rgba(234,179,8,0.9)] animate-pulse border-black flex items-center gap-1 uppercase whitespace-nowrap`}>
                <AlertTriangle size={isDense ? 10 : 12} /> INFOS TEAM
              </div>
            )}
          </div>
        </div>

        {mode === 'meca' && (
          <div className={`${isDense ? 'mt-1.5 pt-1' : isCompact ? 'mt-2 pt-1.5' : 'mt-3 pt-2.5'} border-t border-zinc-800/80`}>
            <div className={`flex justify-between items-center gap-2 ${isDense ? 'mb-0.5' : 'mb-1'}`}>
              <span className={`${isDense ? 'text-[9px]' : 'text-xs'} font-black text-zinc-400 uppercase tracking-wider flex items-center gap-1 truncate`}>
                <Wrench size={isDense ? 10 : 12} className="flex-shrink-0"/> 
                {schedule.currentMechanic ? <span className="text-orange-400 truncate">EN COURS : {schedule.currentMechanic}</span> : <span className="truncate">AVANCEMENT TECHNIQUE</span>}
              </span>
              <span className={`${isDense ? 'text-[9px] px-1 py-0.5' : 'text-xs px-2 py-0.5'} font-black text-white bg-zinc-800 rounded flex-shrink-0`}>
                {(schedule.checklist || []).filter((c, i) => {
                   const type = checklistPoints[i]?.type || 'binary';
                   if (type === 'binary') return c === 'conforme' || c === 'anomalie';
                   return c && c !== 'pending' && c.trim() !== '';
                }).length || 0} / {checklistPoints.length}
              </span>
            </div>
            <div className={`flex gap-1 ${isDense ? 'h-1.5 p-0.5' : 'h-2 p-0.5'} bg-zinc-950 rounded-sm border border-zinc-800`}>
              {(schedule.checklist || []).slice(0, checklistPoints.length).map((status, i) => {
                const type = checklistPoints[i]?.type || 'binary';
                let bgClass = 'bg-zinc-800';
                if (type === 'binary') {
                    if (status === 'conforme') bgClass = 'bg-green-500 shadow-[0_0_8px_rgba(22,163,74,0.8)]';
                    else if (status === 'anomalie') bgClass = 'bg-red-500 shadow-[0_0_8px_rgba(220,38,38,0.8)]';
                } else {
                    if (status && status !== 'pending' && status.trim() !== '') bgClass = 'bg-green-500 shadow-[0_0_8px_rgba(22,163,74,0.8)]';
                }
                return <div key={i} className={`flex-1 rounded-sm transition-all ${bgClass}`} />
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
      <div className="min-h-full bg-black text-white p-4 sm:p-6 flex flex-col items-center justify-center relative z-10 pb-28">
        <div className="bg-zinc-900 p-6 sm:p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-sm text-center">
            <Wrench className="w-14 h-14 sm:w-16 sm:h-16 text-red-600 mx-auto mb-3 sm:mb-4" />
            <h2 className="text-2xl sm:text-3xl font-black italic tracking-wider mb-1 sm:mb-2">IDENTIFICATION</h2>
            <p className="text-zinc-400 mb-6 sm:mb-8 font-bold text-sm sm:text-base">ESPACE MÉCANICIEN</p>
            
            {loginError && <div className="mb-4 text-red-500 font-bold bg-red-900/30 p-2.5 rounded text-sm">{loginError}</div>}
            
            <input 
              type="tel" 
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="CODE PIN"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-4 text-center text-2xl sm:text-3xl tracking-[0.4em] text-white mb-6 focus:border-red-500 focus:outline-none"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              maxLength={4}
            />
            <Button className="w-full py-4 text-lg sm:text-xl min-h-[54px]" onClick={handleLogin}>
              CONNEXION
            </Button>
        </div>
      </div>
    );
  }

  if (currentSchedule) {
    return (
      <div className="min-h-full bg-black text-white pb-28">
         <div className="sticky top-0 bg-zinc-900/95 backdrop-blur-md border-b border-zinc-800 px-3 py-3 sm:p-4 z-40 shadow-xl">
            <div className="max-w-4xl mx-auto flex justify-between items-center gap-2">
              <button onClick={handleQuitCar} className="px-3.5 sm:px-4 py-2.5 bg-zinc-800 text-white rounded-lg font-bold text-sm active:bg-zinc-700 touch-manipulation shrink-0">
                ← Retour
              </button>
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="font-bold text-right leading-tight min-w-0">
                  <div className="text-xs sm:text-sm md:text-base truncate">{[car?.driverName, car?.driverName2, car?.driverName3].filter(Boolean).join(' / ')}</div>
                  <div className="text-[11px] sm:text-xs text-red-400 font-black italic truncate">{currentSchedule.sessionName}</div>
                </div>
                <div className="text-xl sm:text-2xl font-black text-white bg-red-600 px-2.5 sm:px-3 py-1 rounded transform -skew-x-12 shrink-0">#{car?.carNumber}</div>
              </div>
            </div>
            <div className="max-w-4xl mx-auto flex gap-2 mt-3 pt-2.5 border-t border-zinc-800/80">
              <button onClick={() => setActiveTab('checklist')} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-xs sm:text-sm transition-colors touch-manipulation ${activeTab === 'checklist' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-950 text-zinc-400 border border-zinc-800'}`}>CHECKLIST</button>
              <button onClick={() => setActiveTab('setup')} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-xs sm:text-sm transition-colors touch-manipulation ${activeTab === 'setup' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-950 text-zinc-400 border border-zinc-800'}`}>SETUP CHÂSSIS</button>
            </div>
         </div>

         <div className="p-3.5 sm:p-5 max-w-4xl mx-auto relative z-10">
           {hasUnreadObservation && (
             <div className="mb-5 bg-yellow-500 text-black p-4 sm:p-5 rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.5)] border-4 border-yellow-300">
               <h3 className="font-black text-lg sm:text-2xl italic mb-2 sm:mb-3 uppercase flex items-center gap-2">
                 <AlertTriangle size={24} className="shrink-0" /> CONSIGNES TEAM MANAGER
               </h3>
               <p className="font-bold text-base sm:text-lg mb-4 bg-yellow-600/20 p-3 rounded whitespace-pre-wrap">{car.managerObservation}</p>
               <button onClick={handleAcknowledge} className="w-full bg-black text-yellow-500 hover:bg-zinc-900 active:bg-zinc-800 py-3.5 sm:py-4 rounded-lg font-black tracking-wider uppercase transition-colors text-sm sm:text-lg border-2 border-black touch-manipulation">
                 J'AI PRIS CONNAISSANCE DES CONSIGNES
               </button>
             </div>
           )}

           <div className={`mb-5 p-3.5 sm:p-4 rounded-xl flex items-center justify-center font-black uppercase tracking-wider text-sm sm:text-base text-white border-2 ${currentSchedule.techStatus === 'green' ? 'bg-green-900/50 border-green-500' : currentSchedule.techStatus === 'orange' ? 'bg-orange-900/50 border-orange-500' : 'bg-red-900/50 border-red-500'}`}>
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
                      <div className="font-semibold text-sm sm:text-base mb-3 leading-snug">{idx + 1}. {point.label}</div>
                      
                      {isRefuel && (
                        <div className="mb-3.5">
                            <input 
                                type="text" 
                                placeholder="Indiquer le litrage (ex: 20L)" 
                                className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none"
                                value={currentSchedule.refuelAmount || ''} 
                                onChange={e => updateSchedule(currentSchedule.id, { refuelAmount: e.target.value })} 
                            />
                        </div>
                      )}

                      {point.type === 'binary' ? (
                          <div className="grid grid-cols-2 gap-2.5">
                             <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'conforme', updateSchedule, checklistPoints.length)} className={`py-3.5 min-h-[48px] rounded-lg font-black tracking-wider text-xs sm:text-sm transition-all border touch-manipulation ${currentStatus === 'conforme' ? 'bg-green-600 border-green-500 text-white shadow-[0_0_15px_rgba(22,163,74,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>CONFORME</button>
                             <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'anomalie', updateSchedule, checklistPoints.length)} className={`py-3.5 min-h-[48px] rounded-lg font-black tracking-wider text-xs sm:text-sm transition-all border touch-manipulation ${currentStatus === 'anomalie' ? 'bg-red-600 border-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>ANOMALIE</button>
                          </div>
                      ) : (
                          <div className="flex gap-2">
                             <input type="text" placeholder="Saisir l'information..." defaultValue={currentStatus !== 'pending' ? currentStatus : ''} onBlur={e => handleChecklistUpdate(currentSchedule, idx, e.target.value || 'pending', updateSchedule, checklistPoints.length)} className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none"/>
                          </div>
                      )}
                   </div>
                 );
               })}
               
               <div className="mt-6 pt-4 border-t border-zinc-800">
                 <button onClick={handleValidateCar} disabled={!canValidate} className={`w-full font-black italic text-base sm:text-xl py-4 min-h-[56px] rounded-xl transition-all touch-manipulation ${canValidate ? 'bg-green-600 hover:bg-green-500 active:bg-green-700 text-white shadow-[0_0_20px_rgba(22,163,74,0.4)]' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed border border-zinc-700'}`}>
                   {canValidate ? 'VALIDER ET QUITTER LA VOITURE' : 'EN ATTENTE DE VALIDATION'}
                 </button>
               </div>
             </div>
           )}

           {activeTab === 'setup' && (
             <div className="space-y-4 sm:space-y-6">
                <Card className="p-4 bg-zinc-900">
                  <h3 className="font-bold text-red-500 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Infos Règlement Technique {car?.model ? `(${car.model})` : ''}</h3>
                  <textarea 
                    className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-sm sm:text-base text-zinc-400 focus:outline-none min-h-[90px] cursor-not-allowed opacity-80" 
                    placeholder="Aucune information renseignée par l'administrateur."
                    value={typeof settings?.techRegs === 'string' ? settings.techRegs : (settings?.techRegs?.[car?.model] || settings?.techRegs?.default || '')} 
                    readOnly
                  />
                </Card>

                <Card className="p-4 bg-zinc-900 border-l-4 border-blue-500">
                  <h3 className="font-bold text-blue-400 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Pressions Pneus FROID (Bar)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Avant Gauche {car?.targetPressures?.coldFL && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldFL})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressFL || ''} onChange={e => handleSetupUpdate('coldPressFL', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Avant Droit {car?.targetPressures?.coldFR && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldFR})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressFR || ''} onChange={e => handleSetupUpdate('coldPressFR', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Arrière Gauche {car?.targetPressures?.coldRL && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldRL})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressRL || ''} onChange={e => handleSetupUpdate('coldPressRL', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Arrière Droit {car?.targetPressures?.coldRR && <span className="text-blue-400 font-bold ml-1">(Cible: {car.targetPressures.coldRR})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.coldPressRR || ''} onChange={e => handleSetupUpdate('coldPressRR', e.target.value)} />
                    </div>
                  </div>
                </Card>

                <Card className="p-4 bg-zinc-900 border-l-4 border-orange-500">
                  <h3 className="font-bold text-orange-500 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Pressions Pneus CHAUD (Bar)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Avant Gauche {car?.targetPressures?.hotFL && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotFL})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressFL || ''} onChange={e => handleSetupUpdate('hotPressFL', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Avant Droit {car?.targetPressures?.hotFR && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotFR})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressFR || ''} onChange={e => handleSetupUpdate('hotPressFR', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Arrière Gauche {car?.targetPressures?.hotRL && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotRL})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressRL || ''} onChange={e => handleSetupUpdate('hotPressRL', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Arrière Droit {car?.targetPressures?.hotRR && <span className="text-orange-400 font-bold ml-1">(Cible: {car.targetPressures.hotRR})</span>}</label>
                      <input type="number" inputMode="decimal" step="0.01" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.hotPressRR || ''} onChange={e => handleSetupUpdate('hotPressRR', e.target.value)} />
                    </div>
                  </div>
                </Card>

                <Card className="p-4 bg-zinc-900">
                  <h3 className="font-bold text-red-500 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Géométrie & Aéro</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Carrossage AV</label>
                      <input type="text" placeholder="-3.5°" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.camberF || ''} onChange={e => handleSetupUpdate('camberF', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Carrossage AR</label>
                      <input type="text" placeholder="-2.0°" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.camberR || ''} onChange={e => handleSetupUpdate('camberR', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Parallélisme AV (Toe)</label>
                      <input type="text" placeholder="-1.5mm / Ouv." className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.toeF || ''} onChange={e => handleSetupUpdate('toeF', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Parallélisme AR (Toe)</label>
                      <input type="text" placeholder="+1.0mm / Pince" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.toeR || ''} onChange={e => handleSetupUpdate('toeR', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Chasse AV (Caster)</label>
                      <input type="text" placeholder="8.5°" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.casterF || ''} onChange={e => handleSetupUpdate('casterF', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Chasse AR (Caster)</label>
                      <input type="text" placeholder="8.0°" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.casterR || ''} onChange={e => handleSetupUpdate('casterR', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Barre Stab AV</label>
                      <select className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.arbF || ''} onChange={e => handleSetupUpdate('arbF', e.target.value)}>
                        <option value="">Sélectionner</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Barre Stab AR</label>
                      <select className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.arbR || ''} onChange={e => handleSetupUpdate('arbR', e.target.value)}>
                        <option value="">Sélectionner</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1">Hauteur de Caisse (mm)</label>
                      <input type="text" placeholder="AV: 60mm / AR: 75mm" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.rideHeight || ''} onChange={e => handleSetupUpdate('rideHeight', e.target.value)} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1">Aileron / Aéro</label>
                      <select className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.aero || ''} onChange={e => handleSetupUpdate('aero', e.target.value)}>
                        <option value="">Sélectionner</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                      </select>
                    </div>
                    
                    <div className="sm:col-span-2 border-t border-zinc-800 pt-4 mt-1">
                      <label className="block text-xs sm:text-sm font-bold text-red-500 mb-3 uppercase tracking-wider">Réglages Amortisseurs (Clics)</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="bg-black p-3 rounded-lg border border-zinc-800">
                          <label className="block text-xs text-zinc-400 font-bold mb-2">Avant Gauche (FL)</label>
                          <div className="flex gap-2">
                            <input type="number" inputMode="numeric" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.compFL || ''} onChange={e => handleSetupUpdate('compFL', e.target.value)} />
                            <input type="number" inputMode="numeric" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.rebFL || ''} onChange={e => handleSetupUpdate('rebFL', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded-lg border border-zinc-800">
                          <label className="block text-xs text-zinc-400 font-bold mb-2">Avant Droit (FR)</label>
                          <div className="flex gap-2">
                            <input type="number" inputMode="numeric" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.compFR || ''} onChange={e => handleSetupUpdate('compFR', e.target.value)} />
                            <input type="number" inputMode="numeric" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.rebFR || ''} onChange={e => handleSetupUpdate('rebFR', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded-lg border border-zinc-800">
                          <label className="block text-xs text-zinc-400 font-bold mb-2">Arrière Gauche (RL)</label>
                          <div className="flex gap-2">
                            <input type="number" inputMode="numeric" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.compRL || ''} onChange={e => handleSetupUpdate('compRL', e.target.value)} />
                            <input type="number" inputMode="numeric" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.rebRL || ''} onChange={e => handleSetupUpdate('rebRL', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded-lg border border-zinc-800">
                          <label className="block text-xs text-zinc-400 font-bold mb-2">Arrière Droit (RR)</label>
                          <div className="flex gap-2">
                            <input type="number" inputMode="numeric" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.compRR || ''} onChange={e => handleSetupUpdate('compRR', e.target.value)} />
                            <input type="number" inputMode="numeric" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-white focus:border-red-500 focus:outline-none text-sm text-center" value={currentSchedule.setup?.rebRR || ''} onChange={e => handleSetupUpdate('rebRR', e.target.value)} />
                          </div>
                        </div>
                      </div>
                    </div>

                  </div>
                </Card>

                <Card className="p-4 bg-zinc-900">
                  <h3 className="font-bold text-blue-400 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Poids (Voiture & Pilotes)</h3>
                  
                  <div className="mb-3.5">
                    <label className="block text-xs text-zinc-400 mb-1">Poids de la Voiture (kg)</label>
                    <input type="number" inputMode="decimal" step="0.5" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.carWeight || ''} onChange={e => handleSetupUpdate('carWeight', e.target.value)} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Pilote 1 (kg)</label>
                      <input type="number" inputMode="decimal" step="0.5" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight1 || ''} onChange={e => handleSetupUpdate('driverWeight1', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Pilote 2 (kg)</label>
                      <input type="number" inputMode="decimal" step="0.5" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight2 || ''} onChange={e => handleSetupUpdate('driverWeight2', e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Pilote 3 (kg)</label>
                      <input type="number" inputMode="decimal" step="0.5" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.driverWeight3 || ''} onChange={e => handleSetupUpdate('driverWeight3', e.target.value)} />
                    </div>
                  </div>
                  
                  {(() => {
                    const d1 = parseFloat(currentSchedule.setup?.driverWeight1) || 0;
                    const d2 = parseFloat(currentSchedule.setup?.driverWeight2) || 0;
                    const d3 = parseFloat(currentSchedule.setup?.driverWeight3) || 0;
                    const cw = parseFloat(currentSchedule.setup?.carWeight) || 0;
                    const count = (d1>0?1:0) + (d2>0?1:0) + (d3>0?1:0);
                    
                    if (count > 0 || cw > 0) {
                      const avg = count > 0 ? (d1+d2+d3)/count : 0;
                      const totalEstim = cw + avg;
                      
                      return (
                        <div className="mt-3 flex flex-col gap-2">
                           {count > 0 && (
                             <div className="p-2.5 bg-blue-900/30 border border-blue-800 rounded-lg flex justify-between items-center text-xs sm:text-sm font-bold">
                                <span className="text-blue-400">Moyenne Pilotes :</span>
                                <span className="text-white">{avg.toFixed(1)} kg</span>
                             </div>
                           )}
                           <div className="p-2.5 bg-blue-700/40 border border-blue-500 rounded-lg flex justify-between items-center text-xs sm:text-sm font-black shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                              <span className="text-blue-200 uppercase tracking-wide">Poids Estimé :</span>
                              <span className="text-white text-sm sm:text-base">{totalEstim.toFixed(1)} kg</span>
                           </div>
                        </div>
                      )
                    }
                    return null;
                  })()}
                </Card>

                <Card className="p-4 bg-zinc-900">
                  <h3 className="font-bold text-blue-400 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Poids par Roue & Coupelles</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div className="bg-black p-3 rounded-lg border border-zinc-800">
                      <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Avant Gauche (FL)</label>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightFL || ''} onChange={e => handleSetupUpdate('weightFL', e.target.value)} />
                        </div>
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchFL || ''} onChange={e => handleSetupUpdate('springPerchFL', e.target.value)} />
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-black p-3 rounded-lg border border-zinc-800">
                      <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Avant Droit (FR)</label>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightFR || ''} onChange={e => handleSetupUpdate('weightFR', e.target.value)} />
                        </div>
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchFR || ''} onChange={e => handleSetupUpdate('springPerchFR', e.target.value)} />
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-black p-3 rounded-lg border border-zinc-800">
                      <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Arrière Gauche (RL)</label>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightRL || ''} onChange={e => handleSetupUpdate('weightRL', e.target.value)} />
                        </div>
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchRL || ''} onChange={e => handleSetupUpdate('springPerchRL', e.target.value)} />
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-black p-3 rounded-lg border border-zinc-800">
                      <label className="block text-xs font-bold text-zinc-400 mb-2 border-b border-zinc-800 pb-1">Arrière Droit (RR)</label>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Poids (kg)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.weightRR || ''} onChange={e => handleSetupUpdate('weightRR', e.target.value)} />
                        </div>
                        <div className="flex-1">
                          <span className="text-[11px] text-zinc-500 block mb-1">Coupelle (mm)</span>
                          <input type="number" inputMode="decimal" step="0.5" className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2.5 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.springPerchRR || ''} onChange={e => handleSetupUpdate('springPerchRR', e.target.value)} />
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
                        <div className="mt-4 p-3 bg-black border border-zinc-700 rounded-lg flex flex-col gap-2 text-xs sm:text-sm font-bold shadow-lg">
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
                          <div className={`mt-2 pt-2.5 border-t border-zinc-800 ${actionClass} text-xs leading-relaxed`}>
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
                    <h3 className="font-bold text-red-500 mb-3 uppercase tracking-wider text-xs sm:text-sm border-b border-zinc-800 pb-2">Contrôles Setup Personnalisés</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {customSetupFields.map((field, idx) => (
                        <div key={idx}>
                          <label className="block text-xs text-zinc-400 mb-1">{field}</label>
                          <input type="text" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.[`custom_${idx}`] || ''} onChange={e => handleSetupUpdate(`custom_${idx}`, e.target.value)} />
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
    <div className="min-h-full bg-black text-white p-3.5 sm:p-5 max-w-4xl mx-auto relative z-10 pb-28">
      
      {cars.some(car => car.managerObservation && !car.managerObservationRead && allowedCars.some(ac => ac.id === car.id)) && (
         <div className="mb-4 pointer-events-none">
            <div className="bg-yellow-500 text-black p-3.5 sm:p-4 rounded-xl shadow-[0_0_30px_rgba(234,179,8,0.6)] border-2 sm:border-4 border-yellow-300 animate-pulse text-center font-black italic tracking-wide text-sm sm:text-lg flex items-center justify-center gap-2.5 uppercase">
               <AlertTriangle size={24} className="shrink-0" />
               ALERTE MANAGER : UNE VOITURE REQUIERT VOTRE ATTENTION !
            </div>
         </div>
      )}

      <div className="flex justify-between items-center gap-3 mb-5 bg-zinc-900 p-3.5 sm:p-4 rounded-xl border border-zinc-800 shadow-lg">
        <div className="flex items-center gap-3 min-w-0">
          <Wrench className="text-red-500 w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
          <div className="min-w-0">
             <h2 className="text-base sm:text-xl font-black italic tracking-tight leading-none">BONJOUR,</h2>
             <div className="text-red-500 font-bold uppercase text-sm sm:text-base truncate mt-0.5">{authMechanic.name}</div>
          </div>
        </div>
        <button onClick={() => setAuthMechanic(null)} className="px-4 py-2.5 bg-zinc-800 text-white rounded-lg font-bold text-xs sm:text-sm active:bg-zinc-700 touch-manipulation shrink-0">
          Quitter
        </button>
      </div>
      
      {loginError && <div className="mb-4 p-3 bg-zinc-900 text-red-400 text-xs sm:text-sm font-bold border border-zinc-800 rounded-lg">{loginError}</div>}

      <div className="flex gap-2 mb-5">
        <button onClick={scanNFC} className="flex-1 bg-zinc-800 border border-zinc-700 text-white py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 active:bg-zinc-700 touch-manipulation">
          SCANNER NFC (SÉLECTION AUTO)
        </button>
      </div>
      
      <h3 className="text-zinc-500 font-black italic text-xs sm:text-sm mb-3 uppercase tracking-wider">OU SÉLECTION MANUELLE :</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {allowedCars.length === 0 && (
          <div className="col-span-full text-center p-6 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-500 font-bold italic">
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
                 <div key={schedule.id} onClick={() => handleSelectSchedule(schedule)} className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 flex items-center justify-between gap-3 active:bg-zinc-800 transition-colors shadow-lg cursor-pointer touch-manipulation">
                   <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                     <div className="text-xl sm:text-2xl font-black text-white bg-red-600 px-3 py-1.5 rounded transform -skew-x-12 shrink-0">#{car.carNumber}</div>
                     <div className="min-w-0">
                       <div className="font-bold text-sm sm:text-base text-white leading-tight truncate">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                       <div className="text-xs sm:text-sm font-black italic text-zinc-400 truncate mt-0.5">{schedule.sessionName}</div>
                     </div>
                   </div>
                   <div className="flex items-center gap-2.5 shrink-0">
                     {car.managerObservation && !car.managerObservationRead && (
                       <div className="bg-yellow-500 text-black px-2 py-1 rounded font-black italic text-xs animate-pulse flex items-center gap-1"><AlertTriangle size={14}/> INFOS</div>
                     )}
                     <div className={`w-4 h-4 rounded-full border-2 ${schedule.techStatus === 'green' ? 'bg-green-500 border-green-300' : schedule.techStatus === 'orange' ? 'bg-orange-500 border-orange-300' : 'bg-red-500 border-red-300'}`} />
                   </div>
                </div>
              ))}
              
              <div onClick={() => handleSelectNoSession(car)} className="bg-zinc-900/40 p-4 rounded-xl border border-zinc-800 border-dashed flex items-center justify-between gap-3 shadow-lg cursor-pointer hover:border-zinc-500 active:bg-zinc-800 transition-colors touch-manipulation">
                 <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                   <div className="text-lg sm:text-xl font-black text-zinc-500 bg-zinc-900 px-3 py-1.5 rounded transform -skew-x-12 shrink-0">#{car.carNumber}</div>
                   <div className="min-w-0">
                     <div className="font-bold text-sm sm:text-base text-zinc-400 leading-tight truncate">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                     <div className="text-xs sm:text-sm font-black italic text-zinc-400 truncate mt-0.5">+ CONTRÔLE MAINTENANCE</div>
                   </div>
                 </div>
                 <div className="w-4 h-4 rounded-full border-2 bg-transparent border-zinc-600 shrink-0" />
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
        <div className="min-h-full bg-black text-white p-4 sm:p-6 flex flex-col items-center justify-center relative z-10 pb-28">
           <div className="bg-zinc-900 p-6 sm:p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-sm text-center">
               <Lock className="w-14 h-14 sm:w-16 sm:h-16 text-red-600 mx-auto mb-3 sm:mb-4" />
               <h2 className="text-2xl sm:text-3xl font-black italic tracking-wider mb-1 sm:mb-2">VERROUILLÉ</h2>
               <p className="text-zinc-400 mb-6 sm:mb-8 font-bold text-sm sm:text-base">ACCÈS ADMINISTRATEUR REQUIS</p>
               
               {errorMsg && <div className="mb-4 text-red-500 font-bold bg-red-900/30 p-2.5 rounded text-sm">{errorMsg}</div>}
               
               <input 
                 type="password" 
                 inputMode="numeric"
                 placeholder="CODE PIN"
                 className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-4 text-center text-2xl sm:text-3xl tracking-[0.4em] text-white mb-6 focus:border-red-500 focus:outline-none"
                 value={adminPin}
                 onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, ''))}
                 onKeyDown={(e) => {
                   if (e.key === 'Enter') {
                     if (settings.admins.includes(adminPin)) {
                        setAdminAuth(true);
                        setAdminPin('');
                        setErrorMsg('');
                     } else {
                        setErrorMsg('Code PIN Administrateur invalide');
                     }
                   }
                 }}
               />
               <Button className="w-full py-4 text-lg sm:text-xl min-h-[54px]" onClick={() => {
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
      const dCount = (d1>0?1:0) + (d2>0?1:0) + (d3>0?1:0);
      const dAvg = dCount > 0 ? ((d1+d2+d3)/dCount).toFixed(1) : "";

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
    link.setAttribute("download", `SM_RACING_Historique_${new Date().toISOString().slice(0,10)}.csv`);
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
    if(!newCar.carNumber || !newCar.driverName) {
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
    if(!newSchedule.carId || !newSchedule.sessionName) {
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
    if(!newMechanic.name || newMechanic.pin.length !== 4) {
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

  const getKioskLink = () => {
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?kiosk=true`;
  };

  return (
    <div className="min-h-full bg-zinc-950 text-white p-3.5 sm:p-6 pb-28 max-w-5xl mx-auto relative z-10">
      
      {deleteConfirmId && (
         <div className="fixed inset-0 bg-black/95 z-[200] flex flex-col items-center justify-center p-4">
             <div className="bg-red-900 border-2 border-red-500 p-6 sm:p-8 rounded-2xl shadow-[0_0_50px_rgba(220,38,38,0.8)] max-w-md w-full text-center">
                 <AlertTriangle className="w-14 h-14 sm:w-16 sm:h-16 text-white mx-auto mb-3 sm:mb-4" />
                 <h2 className="text-xl sm:text-2xl font-black italic tracking-wider text-white mb-2">SUPPRESSION DÉFINITIVE</h2>
                 <p className="text-red-200 font-bold text-sm sm:text-base mb-6">Êtes-vous sûr de vouloir supprimer cette voiture de la base de données ?</p>
                 
                 {adminsExist && (
                     <input 
                       type="password" 
                       inputMode="numeric"
                       placeholder="PIN ADMINISTRATEUR REQUIS"
                       className="w-full bg-black border border-red-500 rounded-lg p-3.5 text-center text-xl tracking-widest text-white mb-6 focus:outline-none"
                       value={deletePin}
                       onChange={(e) => setDeletePin(e.target.value.replace(/\D/g, ''))}
                     />
                 )}

                 <div className="flex gap-3 sm:gap-4">
                    <button onClick={() => {setDeleteConfirmId(null); setDeletePin('');}} className="flex-1 py-3.5 bg-zinc-800 active:bg-zinc-700 text-white rounded-lg font-bold touch-manipulation">ANNULER</button>
                    <button onClick={handleDeleteCarConfirm} className="flex-1 py-3.5 bg-red-600 active:bg-red-700 text-white rounded-lg font-black italic shadow-lg touch-manipulation">SUPPRIMER</button>
                 </div>
             </div>
         </div>
      )}

      <h1 className="text-2xl sm:text-3xl font-black italic text-red-600 mb-5 sm:mb-8 border-b border-zinc-800 pb-3 sm:pb-4">ADMINISTRATION</h1>
      
      <div className="flex overflow-x-auto snap-x gap-1.5 sm:gap-2 mb-6 sm:mb-8 bg-zinc-900 p-1.5 sm:p-2 rounded-xl border border-zinc-800">
        <button onClick={() => {setActiveTab('cars'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'cars' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Parc Auto</button>
        <button onClick={() => {setActiveTab('schedules'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'schedules' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Sessions</button>
        <button onClick={() => {setActiveTab('mechanics'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'mechanics' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Mécaniciens</button>
        <button onClick={() => {setActiveTab('techRegs'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'techRegs' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Règlement</button>
        <button onClick={() => {setActiveTab('settings'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'settings' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Paramètres</button>
        <button onClick={() => {setActiveTab('export'); setErrorMsg('');}} className={`snap-start shrink-0 md:flex-1 px-3.5 sm:px-4 py-2.5 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap transition-all touch-manipulation ${activeTab === 'export' ? 'bg-red-600 text-white shadow-lg' : 'bg-transparent text-zinc-400 hover:text-white'}`}>Export</button>
      </div>

      {errorMsg && <div className="mb-5 p-3.5 sm:p-4 bg-red-900/50 border border-red-500 rounded-xl text-red-200 font-bold text-sm">{errorMsg}</div>}

      {activeTab === 'export' && (
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 text-center flex flex-col items-center">
            <FileText className="w-14 h-14 sm:w-16 sm:h-16 text-red-500 mb-4" />
            <h2 className="text-xl sm:text-2xl font-black italic tracking-wider mb-2 uppercase">Historique du Meeting</h2>
            <p className="text-zinc-400 text-sm sm:text-base mb-6 sm:mb-8 max-w-lg mx-auto">
              Générez un fichier Excel récapitulatif contenant toutes les sessions, le détail des checklists, l'identité des mécaniciens intervenants et tous les setups saisis pour chaque voiture du week-end.
            </p>
            <Button onClick={handleExportCSV} className="w-full sm:w-auto px-6 sm:px-8 py-4 text-base sm:text-lg bg-green-600 hover:bg-green-500">
              <Download size={22} /> TÉLÉCHARGER LE FICHIER EXCEL (.CSV)
            </Button>
          </Card>
        </div>
      )}

      {activeTab === 'techRegs' && (
        <div className="space-y-6">
          <Card className="p-4 sm:p-6 border-t-4 border-t-red-600">
            <div className="flex items-center gap-3 mb-5 border-b border-zinc-800 pb-3.5">
              <FileText className="w-7 h-7 sm:w-8 sm:h-8 text-red-500 shrink-0" />
              <h2 className="text-lg sm:text-2xl font-black italic tracking-wider uppercase">Règlement Technique par Modèle</h2>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2 uppercase">Règlement par défaut (Toutes voitures)</label>
                <textarea
                  className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-sm sm:text-base text-white focus:border-red-500 focus:outline-none min-h-[110px]"
                  placeholder="Règlement général applicable si aucun règlement spécifique n'est défini..."
                  defaultValue={typeof settings?.techRegs === 'string' ? settings.techRegs : (settings?.techRegs?.default || '')}
                  onBlur={e => {
                    const currentRegs = typeof settings?.techRegs === 'object' ? settings.techRegs : { default: settings?.techRegs || '' };
                    updateSettings({ techRegs: { ...currentRegs, default: e.target.value } });
                  }}
                />
              </div>

              {uniqueModels.length === 0 ? (
                <p className="text-zinc-500 italic text-sm">Ajoutez des modèles de voitures dans l'onglet "Parc Auto" pour configurer un règlement spécifique par modèle.</p>
              ) : (
                uniqueModels.map(model => (
                  <div key={model}>
                    <label className="block text-xs sm:text-sm font-bold text-blue-400 mb-2 uppercase">Règlement spécifique : {model}</label>
                    <textarea
                      className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-sm sm:text-base text-white focus:border-blue-500 focus:outline-none min-h-[110px]"
                      placeholder={`Règlement technique spécifique pour le modèle ${model}...`}
                      defaultValue={typeof settings?.techRegs === 'object' ? (settings?.techRegs?.[model] || '') : ''}
                      onBlur={e => {
                        const currentRegs = typeof settings?.techRegs === 'object' ? settings.techRegs : { default: settings?.techRegs || '' };
                        updateSettings({ techRegs: { ...currentRegs, [model]: e.target.value } });
                      }}
                    />
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'cars' && (
        <div className="space-y-6 sm:space-y-8">
          <Card className="p-4 sm:p-6">
            <div className="flex justify-between items-center gap-2 mb-4">
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Car className="text-red-500 shrink-0"/> {editingCarId ? 'Modifier la Voiture' : 'Ajouter une Voiture'}
              </h2>
              {editingCarId && (
                <button onClick={cancelEditCar} className="text-zinc-400 hover:text-white flex items-center gap-1 text-xs sm:text-sm font-bold bg-zinc-800 px-3 py-1.5 rounded-lg touch-manipulation">
                  <X size={16}/> Annuler
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <input placeholder="Numéro (ex: 42)" type="number" inputMode="numeric" className="bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newCar.carNumber} onChange={e => setNewCar({...newCar, carNumber: e.target.value})} />
              
              <div className="relative">
                <input list="existing-models" placeholder="Modèle de voiture" className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newCar.model} onChange={e => setNewCar({...newCar, model: e.target.value})} />
                <datalist id="existing-models">
                  {uniqueModels.map(m => <option key={m} value={m} />)}
                </datalist>
              </div>

              <input placeholder="Catégorie (ex: GT3, PRO-AM)" className="bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none md:col-span-2" value={newCar.category} onChange={e => setNewCar({...newCar, category: e.target.value})} />
              
              <div className="bg-black border border-zinc-800 p-3.5 rounded-lg flex flex-col gap-2">
                <label className="text-xs text-zinc-400 font-bold uppercase">Photo de la Voiture</label>
                <input type="file" accept="image/*" onChange={(e) => handlePhotoSelect(e, 'carPhoto')} className="text-xs sm:text-sm file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs sm:file:text-sm file:font-bold file:bg-red-600 file:text-white hover:file:bg-red-700 cursor-pointer" />
                {newCar.carPhoto && (
                  <div className="flex flex-col gap-2.5 mt-2">
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-zinc-500 font-bold w-4">X:</label>
                      <input type="range" min="0" max="100" className="flex-1 accent-red-600 h-6" value={newCar.carImgPosX ?? 50} onChange={e => setNewCar({...newCar, carImgPosX: e.target.value})} />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-zinc-500 font-bold w-4">Y:</label>
                      <input type="range" min="0" max="100" className="flex-1 accent-red-600 h-6" value={newCar.carImgPosY ?? 50} onChange={e => setNewCar({...newCar, carImgPosY: e.target.value})} />
                    </div>
                    <select className="w-full bg-zinc-900 text-xs sm:text-sm p-2.5 rounded-lg text-white border border-zinc-700 focus:border-red-500" value={newCar.carImgFit} onChange={e => setNewCar({...newCar, carImgFit: e.target.value})}>
                      <option value="cover">Remplir (Couper les bords)</option>
                      <option value="contain">Ajuster (Voir en entier)</option>
                    </select>
                  </div>
                )}
              </div>

              {[1, 2, 3].map(num => {
                const sfx = num === 1 ? '' : num;
                return (
                  <div key={num} className="bg-black border border-zinc-800 p-3.5 rounded-lg flex flex-col gap-2">
                    <label className="text-xs text-zinc-400 font-bold uppercase text-red-500">Pilote {num} {num > 1 ? '(Optionnel)' : ''}</label>
                    <input placeholder={`Nom du Pilote ${num}`} className="w-full bg-zinc-900 border border-zinc-700 p-3 rounded-lg focus:border-red-500 focus:outline-none mb-1 text-sm sm:text-base font-bold" value={newCar[`driverName${sfx}`] || ''} onChange={e => setNewCar({...newCar, [`driverName${sfx}`]: e.target.value})} />
                    
                    <label className="text-xs text-zinc-400 font-bold uppercase mt-1">Photo du Pilote {num}</label>
                    <input type="file" accept="image/*" onChange={(e) => handlePhotoSelect(e, `driverPhoto${sfx}`)} className="text-xs sm:text-sm file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-zinc-800 file:text-white hover:file:bg-zinc-700 cursor-pointer" />
                    
                    {newCar[`driverPhoto${sfx}`] && (
                      <div className="flex flex-col gap-2.5 mt-2">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-zinc-500 font-bold w-4">X:</label>
                          <input type="range" min="0" max="100" className="flex-1 accent-red-600 h-6" value={newCar[`driverImgPosX${sfx}`] ?? 50} onChange={e => setNewCar({...newCar, [`driverImgPosX${sfx}`]: e.target.value})} />
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-zinc-500 font-bold w-4">Y:</label>
                          <input type="range" min="0" max="100" className="flex-1 accent-red-600 h-6" value={newCar[`driverImgPosY${sfx}`] ?? 50} onChange={e => setNewCar({...newCar, [`driverImgPosY${sfx}`]: e.target.value})} />
                        </div>
                        <select className="w-full bg-zinc-900 text-xs sm:text-sm p-2.5 rounded-lg text-white border border-zinc-700 focus:border-red-500" value={newCar[`driverImgFit${sfx}`] || 'cover'} onChange={e => setNewCar({...newCar, [`driverImgFit${sfx}`]: e.target.value})}>
                          <option value="cover">Remplir (Couper les bords)</option>
                          <option value="contain">Ajuster (Voir en entier)</option>
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 border-t border-zinc-800 pt-5">
              <h3 className="text-xs sm:text-sm font-bold text-zinc-400 uppercase mb-3 text-center">Aperçu de la disposition (Format TV)</h3>
              <div className="bg-zinc-950 rounded-xl overflow-hidden border border-zinc-800 w-full max-w-md mx-auto shadow-2xl">
                <div className="flex bg-zinc-900 border-b border-zinc-800">
                  <div className="px-4 sm:px-6 py-2 flex items-center justify-center transform -skew-x-12 -ml-2 border-r-4 border-black shadow-lg z-10" style={{ backgroundColor: settings?.themeColor || '#dc2626' }}>
                    <span className="text-2xl sm:text-3xl font-black italic transform skew-x-12 text-white ml-2">#{newCar.carNumber || '00'}</span>
                  </div>
                  <div className="flex-1 px-3 sm:px-4 py-2 flex flex-col justify-center overflow-hidden">
                    <span className={`font-black uppercase tracking-wider text-white leading-tight line-clamp-3 break-words ${[newCar.driverName, newCar.driverName2, newCar.driverName3].filter(Boolean).length === 3 ? 'text-xs' : [newCar.driverName, newCar.driverName2, newCar.driverName3].filter(Boolean).length === 2 ? 'text-sm' : 'text-lg sm:text-xl'}`}>
                      {[newCar.driverName, newCar.driverName2, newCar.driverName3].filter(Boolean).join(' / ') || 'PILOTE(S)'}
                    </span>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-xs font-black italic uppercase tracking-widest" style={{ color: settings?.themeColor || '#dc2626' }}>Aperçu</span>
                      {(newCar.model || newCar.category) && (
                        <span className="text-xs font-black italic uppercase tracking-widest text-zinc-400 truncate ml-2">
                          {[newCar.model, newCar.category].filter(Boolean).join(' - ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex h-40 sm:h-48 relative bg-black">
                  <div className="w-1/2 h-full border-r-4 border-zinc-900 relative overflow-hidden bg-zinc-900">
                     {newCar.carPhoto ? (
                       <img src={newCar.carPhoto} alt="Car" className="w-full h-full" style={{ objectPosition: `${newCar.carImgPosX ?? 50}% ${newCar.carImgPosY ?? 50}%`, objectFit: newCar.carImgFit }} />
                     ) : (
                       <div className="w-full h-full flex items-center justify-center text-zinc-800"><Car size={36}/></div>
                     )}
                     <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                  </div>
                  
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-zinc-950 text-white font-black flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.8)] border-4 rounded-lg pointer-events-none" style={{ width: '56px', height: '56px', fontSize: '26px', borderColor: settings?.themeColor || '#dc2626', fontStyle: 'normal' }}>
                    P1
                  </div>

                  <div className="w-1/2 h-full flex relative overflow-hidden bg-zinc-900">
                     {[
                       { photo: newCar.driverPhoto, x: newCar.driverImgPosX, y: newCar.driverImgPosY, fit: newCar.driverImgFit },
                       newCar.driverName2 || newCar.driverPhoto2 ? { photo: newCar.driverPhoto2, x: newCar.driverImgPosX2, y: newCar.driverImgPosY2, fit: newCar.driverImgFit2 } : null,
                       newCar.driverName3 || newCar.driverPhoto3 ? { photo: newCar.driverPhoto3, x: newCar.driverImgPosX3, y: newCar.driverImgPosY3, fit: newCar.driverImgFit3 } : null,
                     ].filter(Boolean).map((d, i) => (
                       <div key={i} className="flex-1 h-full relative border-l border-zinc-950">
                         {d.photo ? (
                           <img src={d.photo} alt={`Driver ${i+1}`} className="w-full h-full" style={{ objectPosition: `${d.x ?? 50}% ${d.y ?? 50}%`, objectFit: d.fit || 'cover' }} />
                         ) : (
                           <div className="w-full h-full flex items-center justify-center text-zinc-800"><User size={36}/></div>
                         )}
                         <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                       </div>
                     ))}
                  </div>
                </div>
              </div>
            </div>

            <Button className="mt-6 w-full py-3.5 text-sm sm:text-base min-h-[48px]" onClick={handleSaveCar}>
              {editingCarId ? <><Save size={20}/> ENREGISTRER LES MODIFICATIONS</> : <><Plus size={20}/> ENREGISTRER DANS LE PARC</>}
            </Button>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {cars.map(car => (
              <Card key={car.id} className="p-4 flex flex-col justify-between border-l-4 border-l-red-600 gap-3">
                <div className="flex justify-between items-center gap-2">
                  <div className="flex gap-3 sm:gap-4 items-center min-w-0">
                    <div className="bg-red-600 text-white font-black italic text-lg sm:text-xl px-3 py-1 rounded transform -skew-x-12 shrink-0">#{car.carNumber}</div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm sm:text-base truncate">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                      <div className="text-xs sm:text-sm text-zinc-400 truncate">{car.model} {car.category ? `- ${car.category}` : ''}</div>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => handleEditCar(car)} className="text-blue-500 hover:text-blue-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Edit2 size={18}/></button>
                    <button onClick={() => setDeleteConfirmId(car.id)} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Trash2 size={18}/></button>
                  </div>
                </div>
                <div className="flex items-center gap-2 border-t border-zinc-800 pt-2.5">
                   <span className="text-[11px] font-bold text-zinc-500 uppercase shrink-0">Lien NFC:</span>
                   <input type="text" readOnly value={getNFCLink(car.id)} className="flex-1 min-w-0 bg-black border border-zinc-800 text-[11px] p-2 rounded-lg text-zinc-400" />
                   <button onClick={() => navigator.clipboard.writeText(getNFCLink(car.id))} className="bg-zinc-800 text-white text-xs font-bold px-3 py-2 rounded-lg hover:bg-zinc-700 active:bg-zinc-600 touch-manipulation shrink-0">COPIER</button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schedules' && (
        <div className="space-y-6 sm:space-y-8">
          <Card className="p-4 sm:p-6 border-t-4 border-t-red-600">
            <div className="flex justify-between items-center gap-2 mb-4">
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Clock className="text-red-500 shrink-0"/> {editingScheduleId ? 'Modifier la Session' : 'Programmer une Session'}
              </h2>
              {editingScheduleId && (
                <button onClick={cancelEditSchedule} className="text-zinc-400 hover:text-white flex items-center gap-1 text-xs sm:text-sm font-bold bg-zinc-800 px-3 py-1.5 rounded-lg touch-manipulation">
                  <X size={16}/> Annuler
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <select className="bg-black border border-zinc-800 p-3 rounded-lg text-base text-white focus:border-red-500 focus:outline-none" value={newSchedule.carId} onChange={e => setNewSchedule({...newSchedule, carId: e.target.value})}>
                <option value="">Sélectionner une voiture</option>
                {cars.map(c => <option key={c.id} value={c.id}>#{c.carNumber} - {[c.driverName, c.driverName2, c.driverName3].filter(Boolean).join(' / ')}</option>)}
              </select>
              <select className="bg-black border border-zinc-800 p-3 rounded-lg text-base text-white focus:border-red-500 focus:outline-none" value={newSchedule.sessionName} onChange={e => setNewSchedule({...newSchedule, sessionName: e.target.value})}>
                <option value="">Sélectionner une session</option>
                {sessionNames.map((name, i) => <option key={i} value={name}>{name}</option>)}
                {newSchedule.sessionName && !sessionNames.includes(newSchedule.sessionName) && (
                  <option value={newSchedule.sessionName}>{newSchedule.sessionName}</option>
                )}
              </select>
              
              <div className="flex flex-col gap-1">
                <label className="text-xs sm:text-sm text-zinc-400">Heure Pré-grille</label>
                <input type="datetime-local" className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newSchedule.preGridTime} onChange={e => setNewSchedule({...newSchedule, preGridTime: e.target.value})} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs sm:text-sm text-zinc-400">Heure de Piste</label>
                <input type="datetime-local" className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newSchedule.trackTime} onChange={e => setNewSchedule({...newSchedule, trackTime: e.target.value})} />
              </div>
              
              <div className="flex flex-col gap-1 md:col-span-2">
                <label className="text-xs sm:text-sm text-zinc-400">Position sur la grille</label>
                <input placeholder="Ex: P1, 3, Pole..." className="bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none w-full md:w-1/2" value={newSchedule.gridPosition || ''} onChange={e => setNewSchedule({...newSchedule, gridPosition: e.target.value})} />
              </div>

              <div className="md:col-span-2 flex items-center gap-3 bg-zinc-950 p-3.5 sm:p-4 rounded-lg border border-zinc-800">
                <input 
                  type="checkbox" 
                  id="displayOnTV" 
                  checked={newSchedule.displayOnTV !== false} 
                  onChange={e => setNewSchedule({...newSchedule, displayOnTV: e.target.checked})}
                  className="w-5 h-5 accent-red-600 shrink-0"
                />
                <label htmlFor="displayOnTV" className="font-bold text-sm sm:text-base cursor-pointer select-none">Afficher cette session sur les Écrans TV</label>
              </div>
            </div>
            <Button className="mt-6 w-full py-3.5 text-sm sm:text-base min-h-[48px]" onClick={handleSaveSchedule}>
              {editingScheduleId ? <><Save size={20}/> ENREGISTRER LES MODIFICATIONS</> : <><Plus size={20}/> AJOUTER AU PLANNING</>}
            </Button>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {schedules.map(schedule => {
              const car = cars.find(c => c.id === schedule.carId);
              return (
                <Card key={schedule.id} className={`p-4 flex justify-between items-center gap-2 transition-all ${schedule.displayOnTV === false ? 'opacity-50' : 'border-l-4 border-l-red-600'}`}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-black text-base sm:text-lg text-red-500 uppercase tracking-wider">{schedule.sessionName}</div>
                      {schedule.displayOnTV === false && <span className="bg-zinc-800 text-zinc-400 text-[11px] px-2 py-0.5 rounded font-bold">MASQUÉ TV</span>}
                    </div>
                    {car && <div className="text-xs sm:text-sm font-bold mt-1 truncate">Voiture #{car.carNumber} - {[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>}
                    <div className="text-xs text-zinc-400 mt-1">Pré-grille: {schedule.preGridTime ? new Date(schedule.preGridTime).toLocaleString() : 'Non défini'}</div>
                    {schedule.gridPosition && <div className="text-xs text-zinc-400 mt-1">Grille: <span className="font-bold text-white">{schedule.gridPosition}</span></div>}
                  </div>
                  
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => updateSchedule(schedule.id, { displayOnTV: schedule.displayOnTV === false ? true : false })} className={`p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation ${schedule.displayOnTV === false ? 'text-zinc-500 hover:text-white' : 'text-green-500 hover:text-green-400'}`}>
                      {schedule.displayOnTV === false ? <EyeOff size={18}/> : <Eye size={18}/>}
                    </button>
                    <button onClick={() => handleEditSchedule(schedule)} className="text-blue-500 hover:text-blue-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Edit2 size={18}/></button>
                    <button onClick={() => deleteSchedule(schedule.id)} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Trash2 size={18}/></button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'mechanics' && (
        <div className="space-y-6 sm:space-y-8">
          <Card className="p-4 sm:p-6">
            <div className="flex justify-between items-center gap-2 mb-4">
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Wrench className="text-red-500 shrink-0"/> {editingMechanicId ? 'Modifier un Mécanicien' : 'Ajouter un Mécanicien'}
              </h2>
              {editingMechanicId && (
                <button onClick={cancelEditMechanic} className="text-zinc-400 hover:text-white flex items-center gap-1 text-xs sm:text-sm font-bold bg-zinc-800 px-3 py-1.5 rounded-lg touch-manipulation">
                  <X size={16}/> Annuler
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <input placeholder="Nom du mécanicien" className="bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newMechanic.name} onChange={e => setNewMechanic({...newMechanic, name: e.target.value})} />
              <input placeholder="Code PIN (4 chiffres, ex: 1234)" type="text" inputMode="numeric" maxLength={4} className="bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none" value={newMechanic.pin} onChange={e => setNewMechanic({...newMechanic, pin: e.target.value.replace(/\D/g, '')})} />
              
              <div className="md:col-span-2 mt-2">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Voitures Attitrées (Laisser vide pour accès total)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {cars.map(car => {
                    const isChecked = newMechanic.assignedCars?.includes(car.id);
                    return (
                      <label key={car.id} className={`flex items-center gap-2.5 p-3 rounded-lg cursor-pointer border-2 transition-all touch-manipulation ${isChecked ? 'bg-red-900/30 border-red-500 text-white shadow-md' : 'bg-black border-zinc-800 text-zinc-400 hover:border-zinc-600'}`}>
                        <input type="checkbox" className="hidden" checked={isChecked} onChange={(e) => {
                            let newCars = [...(newMechanic.assignedCars || [])];
                            if (e.target.checked) newCars.push(car.id);
                            else newCars = newCars.filter(id => id !== car.id);
                            setNewMechanic({...newMechanic, assignedCars: newCars});
                          }}
                        />
                        <div className={`w-5 h-5 rounded border flex items-center justify-center flex-shrink-0 ${isChecked ? 'bg-red-600 border-red-500' : 'border-zinc-500'}`}>
                          {isChecked && <div className="w-2.5 h-2.5 bg-white rounded-sm" />}
                        </div>
                        <div className="flex flex-col overflow-hidden">
                          <span className="font-black italic text-sm">#{car.carNumber}</span>
                          <span className="text-xs truncate">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join('/')}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
            <Button className="mt-6 w-full py-3.5 text-sm sm:text-base min-h-[48px]" onClick={handleSaveMechanic}>
              {editingMechanicId ? <><Save size={20}/> ENREGISTRER LES MODIFICATIONS</> : <><Plus size={20}/> ENREGISTRER LE MÉCANICIEN</>}
            </Button>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {mechanics.map(mechanic => (
              <Card key={mechanic.id} className="p-4 flex justify-between items-center gap-2 border-l-4 border-zinc-700">
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-base sm:text-lg truncate">{mechanic.name}</span>
                  <span className="text-xs text-zinc-500 font-mono">PIN: {mechanic.pin}</span>
                  {mechanic.assignedCars && mechanic.assignedCars.length > 0 ? (
                    <span className="text-xs font-bold text-red-500 mt-1">
                      {mechanic.assignedCars.length} voiture(s) attitrée(s)
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-zinc-400 mt-1">Toutes les voitures</span>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => handleEditMechanic(mechanic)} className="text-blue-500 hover:text-blue-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Edit2 size={18}/></button>
                  <button onClick={() => deleteMechanic(mechanic.id)} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-950 rounded-lg border border-zinc-800 touch-manipulation"><Trash2 size={18}/></button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6 sm:space-y-8">
          <Card className="p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold mb-4 flex items-center gap-2"><Lock className="text-red-500 shrink-0"/> Sécurité & Kiosque TV</h2>
            <div className="grid grid-cols-1 gap-4 sm:gap-6">
              
              <div className="bg-black p-3.5 sm:p-4 rounded-xl border border-zinc-800">
                 <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Code PIN(s) Administrateur (Optionnel)</label>
                 <textarea 
                    className="w-full bg-zinc-900 border border-zinc-700 p-3 rounded-lg focus:border-red-500 focus:outline-none text-white text-base tracking-widest font-mono" 
                    placeholder="Saisissez un PIN par ligne (ex: 1234)..."
                    defaultValue={settings?.admins ? settings.admins.join('\n') : ''}
                    onBlur={(e) => updateSettings({ admins: e.target.value.split('\n').map(p=>p.trim()).filter(p=>p!=='') })}
                 />
                 <p className="text-xs text-zinc-500 mt-2">Si rempli, l'accès à ce menu d'administration ainsi que la suppression de voitures exigeront ce code.</p>
              </div>

              <div className="bg-black p-3.5 sm:p-4 rounded-xl border border-zinc-800">
                 <label className="block text-xs sm:text-sm font-bold text-blue-500 mb-2">Lien Mode Kiosque TV (Affichage sans menu)</label>
                 <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input type="text" readOnly value={getKioskLink()} className="flex-1 min-w-0 bg-zinc-900 border border-zinc-700 text-xs sm:text-sm p-3 rounded-lg text-zinc-400 font-mono" />
                    <button onClick={() => navigator.clipboard.writeText(getKioskLink())} className="bg-zinc-800 text-white text-xs sm:text-sm font-bold px-4 py-3 rounded-lg hover:bg-zinc-700 active:bg-zinc-600 touch-manipulation shrink-0">COPIER</button>
                 </div>
                 <p className="text-xs text-zinc-500 mt-2 leading-relaxed">Ouvrez ce lien sur l'écran TV. Le navigateur de la TV mémorisera ce mode de façon permanente. Si besoin de débloquer, <a href="#" onClick={(e) => {e.preventDefault(); localStorage.removeItem('kiosk_mode'); window.location.reload();}} className="text-red-400 underline cursor-pointer">cliquez ici pour désactiver le mode Kiosque</a>.</p>
              </div>

            </div>
          </Card>

          <Card className="p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold mb-4 flex items-center gap-2"><Settings className="text-red-500 shrink-0"/> Personnalisation Écran TV</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Titre Principal (ex: SM RACING)</label>
                <input className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none font-bold" defaultValue={settings?.tvTitle || ''} onBlur={e => updateSettings({ tvTitle: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Sous-titre (ex: LIVE MONITORING)</label>
                <input className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none font-bold" defaultValue={settings?.tvSubtitle || ''} onBlur={e => updateSettings({ tvSubtitle: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Couleur d'Accentuation</label>
                <select className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none font-bold" value={settings?.themeColor || '#dc2626'} onChange={e => updateSettings({ themeColor: e.target.value })}>
                  <option value="#dc2626">Rouge Racing</option>
                  <option value="#2563eb">Bleu Écurie</option>
                  <option value="#16a34a">Vert Compétition</option>
                  <option value="#eab308">Jaune Vitesse</option>
                  <option value="#9333ea">Violet Intense</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Typographie Écran TV</label>
                <select className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none font-bold" value={settings?.tvFont || "'Inter', sans-serif"} onChange={e => updateSettings({ tvFont: e.target.value })}>
                  <option value="'Inter', sans-serif">Inter (Moderne & Lisible)</option>
                  <option value="'Oswald', sans-serif">Oswald (Étroit & Sportif)</option>
                  <option value="'Teko', sans-serif">Teko (Très étroit, Extrême Racing)</option>
                  <option value="'Rajdhani', sans-serif">Rajdhani (Techno/Futuriste)</option>
                  <option value="'Montserrat', sans-serif">Montserrat (Large & Rond)</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Style d'Arrière-plan</label>
                <select className="w-full bg-black border border-zinc-800 p-3 rounded-lg text-base focus:border-red-500 focus:outline-none font-bold" value={settings?.bgStyle || 'carbon'} onChange={e => updateSettings({ bgStyle: e.target.value })}>
                  <option value="carbon">Fibre de Carbone</option>
                  <option value="clean">Noir Uni (Clean)</option>
                </select>
              </div>

              <div className="md:col-span-2 mt-3 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Logo du Team</label>
                <div className="flex flex-wrap gap-3 sm:gap-4 items-center bg-black p-3.5 sm:p-4 rounded-lg border border-zinc-800">
                  {settings?.teamLogo && <img src={settings.teamLogo} alt="Team" className="h-14 sm:h-16 object-contain bg-zinc-900 rounded p-1" />}
                  <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
                    <input type="file" accept="image/*" onChange={(e) => handleSettingPhotoSelect(e, 'teamLogo')} className="text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-zinc-800 file:text-white hover:file:bg-zinc-700 cursor-pointer" />
                    <select className="bg-zinc-900 border border-zinc-700 p-2.5 rounded-lg text-sm text-white focus:border-red-500 focus:outline-none" value={settings?.teamLogoPos || 'header-left'} onChange={e => updateSettings({ teamLogoPos: e.target.value })}>
                      <option value="header-left">En haut à gauche (à côté du titre)</option>
                      <option value="header-right">En haut à droite (à côté de l'horloge)</option>
                      <option value="bottom-left">En bas à gauche (Flottant)</option>
                      <option value="bottom-center">En bas au centre (Flottant)</option>
                      <option value="bottom-right">En bas à droite (Flottant)</option>
                    </select>
                  </div>
                  {settings?.teamLogo && <button onClick={() => updateSettings({teamLogo: null})} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-900 rounded-lg border border-zinc-800 touch-manipulation"><Trash2 size={18}/></button>}
                </div>
              </div>

              <div className="md:col-span-2 mt-2 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Image d'attente TV (Veille)</label>
                <div className="flex flex-wrap gap-3 sm:gap-4 items-center bg-black p-3.5 sm:p-4 rounded-lg border border-zinc-800">
                  {settings?.idlePhoto && <img src={settings.idlePhoto} alt="Idle" className="h-20 sm:h-24 object-contain bg-zinc-900 rounded p-1" />}
                  <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
                    <input type="file" accept="image/*" onChange={(e) => handleSettingPhotoSelect(e, 'idlePhoto')} className="text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-bold file:bg-zinc-800 file:text-white hover:file:bg-zinc-700 cursor-pointer" />
                  </div>
                  {settings?.idlePhoto && <button onClick={() => updateSettings({idlePhoto: null})} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-900 rounded-lg border border-zinc-800 touch-manipulation"><Trash2 size={18}/></button>}
                </div>
              </div>

              <div className="md:col-span-2 mt-2 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Bandeau Sponsors</label>
                <div className="space-y-2 mb-3">
                  {(settings?.sponsors || []).map(sponsor => (
                    <div key={sponsor.id} className="flex gap-3 items-center bg-black p-3 rounded-lg border border-zinc-800">
                      <img src={sponsor.image} alt="Sponsor" className="h-14 sm:h-16 object-contain bg-zinc-900 rounded px-2" />
                      <button onClick={() => deleteSponsor(sponsor.id)} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-900 rounded-lg border border-zinc-800 ml-auto touch-manipulation"><Trash2 size={18}/></button>
                    </div>
                  ))}
                </div>
                <div className="bg-black p-4 rounded-lg border border-zinc-800 border-dashed flex items-center justify-center hover:bg-zinc-900 transition-colors">
                  <label className="cursor-pointer text-zinc-400 font-bold text-xs sm:text-sm flex items-center gap-2 hover:text-white w-full h-full justify-center py-1 touch-manipulation">
                    <Plus size={20}/> AJOUTER UN SPONSOR
                    <input type="file" accept="image/*" onChange={handleAddSponsor} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="md:col-span-2 mt-2 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Personnalisation Checklist</label>
                <div className="space-y-2.5">
                  {checklistPoints.map((point, idx) => (
                     <div key={idx} className="flex flex-col md:flex-row gap-2 items-stretch md:items-center bg-black p-3 rounded-lg border border-zinc-800">
                        <div className="flex items-center gap-2 w-full md:flex-1">
                          <select
                            value={idx}
                            onChange={(e) => moveChecklistPointTo(idx, Number(e.target.value))}
                            className="text-xs font-black italic text-red-500 bg-zinc-900 border border-zinc-700 px-2 py-2.5 rounded-lg cursor-pointer focus:border-red-500 focus:outline-none shrink-0"
                            title="Choisir directement la position"
                          >
                            {checklistPoints.map((_, posIdx) => (
                              <option key={posIdx} value={posIdx}>#{posIdx + 1}</option>
                            ))}
                          </select>
                          <input value={point.label} onChange={(e) => { const newChecklist = [...checklistPoints]; newChecklist[idx] = { ...newChecklist[idx], label: e.target.value }; updateSettings({ checklist: newChecklist }); }} className="flex-1 min-w-0 bg-zinc-900 border border-zinc-700 p-2.5 rounded-lg text-white text-sm focus:border-red-500 focus:outline-none" placeholder="Nom du contrôle" />
                        </div>
                        <div className="flex w-full md:w-auto gap-1.5 items-center">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveChecklistPointTo(idx, idx - 1)}
                              className={`p-2.5 rounded-lg border transition-colors touch-manipulation ${idx === 0 ? 'bg-zinc-950 border-zinc-900 text-zinc-700 cursor-not-allowed' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white hover:border-red-500'}`}
                              title="Monter d'un cran"
                            >
                              <ArrowUp size={18} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === checklistPoints.length - 1}
                              onClick={() => moveChecklistPointTo(idx, idx + 1)}
                              className={`p-2.5 rounded-lg border transition-colors touch-manipulation ${idx === checklistPoints.length - 1 ? 'bg-zinc-950 border-zinc-900 text-zinc-700 cursor-not-allowed' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white hover:border-red-500'}`}
                              title="Descendre d'un cran"
                            >
                              <ArrowDown size={18} />
                            </button>
                            <select value={point.type || 'binary'} onChange={(e) => { const newChecklist = [...checklistPoints]; newChecklist[idx] = { ...newChecklist[idx], type: e.target.value }; updateSettings({ checklist: newChecklist }); }} className="bg-zinc-900 border border-zinc-700 p-2.5 rounded-lg text-white text-xs sm:text-sm focus:border-red-500 focus:outline-none flex-1 min-w-0 md:w-48">
                              <option value="binary">Conforme / Anomalie</option>
                              <option value="text">Champ Libre (Texte)</option>
                            </select>
                            <button onClick={() => { const newChecklist = checklistPoints.filter((_, i) => i !== idx); updateSettings({ checklist: newChecklist }); }} className="text-red-500 hover:text-red-400 p-2.5 bg-zinc-900 rounded-lg border border-zinc-700 touch-manipulation shrink-0" title="Supprimer"><Trash2 size={18}/></button>
                        </div>
                     </div>
                  ))}
                  <button onClick={() => { updateSettings({ checklist: [...checklistPoints, { label: 'Nouveau contrôle', type: 'binary' }] }); }} className="flex items-center gap-2 text-zinc-400 hover:text-white mt-2 font-bold text-xs sm:text-sm bg-zinc-900 border border-zinc-800 px-4 py-3.5 rounded-lg w-full justify-center transition-colors touch-manipulation">
                     <Plus size={18}/> AJOUTER UN POINT DE CONTRÔLE
                  </button>
                </div>
              </div>
              
              <div className="md:col-span-2 mt-2 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Champs Setup Perso (1 par ligne)</label>
                <textarea className="w-full bg-black border border-zinc-800 p-3 rounded-lg focus:border-red-500 focus:outline-none min-h-[100px] text-sm sm:text-base" defaultValue={customSetupFields.join('\n')} onBlur={e => updateSettings({ customSetupFields: e.target.value.split('\n').filter(line => line.trim() !== '') })} />
              </div>

              <div className="md:col-span-2 mt-2 border-t border-zinc-800 pt-5">
                <label className="block text-xs sm:text-sm font-bold text-red-500 mb-2">Noms Sessions (1 par ligne)</label>
                <textarea className="w-full bg-black border border-zinc-800 p-3 rounded-lg focus:border-red-500 focus:outline-none min-h-[100px] text-sm sm:text-base" defaultValue={sessionNames.join('\n')} onBlur={e => updateSettings({ sessionNames: e.target.value.split('\n').filter(line => line.trim() !== '') })} />
              </div>

            </div>
          </Card>
        </div>
      )}

      {cropRequest && (
        <ImageCropperModal
          src={cropRequest.src}
          onCrop={cropRequest.onCrop}
          onCancel={() => setCropRequest(null)}
        />
      )}
    </div>
  );
};

const ManagerView = ({ cars, updateCar }) => {
  const [selectedCarId, setSelectedCarId] = useState(null);
  const [observation, setObservation] = useState('');
  
  const selectedCar = cars.find(c => c.id === selectedCarId);
  const [localTargets, setLocalTargets] = useState({ coldFL: '', coldFR: '', coldRL: '', coldRR: '', hotFL: '', hotFR: '', hotRL: '', hotRR: '' });

  const handleSelectCar = (car) => {
    setSelectedCarId(car.id);
    setObservation(car.managerObservation || '');
    setLocalTargets(car.targetPressures || { coldFL: '', coldFR: '', coldRL: '', coldRR: '', hotFL: '', hotFR: '', hotRL: '', hotRR: '' });
  };

  const handleSaveObservation = () => {
    updateCar(selectedCarId, {
       managerObservation: observation,
       managerObservationRead: false
    });
    setSelectedCarId(null);
    setObservation('');
  };

  const handleSavePressures = () => {
    updateCar(selectedCarId, {
       targetPressures: localTargets
    });
    alert("Pressions cibles enregistrées !");
  };

  const handleClearObservation = () => {
    updateCar(selectedCarId, {
       managerObservation: '',
       managerObservationRead: true
    });
    setSelectedCarId(null);
    setObservation('');
  };

  if (selectedCar) {
    return (
      <div className="min-h-full bg-zinc-950 text-white p-3.5 sm:p-6 pb-28 max-w-3xl mx-auto relative z-10">
         <div className="flex justify-between items-center gap-3 mb-5 sm:mb-8 border-b border-zinc-800 pb-3 sm:pb-4">
            <h1 className="text-xl sm:text-3xl font-black italic text-blue-500 flex items-center gap-2 sm:gap-3">
              <MessageSquare className="w-6 h-6 sm:w-8 sm:h-8 shrink-0" /> TEAM MANAGER
            </h1>
            <button onClick={() => setSelectedCarId(null)} className="px-4 py-2.5 bg-zinc-800 active:bg-zinc-700 text-white rounded-lg font-bold text-xs sm:text-sm touch-manipulation shrink-0">
              ← Retour
            </button>
         </div>
         
         <Card className="p-4 sm:p-6 border-t-4 border-blue-500 mb-5 sm:mb-6">
           <div className="flex items-center gap-3 sm:gap-4 mb-5">
             <div className="text-2xl sm:text-3xl font-black text-white bg-blue-600 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded transform -skew-x-12 shrink-0">#{selectedCar.carNumber}</div>
             <div className="min-w-0">
               <div className="font-bold text-base sm:text-xl truncate">{[selectedCar.driverName, selectedCar.driverName2, selectedCar.driverName3].filter(Boolean).join(' / ')}</div>
               <div className="text-xs sm:text-sm text-zinc-400 truncate">{selectedCar.model}</div>
             </div>
           </div>

           <div className="mb-5">
             <label className="block text-xs sm:text-sm font-bold text-blue-400 mb-2 uppercase tracking-wider">Observations / Travaux à prévoir (Retour Pilote)</label>
             <textarea 
               className="w-full bg-black border border-zinc-700 rounded-lg p-3.5 sm:p-4 text-white focus:border-blue-500 focus:outline-none min-h-[150px] sm:min-h-[200px] text-base sm:text-lg"
               placeholder="Ex: J'ai fait un bac à sable au virage 4..."
               value={observation}
               onChange={(e) => setObservation(e.target.value)}
             />
           </div>

           <div className="flex gap-3 sm:gap-4 flex-col sm:flex-row">
             <Button className="flex-1 py-4 bg-blue-600 hover:bg-blue-500 text-sm sm:text-lg shadow-[0_0_20px_rgba(37,99,235,0.4)] min-h-[52px]" onClick={handleSaveObservation}>
               ENVOYER L'ALERTE AUX MÉCANICIENS
             </Button>
             {selectedCar.managerObservation && (
               <button onClick={handleClearObservation} className="w-full sm:w-auto px-5 py-4 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-600 text-white rounded-lg font-black italic text-sm tracking-wider transition-colors border border-zinc-700 touch-manipulation">
                 EFFACER L'ALERTE
               </button>
             )}
           </div>
         </Card>

         <Card className="p-4 sm:p-6 border-t-4 border-orange-500">
           <h2 className="text-base sm:text-xl font-bold text-orange-400 mb-4 uppercase tracking-wider">Cibles de Pressions (Pour le Mécanicien)</h2>
           <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div>
                <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Cible Froid AVG</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.coldFL} onChange={e=>setLocalTargets({...localTargets, coldFL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Cible Froid AVD</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.coldFR} onChange={e=>setLocalTargets({...localTargets, coldFR: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Cible Froid ARG</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.coldRL} onChange={e=>setLocalTargets({...localTargets, coldRL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 uppercase font-bold mb-1">Cible Froid ARD</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.coldRR} onChange={e=>setLocalTargets({...localTargets, coldRR: e.target.value})} />
              </div>

              <div>
                <label className="block text-[11px] text-orange-400 uppercase font-bold mb-1">Cible Chaud AVG</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.hotFL} onChange={e=>setLocalTargets({...localTargets, hotFL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-orange-400 uppercase font-bold mb-1">Cible Chaud AVD</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.hotFR} onChange={e=>setLocalTargets({...localTargets, hotFR: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-orange-400 uppercase font-bold mb-1">Cible Chaud ARG</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.hotRL} onChange={e=>setLocalTargets({...localTargets, hotRL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[11px] text-orange-400 uppercase font-bold mb-1">Cible Chaud ARD</label>
                <input type="text" inputMode="decimal" className="w-full bg-black border border-zinc-700 rounded-lg p-3 text-base text-white focus:border-orange-500 focus:outline-none" value={localTargets.hotRR} onChange={e=>setLocalTargets({...localTargets, hotRR: e.target.value})} />
              </div>
           </div>
           <Button className="mt-5 w-full py-3.5 text-sm sm:text-base bg-orange-600 hover:bg-orange-500 min-h-[48px]" onClick={handleSavePressures}>SAUVEGARDER LES CIBLES</Button>
         </Card>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-zinc-950 text-white p-3.5 sm:p-6 pb-28 max-w-4xl mx-auto relative z-10">
      <div className="flex items-center gap-3 mb-5 sm:mb-8 border-b border-zinc-800 pb-3 sm:pb-4">
        <MessageSquare className="w-7 h-7 sm:w-8 sm:h-8 text-blue-500 shrink-0" />
        <h1 className="text-2xl sm:text-3xl font-black italic text-blue-500">TEAM MANAGER</h1>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        {cars.map(car => (
          <Card key={car.id} className="p-4 flex justify-between items-center gap-3 cursor-pointer hover:border-blue-500 active:bg-zinc-800 transition-colors touch-manipulation" onClick={() => handleSelectCar(car)}>
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="bg-zinc-800 text-white font-black italic text-xl sm:text-2xl px-3.5 sm:px-4 py-1.5 sm:py-2 rounded transform -skew-x-12 shrink-0">#{car.carNumber}</div>
              <div className="min-w-0">
                <div className="font-bold text-base sm:text-lg truncate">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                <div className="text-xs sm:text-sm text-zinc-400 truncate">{car.model}</div>
              </div>
            </div>
            {car.managerObservation && (
              <div className={`px-2.5 py-1 rounded font-bold text-[11px] sm:text-xs uppercase tracking-wider shrink-0 ${car.managerObservationRead ? 'bg-green-900/50 text-green-400 border border-green-800' : 'bg-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.5)] animate-pulse'}`}>
                {car.managerObservationRead ? 'Consigne Lue' : 'En attente'}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
};

// --- MAIN APP COMPONENT ---

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('tv'); 
  const [cars, setCars] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const [authMechanic, setAuthMechanic] = useState(null);

  const [isKioskMode, setIsKioskMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const paramKiosk = new URLSearchParams(window.location.search).get('kiosk') === 'true';
    try {
      if (paramKiosk) {
        localStorage.setItem('kiosk_mode', 'true');
        return true;
      }
      return localStorage.getItem('kiosk_mode') === 'true';
    } catch {
      return paramKiosk;
    }
  });

  useEffect(() => {
    const paramKiosk = new URLSearchParams(window.location.search).get('kiosk') === 'true';
    if (paramKiosk) {
      setIsKioskMode(true);
      setActiveTab('tv');
      try {
        localStorage.setItem('kiosk_mode', 'true');
      } catch {
        // Ignorer si le stockage local est bloqué sur le navigateur TV
      }
    }
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const customToken = import.meta.env.VITE_INITIAL_AUTH_TOKEN;
        if (customToken) {
          const userCredential = await signInWithCustomToken(auth, customToken);
          setUser(userCredential.user);
        } else {
          const userCredential = await signInAnonymously(auth);
          setUser(userCredential.user);
        }
      } catch (error) {
        console.error("Auth error:", error);
      } finally {
        setLoading(false);
      }
    };
    initAuth();
  }, []);

  useEffect(() => {
    if (!user || !db) return;

    const carsRef = collection(db, 'artifacts', appId, 'public', 'data', 'cars');
    const schedulesRef = collection(db, 'artifacts', appId, 'public', 'data', 'schedules');
    const mechanicsRef = collection(db, 'artifacts', appId, 'public', 'data', 'mechanics');
    const settingsRef = doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global');

    const unsubCars = onSnapshot(carsRef, (snap) => {
      setCars(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, err => console.error(err));

    const unsubSchedules = onSnapshot(schedulesRef, (snap) => {
      setSchedules(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => {
         const timeA = a.preGridTime ? new Date(a.preGridTime).getTime() : (a.trackTime ? new Date(a.trackTime).getTime() : (a.createdAt || 0));
         const timeB = b.preGridTime ? new Date(b.preGridTime).getTime() : (b.trackTime ? new Date(b.trackTime).getTime() : (b.createdAt || 0));
         return timeA - timeB;
      }));
    }, err => console.error(err));

    const unsubMechanics = onSnapshot(mechanicsRef, (snap) => {
      setMechanics(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, err => console.error(err));

    const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
      if(docSnap.exists()) setSettings(docSnap.data());
    }, err => console.error(err));

    return () => { unsubCars(); unsubSchedules(); unsubMechanics(); unsubSettings(); };
  }, [user]);

  const customSetupFields = settings.customSetupFields || DEFAULT_SETUP_FIELDS;
  
  const rawChecklist = settings.checklist && Array.isArray(settings.checklist) && settings.checklist.length > 0 ? settings.checklist : DEFAULT_CHECKLIST;
  const checklistPoints = rawChecklist.map(p => typeof p === 'string' ? { label: p, type: 'binary' } : p);
  
  const sessionNames = settings.sessionNames && Array.isArray(settings.sessionNames) && settings.sessionNames.length > 0 ? settings.sessionNames : DEFAULT_SESSION_NAMES;

  const addCar = async (carData) => { await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'cars'), carData); };
  const deleteCar = async (id) => { await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'cars', id)); };
  const updateCar = async (id, data) => { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'cars', id), data); };
  
  const addSchedule = async (scheduleData) => {
    const docRef = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'schedules'), {
      ...scheduleData, techStatus: 'red', checklist: Array(checklistPoints.length).fill('pending'), createdAt: Date.now()
    });
    return docRef.id;
  };
  const deleteSchedule = async (id) => { await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'schedules', id)); };
  const updateSchedule = async (id, data) => { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'schedules', id), data); };
  
  const addMechanic = async (data) => { await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'mechanics'), data); };
  const deleteMechanic = async (id) => { await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'mechanics', id)); };
  const updateMechanic = async (id, data) => { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'mechanics', id), data); };
  const updateSettings = async (newData) => { await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'global'), newData, { merge: true }); };

  if (loading) return <div className="min-h-[100dvh] bg-black text-red-600 flex items-center justify-center font-black italic text-3xl sm:text-4xl animate-pulse">SM RACING...</div>;

  return (
    <div className="font-sans selection:bg-red-600 selection:text-white bg-black h-[100dvh] w-screen max-w-full text-white flex flex-col overflow-hidden">
      <div className={`flex-1 relative min-h-0 ${activeTab === 'tv' ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden overscroll-contain'}`}>
        {activeTab === 'tv' && <TVMonitorView cars={cars} schedules={schedules} settings={settings} checklistPoints={checklistPoints} authMechanic={authMechanic} isKioskMode={isKioskMode} />}
        {activeTab === 'mechanic' && <MechanicView cars={cars} schedules={schedules} mechanics={mechanics} updateSchedule={updateSchedule} addSchedule={addSchedule} updateCar={updateCar} checklistPoints={checklistPoints} customSetupFields={customSetupFields} authMechanic={authMechanic} setAuthMechanic={setAuthMechanic} settings={settings} />}
        {activeTab === 'manager' && <ManagerView cars={cars} updateCar={updateCar} />}
        {activeTab === 'admin' && <AdminView cars={cars} schedules={schedules} mechanics={mechanics} settings={settings} addCar={addCar} deleteCar={deleteCar} updateCar={updateCar} addSchedule={addSchedule} updateSchedule={updateSchedule} deleteSchedule={deleteSchedule} addMechanic={addMechanic} updateMechanic={updateMechanic} deleteMechanic={deleteMechanic} updateSettings={updateSettings} checklistPoints={checklistPoints} customSetupFields={customSetupFields} sessionNames={sessionNames} />}
      </div>
      
      {!isKioskMode && (
         <div
           className="bg-zinc-950/95 backdrop-blur-md border-t-2 border-red-900/50 px-2 pt-2 flex justify-around md:justify-center gap-1.5 sm:gap-2 z-50 fixed bottom-0 left-0 right-0 shadow-[0_-10px_30px_rgba(0,0,0,0.85)]"
           style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
         >
           <button onClick={() => setActiveTab('tv')} className={`flex-1 md:flex-initial flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 px-2 sm:px-4 py-2 md:py-3 rounded-lg text-[11px] sm:text-xs md:text-sm font-bold transition-all touch-manipulation ${activeTab === 'tv' ? 'bg-red-600 text-white shadow-lg md:transform md:-translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}>
             <Monitor size={18}/>
             <span className="md:hidden">TV</span>
             <span className="hidden md:inline">TV Monitor</span>
           </button>
           <button onClick={() => setActiveTab('mechanic')} className={`flex-1 md:flex-initial flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 px-2 sm:px-4 py-2 md:py-3 rounded-lg text-[11px] sm:text-xs md:text-sm font-bold transition-all touch-manipulation ${activeTab === 'mechanic' ? 'bg-red-600 text-white shadow-lg md:transform md:-translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}>
             <Wrench size={18}/>
             <span className="md:hidden">Méca</span>
             <span className="hidden md:inline">Outil Mécanicien</span>
           </button>
           {!authMechanic && (
              <>
                 <button onClick={() => setActiveTab('manager')} className={`flex-1 md:flex-initial flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 px-2 sm:px-4 py-2 md:py-3 rounded-lg text-[11px] sm:text-xs md:text-sm font-bold transition-all touch-manipulation ${activeTab === 'manager' ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.5)] md:transform md:-translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}>
                   <MessageSquare size={18}/>
                   <span className="md:hidden">Manager</span>
                   <span className="hidden md:inline">Team Manager</span>
                 </button>
                 <button onClick={() => setActiveTab('admin')} className={`flex-1 md:flex-initial flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 px-2 sm:px-4 py-2 md:py-3 rounded-lg text-[11px] sm:text-xs md:text-sm font-bold transition-all touch-manipulation ${activeTab === 'admin' ? 'bg-red-600 text-white shadow-lg md:transform md:-translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}>
                   <Settings size={18}/>
                   <span className="md:hidden">Admin</span>
                   <span className="hidden md:inline">Administration</span>
                 </button>
              </>
           )}
         </div>
      )}
    </div>
  );
}
