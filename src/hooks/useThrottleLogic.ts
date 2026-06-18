import { useState, useEffect, useCallback, useRef } from 'react';

export type GameState = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface ThrottleLogicProps {
  throttleInput: number; // 0 to 1
  screenWidth: number;
}

interface Pipe {
  x: number;
  topHeight: number;
  passed: boolean;
}

export const useThrottleLogic = ({ throttleInput, screenWidth }: ThrottleLogicProps) => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  
  // Physics State (using Refs for high-frequency updates)
  const posRef = useRef({ y: 250, velocity: 0 });
  const [yPos, setYPos] = useState(250); // For rendering
  const pipesRef = useRef<Pipe[]>([]);
  const [pipes, setPipes] = useState<Pipe[]>([]);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Constants
  const GRAVITY = 1800; // pixels/s^2 (increased for heavier feel)
  const MAX_THRUST = 4000; // pixels/s^2 (hover is around 45% throttle)
  const DRAG = 5.0; // Air resistance coefficient (tighter velocity response)
  const PIPE_SPEED = 320; // pixels/s
  const PIPE_SPACING = 450;
  const GAP_SIZE = 100;
  const WORLD_HEIGHT = 500;
  const BIRD_RADIUS = 15;

  const spawnPipe = useCallback((x: number, lastTopHeight?: number) => {
    const minHeight = 50;
    const maxHeight = WORLD_HEIGHT - GAP_SIZE - minHeight;
    
    let topHeight;
    if (lastTopHeight === undefined) {
      topHeight = minHeight + Math.random() * (maxHeight - minHeight);
    } else {
      const minDistance = 130; 
      let attempts = 0;
      do {
        topHeight = minHeight + Math.random() * (maxHeight - minHeight);
        attempts++;
      } while (Math.abs(topHeight - lastTopHeight) < minDistance && attempts < 20);
    }
    
    return { x, topHeight, passed: false };
  }, []);

  const beginPlaying = useCallback(() => {
    setGameState('PLAYING');
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    posRef.current = { y: 250, velocity: 0 };
    setYPos(250);
    
    // Pre-spawn pipes starting closer to the player to populate the screen immediately
    const initialPipes: Pipe[] = [];
    const firstPipeX = 600; 
    let lastHeight: number | undefined = undefined;
    
    for (let i = 0; i < 5; i++) {
        const pipe = spawnPipe(firstPipeX + i * PIPE_SPACING, lastHeight);
        initialPipes.push(pipe);
        lastHeight = pipe.topHeight;
    }
    
    pipesRef.current = initialPipes;
    setPipes(initialPipes);

    setGameState('COUNTDOWN');
    setCountdownValue(2.0); // 2 seconds total (1s Ready, 1s Go)
  }, [spawnPipe]);

  const update = useCallback((time: number) => {
    if (lastTimeRef.current !== null) {
      const deltaTime = (time - lastTimeRef.current) / 1000;

      if (gameState === 'COUNTDOWN') {
        setCountdownValue((prev) => {
          if (prev === null) return null;
          const next = prev - deltaTime;
          if (next <= 0) {
            beginPlaying();
            return null;
          }
          return next;
        });
      } else if (gameState === 'PLAYING') {
        // 1. Physics: Gravity and Thrust
        const thrust = throttleInput * MAX_THRUST;
        const netAcceleration = GRAVITY - thrust;
        
        // Update velocity
        posRef.current.velocity += netAcceleration * deltaTime;
        
        // Apply Drag (Terminal velocity behavior)
        posRef.current.velocity *= (1 - DRAG * deltaTime);
        
        // Update position
        posRef.current.y -= posRef.current.velocity * deltaTime;
        
        // Bounding
        if (posRef.current.y < 0 || posRef.current.y > WORLD_HEIGHT) {
          setGameState('GAME_OVER');
        }
        setYPos(posRef.current.y);

        // 2. Pipes and Collision
        const updatedPipes = pipesRef.current
          .map(pipe => ({ ...pipe, x: pipe.x - PIPE_SPEED * deltaTime }))
          .filter(pipe => pipe.x > -200);

        // Spawn new pipe
        if (updatedPipes.length > 0) {
          const lastPipe = updatedPipes[updatedPipes.length - 1];
          if (lastPipe.x < screenWidth + PIPE_SPACING) {
              updatedPipes.push(spawnPipe(lastPipe.x + PIPE_SPACING, lastPipe.topHeight));
          }
        } else {
            updatedPipes.push(spawnPipe(screenWidth + 200));
        }

        // Collision & Scoring
        updatedPipes.forEach(pipe => {
          const birdX = 100; 
          
          // Score detection
          if (!pipe.passed && pipe.x < birdX) {
            pipe.passed = true;
            setScore(s => s + 1);
          }

          // Collision detection
          if (Math.abs(pipe.x + 30 - birdX) < (BIRD_RADIUS + 30)) { 
            if (posRef.current.y - BIRD_RADIUS < pipe.topHeight || 
                posRef.current.y + BIRD_RADIUS > pipe.topHeight + GAP_SIZE) {
              setGameState('GAME_OVER');
            }
          }
        });

        pipesRef.current = updatedPipes;
        setPipes(updatedPipes);
      }
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(update);
  }, [gameState, throttleInput, beginPlaying, spawnPipe, screenWidth]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [update]);

  return {
    gameState,
    score,
    yPos,
    pipes,
    countdownValue,
    startGame,
  };
};
