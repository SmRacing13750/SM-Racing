import React, { useState, useEffect } from 'react';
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
  "ESSAI LIBRE 1", "ESSAI LIBRE 2", "ESSAI LIBRE 3",
  "QUALIFICATION 1", "QUALIFICATION 2", 
  "COURSE 1", "COURSE 2", "COURSE 3", "WARM UP"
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
       <h3 className="text-white font-black italic tracking-widest text-xl mb-4 text-center">
         RECADRAGE<br/><span className="text-sm text-zinc-400 font-bold">Glissez sur l'image pour recadrer (Laissez vide pour garder l'original)</span>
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
       <div className="flex gap-4 mt-8 w-full max-w-sm">
         <button onClick={onCancel} className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold text-white transition-colors">ANNULER</button>
         <button onClick={handleCrop} className="flex-1 py-3 bg-red-600 hover:bg-red-500 rounded-lg font-black italic tracking-wider text-white shadow-[0_0_15px_rgba(220,38,38,0.5)] transition-colors">VALIDER</button>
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

  const count = displayedSchedules.length;

  const gridClass =
    count <= 1
      ? 'grid-cols-1 max-w-4xl mx-auto w-full grid-rows-1'
      : count === 2
      ? 'grid-cols-1 lg:grid-cols-2 grid-rows-1'
      : count === 3
      ? 'grid-cols-1 md:grid-cols-3 grid-rows-1'
      : count === 4
      ? 'grid-cols-2 grid-rows-2'
      : count <= 6
      ? 'grid-cols-2 xl:grid-cols-3 grid-rows-2'
      : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 auto-rows-fr';

  const renderLogo = (pos, className = "h-12 object-contain") => {
    const hasTeam = settings?.teamLogo && (settings.teamLogoPos || 'header-left') === pos;
    const hasLegacySponsor = settings?.sponsorLogo && (settings.sponsorLogoPos || 'bottom-right') === pos;
    if (!hasTeam && !hasLegacySponsor) return null;
    return (
      <div className={`flex gap-3 items-center z-40 ${pos.includes('bottom') ? 'p-2 bg-zinc-900/85 rounded-xl backdrop-blur-md border border-zinc-800 shadow-2xl' : ''}`}>
        {hasTeam && <img src={settings.teamLogo} alt="Team" className={className} />}
        {hasLegacySponsor && <img src={settings.sponsorLogo} alt="Sponsors Legacy" className={className} />}
      </div>
    );
  };

  return (
    <div
      className={`h-screen w-screen overflow-hidden text-white flex flex-col justify-between px-3 md:px-5 pt-2 md:pt-3 ${isKioskMode ? 'pb-2 md:pb-3' : 'pb-[68px]'} relative`}
      style={bgStyle}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,700;0,900&family=Montserrat:ital,wght@0,400;0,700;0,900&family=Oswald:wght@400;700&family=Rajdhani:wght@400;700&family=Teko:wght@400;700&display=swap');
      `}</style>
      
      <div className={`fixed ${isKioskMode ? 'bottom-3' : 'bottom-[74px]'} left-4 pointer-events-none z-50`}>{renderLogo('bottom-left', 'h-12 md:h-16 object-contain')}</div>
      <div className={`fixed ${isKioskMode ? 'bottom-3' : 'bottom-[74px]'} left-1/2 transform -translate-x-1/2 pointer-events-none z-50`}>{renderLogo('bottom-center', 'h-12 md:h-16 object-contain')}</div>
      <div className={`fixed ${isKioskMode ? 'bottom-3' : 'bottom-[74px]'} right-4 pointer-events-none z-50`}>{renderLogo('bottom-right', 'h-12 md:h-16 object-contain')}</div>

      {/* EN-TÊTE COMPACT CALÉ TV */}
      <div className="shrink-0 flex justify-between items-center mb-2 md:mb-3 border-b-2 pb-2 gap-2" style={{ borderColor: themeColor }}>
        <div className="flex items-center gap-3 md:gap-4 min-w-0">
          {renderLogo('header-left', 'h-10 md:h-14 object-contain')}
          <div className="flex flex-col min-w-0">
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-tighter italic text-white uppercase leading-none truncate" style={{ textShadow: `0 0 15px ${themeGlow}` }}>
              {settings?.tvTitle || "SM RACING"}
            </h1>
            <span className="text-xs sm:text-sm md:text-lg uppercase tracking-widest font-bold leading-tight truncate" style={{ color: themeColor }}>
              {settings?.tvSubtitle || "LIVE MONITORING"}
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 md:px-3 py-1.5 flex items-center shadow-xl">
            <Car size={18} className="mr-1.5 shrink-0" style={{ color: themeColor }} />
            <select 
              value={tvCarFilter} 
              onChange={(e) => setTvCarFilter(e.target.value)}
              className="bg-transparent text-white text-xs md:text-sm font-black italic tracking-wider focus:outline-none uppercase cursor-pointer appearance-none max-w-[150px] md:max-w-[220px] truncate"
            >
              <option value="all" className="bg-zinc-900 text-white">TOUTES LES VOITURES</option>
              {cars.map(c => <option key={c.id} value={c.id} className="bg-zinc-900 text-white">#{c.carNumber} - {[c.driverName, c.driverName2, c.driverName3].filter(Boolean).join(' / ')}</option>)}
            </select>
          </div>

          {!authMechanic && (
            <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-1 flex shadow-xl pointer-events-auto">
              <button 
                onClick={() => setMode('pilote')}
                className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-black italic tracking-wider transition-colors ${mode === 'pilote' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'pilote' ? themeColor : 'transparent' }}
              >
                PILOTE
              </button>
              <button 
                onClick={() => setMode('meca')}
                className={`px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-black italic tracking-wider transition-colors ${mode === 'meca' ? 'text-white' : 'text-zinc-500 hover:text-white'}`}
                style={{ backgroundColor: mode === 'meca' ? themeColor : 'transparent' }}
              >
                ZONE MECA
              </button>
            </div>
          )}

          <div className="bg-zinc-900/80 border border-zinc-700 px-3 md:px-4 py-1.5 rounded-xl flex items-center gap-2 shadow-xl pointer-events-auto">
             <Clock className="w-5 h-5 md:w-6 md:h-6 shrink-0" style={{ color: themeColor }} />
             <div className="text-lg md:text-2xl font-mono font-bold leading-none">{new Date(nowTime).toLocaleTimeString()}</div>
          </div>
          {renderLogo('header-right', 'h-10 md:h-14 object-contain')}
        </div>
      </div>

      {/* ZONE CENTRALE AUTO-DIMENSIONNÉE SANS DÉFILEMENT */}
      <div className={`flex-1 min-h-0 grid ${gridClass} ${count >= 4 ? 'gap-2 md:gap-3' : 'gap-3 md:gap-4'}`}>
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
              cardCount={count}
            />
          );
        })}
        {displayedSchedules.length === 0 && (
          <div className="col-span-full h-full flex flex-col items-center justify-center">
            {settings?.idlePhoto ? (
              <img src={settings.idlePhoto} alt="Standby" className="max-h-full max-w-[80%] object-contain drop-shadow-2xl" />
            ) : (
              <div className="text-zinc-600 text-3xl md:text-4xl font-black italic tracking-widest text-center">
                EN ATTENTE DE SESSION...
              </div>
            )}
          </div>
        )}
      </div>

      {/* BANDEAU SPONSORS INTÉGRÉ AU FLUX */}
      {settings?.sponsors && settings.sponsors.length > 0 && (
        <div
          className="shrink-0 mt-2 w-full bg-zinc-950/95 backdrop-blur-xl border-t-2 border-zinc-800 py-1.5 md:py-2 rounded-xl shadow-[0_-6px_20px_rgba(0,0,0,0.7)] flex justify-center items-center pointer-events-none"
          style={{ borderTopColor: themeColor }}
        >
          <div className="flex items-center justify-center gap-3 md:gap-6 px-3 w-full flex-nowrap overflow-hidden">
            {settings.sponsors.map(s => (
              <img key={s.id} src={s.image} alt="Sponsor" className="max-h-8 md:max-h-11 min-w-0 object-contain shrink drop-shadow-xl" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const MonitorCard = ({ schedule, car, mode, themeColor, checklistPoints, cardCount = 1 }) => {
  const countdown = useCountdown(schedule.preGridTime);
  const isUrgent = countdown.isUrgent;
  const hasAnomaly = (schedule.checklist || []).some((val, i) => checklistPoints[i]?.type === 'binary' && val === 'anomalie');

  const isDense = cardCount >= 4;
  const isVeryDense = cardCount >= 6;
  
  const activeDrivers = [car.driverName, car.driverName2, car.driverName3].filter(Boolean);
  const driverNames = activeDrivers.join(' / ');
  const driverCount = activeDrivers.length;
  const modelCatLabel = [car.model, car.category].filter(Boolean).join(' · ');
  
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

  const statusText = { red: "STANDBY", orange: "IN PROGRESS", green: "READY" };
  const hasUnreadObservation = car?.managerObservation && !car?.managerObservationRead;

  return (
    <div
      className={`relative h-full min-h-0 flex flex-col justify-between bg-zinc-950 rounded-xl overflow-hidden border-2 transition-all duration-300 ${isUrgent ? 'ring-4 animate-pulse' : ''}`}
      style={{ borderColor: themeColor, boxShadow: isUrgent ? `0 0 40px ${themeColor}` : `0 0 15px ${themeColor}80, inset 0 0 15px ${themeColor}30` }}
    >
      {mode === 'pilote' && countdown.isPassed && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-pulse backdrop-blur-sm">
          <div className={`${isVeryDense ? 'text-3xl mb-1' : isDense ? 'text-4xl mb-2' : 'text-6xl mb-3'}`}>🏁</div>
          <div className={`${isVeryDense ? 'text-xl' : isDense ? 'text-2xl xl:text-3xl' : 'text-4xl md:text-5xl'} font-black italic tracking-tighter text-white uppercase text-center leading-none`} style={{ textShadow: `0 0 20px ${themeColor}, 0 0 40px ${themeColor}` }}>
            RACE<br/>TIME
          </div>
        </div>
      )}

      {mode === 'meca' && hasAnomaly && (
        <div className="absolute top-[40%] left-[-10%] w-[120%] bg-red-600/95 text-white text-center font-black italic text-xl md:text-2xl py-2 transform -rotate-12 shadow-[0_0_40px_rgba(220,38,38,0.8)] border-y-4 border-black z-40 backdrop-blur-md pointer-events-none">
          ⚠️ ANOMALIE DÉTECTÉE ⚠️
        </div>
      )}

      {/* BANDEAU HAUT CARTE */}
      <div className="shrink-0 flex bg-zinc-900 border-b border-zinc-800">
        <div className={`${isVeryDense ? 'px-2.5 py-1' : isDense ? 'px-3 py-1.5' : 'px-5 py-2'} flex items-center justify-center transform -skew-x-12 -ml-2 border-r-4 border-black shadow-lg z-10 shrink-0`} style={{ backgroundColor: themeColor }}>
          <span className={`${isVeryDense ? 'text-lg xl:text-xl' : isDense ? 'text-xl xl:text-2xl' : 'text-3xl md:text-4xl'} font-black italic transform skew-x-12 text-white ml-2`}>#{car.carNumber}</span>
        </div>
        <div className={`flex-1 min-w-0 ${isVeryDense ? 'px-2 py-1' : 'px-3 py-1.5'} flex flex-col justify-center`}>
          <span className={`font-black uppercase tracking-wider text-white leading-tight line-clamp-1 ${
            isVeryDense
              ? 'text-[11px] xl:text-xs'
              : isDense
              ? 'text-xs xl:text-sm'
              : (driverCount === 3 ? 'text-sm md:text-base' : driverCount === 2 ? 'text-base md:text-lg' : 'text-lg md:text-xl')
          }`}>
            {driverNames || 'PILOTES'}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 mt-0.5">
            <span className={`${isVeryDense ? 'text-[10px]' : isDense ? 'text-[11px] xl:text-xs' : 'text-xs md:text-sm'} font-black italic uppercase tracking-tight leading-none truncate`} style={{ color: themeColor }}>
              {schedule.sessionName}
            </span>
            {modelCatLabel && (
              <span className={`${isVeryDense ? 'text-[9px]' : isDense ? 'text-[10px] xl:text-xs' : 'text-xs md:text-sm'} font-black uppercase tracking-tight text-zinc-300 bg-zinc-800/90 px-1.5 py-0.5 rounded leading-none truncate`}>
                {modelCatLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ZONE PHOTOS ÉLASTIQUE (MODE PILOTE UNIQUEMENT — PRÉSENTATION ZONE MECA CONSERVÉE) */}
      {mode === 'pilote' && (
        <div className="flex-1 min-h-0 flex relative bg-black border-b border-zinc-800">
          <div className="w-1/2 h-full border-r-4 border-zinc-900 relative overflow-hidden bg-zinc-900">
             {car.carPhoto ? (
               <img src={car.carPhoto} alt="Car" className="w-full h-full" style={{ objectPosition: car.carImgPosX !== undefined ? `${car.carImgPosX}% ${car.carImgPosY}%` : (car.carImgPos || 'center'), objectFit: car.carImgFit || 'cover' }} />
             ) : (
               <div className="w-full h-full flex items-center justify-center text-zinc-800"><Car size={isVeryDense ? 26 : isDense ? 34 : 56}/></div>
             )}
             <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
          </div>
          
          {schedule.gridPosition && (
             <div
               className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 bg-zinc-950 text-white font-black flex items-center justify-center shadow-[0_0_20px_rgba(0,0,0,0.8)] border-4 rounded-lg"
               style={{
                 width: isVeryDense ? '34px' : isDense ? '42px' : '60px',
                 height: isVeryDense ? '34px' : isDense ? '42px' : '60px',
                 fontSize: isVeryDense ? '15px' : isDense ? '18px' : '28px',
                 borderColor: themeColor,
                 fontStyle: 'normal'
               }}
             >
               {schedule.gridPosition}
             </div>
          )}

          <div className="w-1/2 h-full flex relative overflow-hidden bg-zinc-900">
             {drivers.map((d, i) => (
               <div key={i} className="flex-1 h-full relative border-l border-zinc-950">
                 {d.photo ? (
                   <img src={d.photo} alt={`Driver ${i+1}`} className="w-full h-full" style={{ objectPosition: d.x !== undefined ? `${d.x}% ${d.y}%` : 'center', objectFit: d.fit || 'cover' }} />
                 ) : (
                   <div className="w-full h-full flex items-center justify-center text-zinc-800"><User size={isVeryDense ? 26 : isDense ? 34 : 56}/></div>
                 )}
                 <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
               </div>
             ))}
          </div>
        </div>
      )}

      {/* BLOC CHRONO, STATUT & JAUGE MÉCANICIEN */}
      <div className={`shrink-0 ${isVeryDense ? 'p-1.5 md:p-2' : isDense ? 'p-2 md:p-2.5' : 'p-3 md:p-3.5'} bg-gradient-to-b from-zinc-900 to-zinc-950`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className={`text-zinc-400 ${isVeryDense ? 'text-[9px] mb-0.5' : isDense ? 'text-[10px] mb-1' : 'text-xs mb-1'} font-bold uppercase tracking-wider`}>DÉPART PRÉ-GRILLE</span>
            <div className={`${isVeryDense ? 'text-lg xl:text-xl px-2 py-0.5' : isDense ? 'text-xl xl:text-2xl px-2.5 py-1' : 'text-3xl md:text-4xl px-2.5 py-1'} font-black font-mono tracking-tight leading-none bg-black/70 border border-zinc-800 rounded-lg whitespace-nowrap ${isUrgent ? 'text-red-500 border-red-700' : 'text-white'}`}>
              {countdown.str}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className={`${isVeryDense ? 'px-2 py-1 text-[10px] xl:text-xs' : isDense ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm md:text-base'} rounded-lg border-2 text-white font-black italic tracking-wider uppercase whitespace-nowrap ${statusStyles[schedule.techStatus]}`}>
              {statusText[schedule.techStatus]}
            </div>
            {mode === 'meca' && hasUnreadObservation && (
              <div className="bg-yellow-500 text-black font-black italic px-2 py-0.5 rounded-md shadow-[0_0_15px_rgba(234,179,8,0.9)] animate-pulse border-2 border-black flex items-center gap-1 text-[10px] xl:text-xs uppercase whitespace-nowrap">
                <AlertTriangle size={12} /> INFOS TEAM
              </div>
            )}
          </div>
        </div>

        {mode === 'meca' && (
          <div className={`${isVeryDense ? 'mt-1.5 pt-1.5' : 'mt-2.5 pt-2'} border-t border-zinc-800/80`}>
            <div className="flex justify-between items-center mb-1 gap-2">
              <span className="text-[11px] font-black text-zinc-400 uppercase tracking-widest flex items-center gap-1.5 truncate">
                <Wrench size={13} className="shrink-0"/> 
                {schedule.currentMechanic ? <span className="text-orange-400 truncate">EN COURS : {schedule.currentMechanic}</span> : "AVANCEMENT TECHNIQUE"}
              </span>
              <span className="text-xs font-black text-white bg-zinc-800 px-2 py-0.5 rounded shrink-0">
                {(schedule.checklist || []).filter((c, i) => {
                   const type = checklistPoints[i]?.type || 'binary';
                   if (type === 'binary') return c === 'conforme' || c === 'anomalie';
                   return c && c !== 'pending' && c.trim() !== '';
                }).length || 0} / {checklistPoints.length}
              </span>
            </div>
            <div className="flex gap-1 h-2.5 bg-zinc-950 p-0.5 rounded-sm border border-zinc-800">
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
      <div className="min-h-screen bg-black text-white p-6 flex flex-col items-center justify-center relative z-10 pb-24">
        <div className="bg-zinc-900 p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-sm text-center">
            <Wrench className="w-16 h-16 text-red-600 mx-auto mb-4" />
            <h2 className="text-3xl font-black italic tracking-wider mb-2">IDENTIFICATION</h2>
            <p className="text-zinc-400 mb-8 font-bold">ESPACE MÉCANICIEN</p>
            
            {loginError && <div className="mb-4 text-red-500 font-bold bg-red-900/30 p-2 rounded">{loginError}</div>}
            
            <input 
              type="tel" 
              placeholder="CODE PIN"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-4 text-center text-2xl tracking-[0.5em] text-white mb-6 focus:border-red-500 focus:outline-none"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              maxLength={4}
            />
            <Button className="w-full py-4 text-xl" onClick={handleLogin}>
              CONNEXION
            </Button>
        </div>
      </div>
    );
  }

  if (currentSchedule) {
    return (
      <div className="min-h-screen bg-black text-white pb-24">
         <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-4 flex justify-between items-center z-40 shadow-xl">
            <button onClick={handleQuitCar} className="px-4 py-2 bg-zinc-800 text-white rounded font-bold active:bg-zinc-700">Retour</button>
            <div className="flex items-center gap-3">
              <div className="font-bold text-right leading-tight max-w-[150px] md:max-w-xs line-clamp-2">
                <div className="text-xs md:text-sm">{[car?.driverName, car?.driverName2, car?.driverName3].filter(Boolean).join(' / ')}</div>
                <div className="text-xs text-zinc-400">{currentSchedule.sessionName}</div>
              </div>
              <div className="text-2xl font-black text-white bg-red-600 px-3 py-1 rounded transform -skew-x-12">#{car?.carNumber}</div>
            </div>
         </div>

         <div className="flex bg-zinc-950 p-2 gap-2 border-b border-zinc-900 sticky top-[73px] z-30">
            <button onClick={() => setActiveTab('checklist')} className={`flex-1 py-3 rounded-lg font-bold text-sm transition-colors ${activeTab === 'checklist' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-900 text-zinc-500 border border-zinc-800'}`}>CHECKLIST</button>
            <button onClick={() => setActiveTab('setup')} className={`flex-1 py-3 rounded-lg font-bold text-sm transition-colors ${activeTab === 'setup' ? 'bg-red-600 text-white shadow-lg' : 'bg-zinc-900 text-zinc-500 border border-zinc-800'}`}>SETUP CHÂSSIS</button>
         </div>

         <div className="p-4 relative z-10">
           {hasUnreadObservation && (
             <div className="mb-6 bg-yellow-500 text-black p-5 rounded-xl shadow-[0_0_20px_rgba(234,179,8,0.5)] border-4 border-yellow-300">
               <h3 className="font-black text-2xl italic mb-3 uppercase flex items-center gap-2">
                 <AlertTriangle size={28} /> CONSIGNES TEAM MANAGER
               </h3>
               <p className="font-bold text-lg mb-4 bg-yellow-600/20 p-3 rounded whitespace-pre-wrap">{car.managerObservation}</p>
               <button onClick={handleAcknowledge} className="w-full bg-black text-yellow-500 hover:bg-zinc-900 py-4 rounded-lg font-black tracking-widest uppercase transition-colors text-lg border-2 border-black">
                 J'AI PRIS CONNAISSANCE DES CONSIGNES
               </button>
             </div>
           )}

           <div className={`mb-6 p-4 rounded-xl flex items-center justify-center font-black uppercase tracking-wider text-white border-2 ${currentSchedule.techStatus === 'green' ? 'bg-green-900/50 border-green-500' : currentSchedule.techStatus === 'orange' ? 'bg-orange-900/50 border-orange-500' : 'bg-red-900/50 border-red-500'}`}>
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
                   <div key={idx} className={`p-4 rounded-xl border shadow-sm transition-colors ${statusColor}`}>
                      <div className="font-semibold mb-3">{idx + 1}. {point.label}</div>
                      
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
                             <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'conforme', updateSchedule, checklistPoints.length)} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-sm transition-all border ${currentStatus === 'conforme' ? 'bg-green-600 border-green-500 text-white shadow-[0_0_15px_rgba(22,163,74,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>CONFORME</button>
                             <button onClick={() => handleChecklistUpdate(currentSchedule, idx, 'anomalie', updateSchedule, checklistPoints.length)} className={`flex-1 py-3 rounded-lg font-black tracking-wider text-sm transition-all border ${currentStatus === 'anomalie' ? 'bg-red-600 border-red-500 text-white shadow-[0_0_15px_rgba(220,38,38,0.6)]' : 'bg-zinc-950 border-zinc-700 text-zinc-400 active:bg-zinc-800'}`}>ANOMALIE</button>
                          </div>
                      ) : (
                          <div className="flex gap-2">
                             <input type="text" placeholder="Saisir l'information..." defaultValue={currentStatus !== 'pending' ? currentStatus : ''} onBlur={e => handleChecklistUpdate(currentSchedule, idx, e.target.value || 'pending', updateSchedule, checklistPoints.length)} className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none"/>
                          </div>
                      )}
                   </div>
                 );
               })}
               
               <div className="mt-8 pt-4 border-t border-zinc-800">
                 <button onClick={handleValidateCar} disabled={!canValidate} className={`w-full font-black italic text-xl py-4 rounded-xl transition-all ${canValidate ? 'bg-green-600 hover:bg-green-500 text-white shadow-[0_0_20px_rgba(22,163,74,0.4)]' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed border border-zinc-700'}`}>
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
                  <div className="grid grid-cols-2 gap-4">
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
                  <div className="grid grid-cols-2 gap-4">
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
                  <div className="grid grid-cols-2 gap-4">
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
                    <div className="col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1">Hauteur de Caisse (mm)</label>
                      <input type="text" placeholder="AV: 60mm / AR: 75mm" className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.rideHeight || ''} onChange={e => handleSetupUpdate('rideHeight', e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1">Aileron / Aéro</label>
                      <select className="w-full bg-black border border-zinc-700 rounded p-3 text-white focus:border-red-500 focus:outline-none" value={currentSchedule.setup?.aero || ''} onChange={e => handleSetupUpdate('aero', e.target.value)}>
                        <option value="">Sélectionner</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>Position {n}</option>)}
                      </select>
                    </div>
                    
                    <div className="col-span-2 border-t border-zinc-800 pt-4 mt-2">
                      <label className="block text-sm font-bold text-red-500 mb-3 uppercase tracking-wider">Réglages Amortisseurs (Clics)</label>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-black p-3 rounded border border-zinc-800">
                          <label className="block text-[10px] text-zinc-400 font-bold mb-2">Avant Gauche (FL)</label>
                          <div className="flex gap-2">
                            <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compFL || ''} onChange={e => handleSetupUpdate('compFL', e.target.value)} />
                            <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebFL || ''} onChange={e => handleSetupUpdate('rebFL', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded border border-zinc-800">
                          <label className="block text-[10px] text-zinc-400 font-bold mb-2">Avant Droit (FR)</label>
                          <div className="flex gap-2">
                            <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compFR || ''} onChange={e => handleSetupUpdate('compFR', e.target.value)} />
                            <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebFR || ''} onChange={e => handleSetupUpdate('rebFR', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded border border-zinc-800">
                          <label className="block text-[10px] text-zinc-400 font-bold mb-2">Arrière Gauche (RL)</label>
                          <div className="flex gap-2">
                            <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compRL || ''} onChange={e => handleSetupUpdate('compRL', e.target.value)} />
                            <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.rebRL || ''} onChange={e => handleSetupUpdate('rebRL', e.target.value)} />
                          </div>
                        </div>
                        <div className="bg-black p-3 rounded border border-zinc-800">
                          <label className="block text-[10px] text-zinc-400 font-bold mb-2">Arrière Droit (RR)</label>
                          <div className="flex gap-2">
                            <input type="number" placeholder="Comp" title="Compression" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2 text-white focus:border-red-500 focus:outline-none text-xs text-center" value={currentSchedule.setup?.compRR || ''} onChange={e => handleSetupUpdate('compRR', e.target.value)} />
                            <input type="number" placeholder="Dét" title="Détente" className="w-full bg-zinc-900 border border-zinc-700 rounded p-2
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
      <div className="min-h-screen bg-zinc-950 text-white p-6 pb-24 max-w-3xl mx-auto relative z-10">
         <div className="flex justify-between items-center mb-8 border-b border-zinc-800 pb-4">
            <h1 className="text-3xl font-black italic text-blue-500 flex items-center gap-3">
              <MessageSquare size={32} /> TEAM MANAGER
            </h1>
            <button onClick={() => setSelectedCarId(null)} className="px-4 py-2 bg-zinc-800 text-white rounded font-bold">Retour</button>
         </div>
         
         <Card className="p-6 border-t-4 border-blue-500 mb-6">
           <div className="flex items-center gap-4 mb-6">
             <div className="text-3xl font-black text-white bg-blue-600 px-4 py-2 rounded transform -skew-x-12">#{selectedCar.carNumber}</div>
             <div>
               <div className="font-bold text-xl">{[selectedCar.driverName, selectedCar.driverName2, selectedCar.driverName3].filter(Boolean).join(' / ')}</div>
               <div className="text-zinc-400">{selectedCar.model}</div>
             </div>
           </div>

           <div className="mb-6">
             <label className="block text-sm font-bold text-blue-400 mb-2 uppercase tracking-wider">Observations / Travaux à prévoir (Retour Pilote)</label>
             <textarea 
               className="w-full bg-black border border-zinc-700 rounded-lg p-4 text-white focus:border-blue-500 focus:outline-none min-h-[200px] text-lg"
               placeholder="Ex: J'ai fait un bac à sable au virage 4..."
               value={observation}
               onChange={(e) => setObservation(e.target.value)}
             />
           </div>

           <div className="flex gap-4 flex-wrap md:flex-nowrap">
             <Button className="flex-1 py-4 bg-blue-600 hover:bg-blue-500 text-lg shadow-[0_0_20px_rgba(37,99,235,0.4)]" onClick={handleSaveObservation}>
               ENVOYER L'ALERTE AUX MÉCANICIENS
             </Button>
             {selectedCar.managerObservation && (
               <button onClick={handleClearObservation} className="w-full md:w-auto px-6 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-black italic tracking-wider transition-colors border border-zinc-700">
                 EFFACER L'ALERTE
               </button>
             )}
           </div>
         </Card>

         <Card className="p-6 border-t-4 border-orange-500">
           <h2 className="text-xl font-bold text-orange-400 mb-4 uppercase tracking-wider">Cibles de Pressions (Pour le Mécanicien)</h2>
           <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold">Cible Froid AVG</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.coldFL} onChange={e=>setLocalTargets({...localTargets, coldFL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold">Cible Froid AVD</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.coldFR} onChange={e=>setLocalTargets({...localTargets, coldFR: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold">Cible Froid ARG</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.coldRL} onChange={e=>setLocalTargets({...localTargets, coldRL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 uppercase font-bold">Cible Froid ARD</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.coldRR} onChange={e=>setLocalTargets({...localTargets, coldRR: e.target.value})} />
              </div>

              <div>
                <label className="block text-[10px] text-orange-400 uppercase font-bold">Cible Chaud AVG</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.hotFL} onChange={e=>setLocalTargets({...localTargets, hotFL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-orange-400 uppercase font-bold">Cible Chaud AVD</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.hotFR} onChange={e=>setLocalTargets({...localTargets, hotFR: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-orange-400 uppercase font-bold">Cible Chaud ARG</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.hotRL} onChange={e=>setLocalTargets({...localTargets, hotRL: e.target.value})} />
              </div>
              <div>
                <label className="block text-[10px] text-orange-400 uppercase font-bold">Cible Chaud ARD</label>
                <input type="text" className="w-full bg-black border border-zinc-700 rounded p-2 text-white focus:outline-none" value={localTargets.hotRR} onChange={e=>setLocalTargets({...localTargets, hotRR: e.target.value})} />
              </div>
           </div>
           <Button className="mt-4 w-full py-3 bg-orange-600 hover:bg-orange-500" onClick={handleSavePressures}>SAUVEGARDER LES CIBLES</Button>
         </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-6 pb-24 max-w-3xl mx-auto relative z-10">
      <div className="flex items-center gap-3 mb-8 border-b border-zinc-800 pb-4">
        <MessageSquare size={32} className="text-blue-500" />
        <h1 className="text-3xl font-black italic text-blue-500">TEAM MANAGER</h1>
      </div>
      
      <div className="grid grid-cols-1 gap-4">
        {cars.map(car => (
          <Card key={car.id} className="p-4 flex justify-between items-center cursor-pointer hover:border-blue-500 transition-colors" onClick={() => handleSelectCar(car)}>
            <div className="flex items-center gap-4">
              <div className="bg-zinc-800 text-white font-black italic text-2xl px-4 py-2 rounded transform -skew-x-12">#{car.carNumber}</div>
              <div>
                <div className="font-bold text-lg">{[car.driverName, car.driverName2, car.driverName3].filter(Boolean).join(' / ')}</div>
                <div className="text-sm text-zinc-400">{car.model}</div>
              </div>
            </div>
            {car.managerObservation && (
              <div className={`px-3 py-1 rounded font-bold text-xs uppercase tracking-wider ${car.managerObservationRead ? 'bg-green-900/50 text-green-400 border border-green-800' : 'bg-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.5)] animate-pulse'}`}>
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

  const isKioskMode = typeof window !== 'undefined' && 
    (new URLSearchParams(window.location.search).get('kiosk') === 'true' || localStorage.getItem('kiosk_mode') === 'true');

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('kiosk') === 'true') {
      localStorage.setItem('kiosk_mode', 'true');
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
  
  const sessionNames = settings.sessionNames && settings.sessionNames.length > 0 ? settings.sessionNames : DEFAULT_SESSION_NAMES;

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

  if (loading) return <div className="min-h-screen bg-black text-red-600 flex items-center justify-center font-black italic text-4xl animate-pulse">SM RACING...</div>;

  return (
    <div className="font-sans selection:bg-red-600 selection:text-white bg-black h-screen text-white flex flex-col overflow-hidden">
      <div className={`flex-grow relative ${activeTab === 'tv' ? 'overflow-hidden' : 'overflow-y-auto'} h-full`}>
        {activeTab === 'tv' && <TVMonitorView cars={cars} schedules={schedules} settings={settings} checklistPoints={checklistPoints} authMechanic={authMechanic} isKioskMode={isKioskMode} />}
        {activeTab === 'mechanic' && <MechanicView cars={cars} schedules={schedules} mechanics={mechanics} updateSchedule={updateSchedule} addSchedule={addSchedule} updateCar={updateCar} checklistPoints={checklistPoints} customSetupFields={customSetupFields} authMechanic={authMechanic} setAuthMechanic={setAuthMechanic} settings={settings} />}
        {activeTab === 'manager' && <ManagerView cars={cars} updateCar={updateCar} />}
        {activeTab === 'admin' && <AdminView cars={cars} schedules={schedules} mechanics={mechanics} settings={settings} addCar={addCar} deleteCar={deleteCar} updateCar={updateCar} addSchedule={addSchedule} updateSchedule={updateSchedule} deleteSchedule={deleteSchedule} addMechanic={addMechanic} updateMechanic={updateMechanic} deleteMechanic={deleteMechanic} updateSettings={updateSettings} checklistPoints={checklistPoints} customSetupFields={customSetupFields} sessionNames={sessionNames} />}
      </div>
      
      {!isKioskMode && (
         <div className="bg-zinc-950 border-t-2 border-red-900/50 p-3 flex justify-center gap-2 z-50 fixed bottom-0 left-0 right-0 shadow-[0_-10px_30px_rgba(0,0,0,0.8)]">
           <button onClick={() => setActiveTab('tv')} className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-bold transition-all ${activeTab === 'tv' ? 'bg-red-600 text-white shadow-lg transform -translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}><Monitor size={18}/> <span className="hidden md:inline">TV Monitor</span></button>
           <button onClick={() => setActiveTab('mechanic')} className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-bold transition-all ${activeTab === 'mechanic' ? 'bg-red-600 text-white shadow-lg transform -translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}><Wrench size={18}/> <span className="hidden md:inline">Outil Mécanicien</span></button>
           {!authMechanic && (
              <>
                 <button onClick={() => setActiveTab('manager')} className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-bold transition-all ${activeTab === 'manager' ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.5)] transform -translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}><MessageSquare size={18}/> <span className="hidden md:inline">Team Manager</span></button>
                 <button onClick={() => setActiveTab('admin')} className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-bold transition-all ${activeTab === 'admin' ? 'bg-red-600 text-white shadow-lg transform -translate-y-1' : 'text-zinc-400 hover:bg-zinc-800'}`}><Settings size={18}/> <span className="hidden md:inline">Administration</span></button>
              </>
           )}
         </div>
      )}
    </div>
  );
}
```[cite: 10]
