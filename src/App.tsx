/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Trophy, Coins, Play, RotateCcw, Magnet, Shield, Zap, Skull } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types & Constants ---

const LANES = [-1, 0, 1];
const SPAWN_INTERVAL_BASE = 1200;
const INITIAL_SPEED = 8;
const MAX_SPEED = 25;
const SPEED_INC = 0.05;

interface GameEntity {
  id: number;
  lane: number;
  z: number; // 100 is far away, 0 is at player
  type: 'barrier' | 'coin' | 'powerup';
}

// --- Main Component ---

export default function App() {
  // Game State
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameOver'>('menu');
  const [lane, setLane] = useState(0); // -1, 0, 1
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  const [entities, setEntities] = useState<GameEntity[]>([]);
  
  // Powerup state
  const [hasMagnet, setHasMagnet] = useState(false);
  const [jump, setJump] = useState(false);
  const [slide, setSlide] = useState(false);

  // Refs for logic
  const gameLoopRef = useRef<number>(null);
  const lastSpawnRef = useRef<number>(0);
  const laneRef = useRef(0);
  const jumpRef = useRef(false);

  // Sync ref with state for collision detection
  useEffect(() => { laneRef.current = lane; }, [lane]);
  useEffect(() => { jumpRef.current = jump; }, [jump]);

  // --- Controls ---

  const handleAction = useCallback((action: 'left' | 'right' | 'up' | 'down') => {
    if (gameState !== 'playing') return;

    switch (action) {
      case 'left': setLane(prev => Math.max(-1, prev - 1)); break;
      case 'right': setLane(prev => Math.min(1, prev + 1)); break;
      case 'up': 
        if (!jump) {
          setJump(true);
          setTimeout(() => setJump(false), 600);
        }
        break;
      case 'down':
        if (!slide) {
          setSlide(true);
          setTimeout(() => setSlide(false), 600);
        }
        break;
    }
  }, [gameState, jump, slide]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handleAction('left');
      if (e.key === 'ArrowRight') handleAction('right');
      if (e.key === 'ArrowUp') handleAction('up');
      if (e.key === 'ArrowDown') handleAction('down');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleAction]);

  // --- Game Mechanics ---

  const startGame = () => {
    setGameState('playing');
    setScore(0);
    setCoins(0);
    setSpeed(INITIAL_SPEED);
    setEntities([]);
    setLane(0);
    setHasMagnet(false);
    lastSpawnRef.current = performance.now();
  };

  const spawnEntity = useCallback((currentEntities: GameEntity[]) => {
    const randomLane = LANES[Math.floor(Math.random() * LANES.length)];
    const rand = Math.random();
    
    let type: GameEntity['type'] = 'coin';
    if (rand < 0.4) type = 'barrier';
    else if (rand < 0.45) type = 'powerup';

    const newEntity: GameEntity = {
      id: Date.now() + Math.random(),
      lane: randomLane,
      z: 100,
      type
    };

    return [...currentEntities, newEntity];
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const loop = (time: number) => {
      setEntities(prev => {
        const moved = prev.map(e => ({ ...e, z: e.z - speed * 0.1 }));
        
        // Filter out entities behind player or collected
        const remaining = moved.filter(e => {
          // Collision Range (Z between 0 and 5)
          const inCollisionZone = e.z < 5 && e.z > -2;
          const sameLane = e.lane === laneRef.current;

          if (inCollisionZone && sameLane) {
            if (e.type === 'barrier' && !jumpRef.current) {
              setGameState('gameOver');
              return false;
            }
            if (e.type === 'coin') {
              setCoins(c => c + 1);
              return false;
            }
            if (e.type === 'powerup') {
              setHasMagnet(true);
              setTimeout(() => setHasMagnet(false), 5000);
              return false;
            }
          }

          // Magnet Effect
          if (hasMagnet && e.type === 'coin' && e.z < 30) {
             const distPerFrame = 2;
             e.lane = e.lane + (laneRef.current - e.lane) * 0.1;
          }

          return e.z > -10;
        });

        return remaining;
      });

      // Spawn new entities
      const spawnDelay = SPAWN_INTERVAL_BASE * (INITIAL_SPEED / speed);
      if (time - lastSpawnRef.current > spawnDelay) {
        setEntities(prev => spawnEntity(prev));
        lastSpawnRef.current = time;
        setSpeed(s => Math.min(MAX_SPEED, s + SPEED_INC));
        setScore(s => s + Math.floor(speed / 5));
      }

      gameLoopRef.current = requestAnimationFrame(loop);
    };

    gameLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState, speed, spawnEntity, hasMagnet]);

  // --- Rendering ---

  return (
    <div className="fixed inset-0 h-screen w-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center overflow-hidden font-sans select-none">
      
      {/* Dynamic Background Noise */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(circle at 50% 50%, #333 1px, transparent 1px)', backgroundSize: '20px 20px' }} />

      {/* HUD */}
      {gameState === 'playing' && (
        <div className="absolute top-10 left-0 right-0 flex justify-between px-10 z-50 pointer-events-none">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-3 bg-black/40 border border-white/10 px-5 py-2 rounded-2xl backdrop-blur-xl">
              <Trophy className="w-5 h-5 text-yellow-400" />
              <span className="text-2xl font-black italic tracking-tighter">{score}m</span>
            </div>
            <div className="h-1 bg-white/10 rounded-full overflow-hidden w-full">
              <motion.div className="h-full bg-yellow-500" 
                          animate={{ width: `${(speed / MAX_SPEED) * 100}%` }} />
            </div>
          </div>

          <div className="flex items-center gap-3 bg-black/40 border border-white/10 px-5 py-2 rounded-2xl backdrop-blur-xl">
            <Coins className="w-5 h-5 text-yellow-500 animate-pulse" />
            <span className="text-2xl font-black text-yellow-500 italic tracking-tighter">{coins}</span>
          </div>
          
          {hasMagnet && (
            <motion.div 
               initial={{ scale: 0 }} animate={{ scale: 1 }}
               className="absolute top-20 right-10 flex items-center gap-2 bg-blue-500/80 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest"
            >
              <Magnet className="w-4 h-4" /> Magnet Active
            </motion.div>
          )}
        </div>
      )}

      {/* Menu Overlay */}
      <AnimatePresence>
        {gameState === 'menu' && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.1 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ y: 50 }} animate={{ y: 0 }}
              className="text-center flex flex-col items-center gap-10"
            >
              <div className="relative">
                <motion.h1 
                  animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 3 }}
                  className="text-8xl font-black tracking-tighter leading-none italic uppercase"
                >
                  TEMPLE<br/>
                  <span className="text-yellow-500 text-7xl">RUNNER</span>
                </motion.h1>
                <div className="absolute -bottom-4 right-0 flex items-center gap-1 text-red-500 text-xs font-black tracking-[0.5em] uppercase">
                  <Skull className="w-4 h-4" /> CURSED IDOL
                </div>
              </div>

              <div className="bg-neutral-800/80 p-6 rounded-3xl border border-white/10 max-w-sm">
                <p className="text-neutral-400 text-sm leading-relaxed mb-6">
                  You stole the golden idol. Now escape the shadows of the ancient temple. Don't look back.
                </p>
                <button 
                  onClick={startGame}
                  className="w-full bg-yellow-500 hover:bg-white text-black font-black uppercase py-4 rounded-xl transition-all hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(234,179,8,0.3)] flex items-center justify-center gap-3"
                >
                  <Play fill="currentColor" className="w-6 h-6" /> START RUN
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {gameState === 'gameOver' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-red-950/40 backdrop-blur-md"
          >
            <div className="bg-[#111] p-10 rounded-[3rem] border-4 border-red-900/50 text-center shadow-2xl flex flex-col items-center gap-8">
              <div className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center animate-bounce">
                <Skull className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-6xl font-black italic uppercase tracking-tighter text-red-500">CAUGHT!</h2>
              
              <div className="flex gap-16 border-y border-white/5 py-6">
                <div>
                  <p className="text-neutral-500 text-[10px] font-black tracking-widest uppercase mb-2">Distance</p>
                  <p className="text-4xl font-black italic">{score}m</p>
                </div>
                <div>
                  <p className="text-neutral-500 text-[10px] font-black tracking-widest uppercase mb-2">Coins</p>
                  <p className="text-4xl font-black italic text-yellow-500">{coins}</p>
                </div>
              </div>

              <button 
                onClick={startGame}
                className="group flex items-center gap-3 text-white font-black bg-white/5 hover:bg-white hover:text-black border border-white/10 px-8 py-4 rounded-2xl transition-all"
              >
                <RotateCcw className="w-6 h-6 transition-transform group-hover:rotate-180 duration-500" />
                TRY AGAIN
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Environment (3D Viewport) */}
      <div className="relative w-full h-full max-w-5xl" style={{ perspective: '800px' }}>
        
        {/* Ground Plane */}
        <div 
          className="absolute inset-0 origin-bottom"
          style={{ 
            transform: 'rotateX(60deg) translateY(-20%)',
            background: 'linear-gradient(to top, #111 0%, #1a1a1a 100%)',
          }}
        >
          {/* Moving Road Lines (CSS Animation for Speed Effect) */}
          <div className="absolute inset-x-0 top-0 bottom-[-100%] border-x-4 border-white/5 flex justify-center gap-40 overflow-hidden">
             <div className="w-2 border-l-4 border-r-4 border-dashed border-white/5 h-[200%] animate-road-move" 
                  style={{ animationDuration: `${20 / speed}s`, animationTimingFunction: 'linear', animationIterationCount: 'infinite' }} />
             <div className="w-2 border-l-4 border-r-4 border-dashed border-white/5 h-[200%] animate-road-move"
                  style={{ animationDuration: `${20 / speed}s`, animationTimingFunction: 'linear', animationIterationCount: 'infinite' }} />
          </div>

          <style>{`
            @keyframes road-move {
              0% { transform: translateY(-50%); }
              100% { transform: translateY(0%); }
            }
          `}</style>
        </div>

        {/* Dynamic Entities Container */}
        <div style={{ perspective: '800px', width: '100%', height: '100%', position: 'absolute' }}>
          <div 
            className="absolute inset-0 pointer-events-none"
            style={{ transform: 'rotateX(60deg) translateY(-20%)' }}
          >
            {/* Player Character */}
            <motion.div
              animate={{ 
                x: lane * 130, // Lane Width
                y: jump ? -150 : 0,
                scale: slide ? 0.6 : 1,
                rotateY: lane * 10,
                rotateZ: lane * 5
              }}
              transition={{ type: 'spring', damping: 20, stiffness: 200 }}
              className="absolute bottom-[10%] left-1/2 -translate-x-1/2 w-20 h-32 z-50 flex items-center justify-center"
            >
              {/* Explorer Body */}
              <div className="w-full h-full bg-blue-600 rounded-2xl shadow-2xl relative overflow-hidden flex flex-col border-2 border-white/10">
                <div className="w-full h-1/4 bg-blue-700 p-2 text-[8px] font-black text-white/20">HERO</div>
                <div className="flex-1 bg-blue-500 relative">
                   <div className="absolute top-2 left-2 w-4 h-4 bg-yellow-500 rounded-full" /> {/* Idol bag */}
                </div>
                {/* Movement Blur */}
                <div className="absolute bottom-0 w-full h-8 bg-gradient-to-t from-white/10 to-transparent" />
              </div>
              {/* Shadow */}
              <div className="absolute -bottom-6 w-24 h-6 bg-black/40 blur-xl rounded-full scale-[2]" />
            </motion.div>

            {/* Obstacles & Coins */}
            {entities.map(e => {
              const displayZ = Math.max(0, e.z);
              return (
                <div
                  key={e.id}
                  className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center transition-opacity duration-150"
                  style={{
                    bottom: `${100 - displayZ}%`,
                    transform: `translateX(${e.lane * 130}px) translateZ(0)`,
                    opacity: displayZ / 100 + 0.3,
                    scale: 1 - (displayZ / 200),
                    width: e.type === 'barrier' ? '120px' : '50px',
                    height: e.type === 'barrier' ? '80px' : '50px'
                  }}
                >
                  {e.type === 'barrier' && (
                    <div className="w-full h-full bg-red-600 border-4 border-red-900 rounded-xl flex flex-col items-center justify-center text-[10px] font-black shadow-2xl overflow-hidden">
                       <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                       <span className="text-white">STOP</span>
                       <div className="w-full h-1 bg-red-950 mt-1" />
                    </div>
                  )}
                  {e.type === 'coin' && (
                    <div className="w-full h-full bg-yellow-400 rounded-full border-4 border-yellow-600 shadow-[0_0_20px_rgba(234,179,8,0.4)] flex items-center justify-center animate-spin-slow">
                       <Coins className="w-6 h-6 text-yellow-800" />
                    </div>
                  )}
                  {e.type === 'powerup' && (
                    <div className="w-full h-full bg-blue-500 rounded-2xl border-4 border-blue-700 shadow-2xl flex items-center justify-center animate-bounce">
                       <Magnet className="w-8 h-8 text-white" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Screen Controls (Visual Guide / Desktop) */}
      <div className="absolute bottom-6 flex gap-10 opacity-30 pointer-events-none text-xs font-black uppercase tracking-widest hidden md:flex">
         <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border border-white/20 rounded flex items-center justify-center">←</div>
            <span>MOVE</span>
         </div>
         <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border border-white/20 rounded flex items-center justify-center">↑</div>
            <span>JUMP</span>
         </div>
         <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border border-white/20 rounded flex items-center justify-center">↓</div>
            <span>SLIDE</span>
         </div>
         <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border border-white/20 rounded flex items-center justify-center">→</div>
            <span>MOVE</span>
         </div>
      </div>

      {/* Touch Interaction Map (Invisible but Interactive) */}
      <div className="absolute inset-0 z-40 grid grid-cols-3 grid-rows-3 pointer-events-none md:hidden">
         <div onClick={() => handleAction('left')} className="row-span-3 pointer-events-auto" />
         <div onClick={() => handleAction('up')} className="pointer-events-auto" />
         <div />
         <div onClick={() => handleAction('right')} className="row-span-3 pointer-events-auto" />
         <div onClick={() => handleAction('down')} className="pointer-events-auto" />
      </div>

      <style>{`
        @keyframes spin-slow {
          from { transform: rotateY(0deg); }
          to { transform: rotateY(360deg); }
        }
        .animate-spin-slow { animation: spin-slow 2s linear infinite; }
      `}</style>

    </div>
  );
}
