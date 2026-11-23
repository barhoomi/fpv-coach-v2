import { useState, useEffect, useCallback, useRef } from 'react';

export type GameState = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface ThrottleLogicProps {
  throttleInput: number; // 0 to 1
  screenWidth: number;
  screenHeight: number;
}

interface Pipe {
  x: number;
  topHeight: number;
  passed: boolean;
  gapSize: number;
}

export const useThrottleLogic = ({ throttleInput, screenWidth, screenHeight }: ThrottleLogicProps) => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  
  // Constants
  const GRAVITY = 700; // pixels/s^2 (gives a punchier gravity acceleration)
  const MAX_THRUST = 2800; // pixels/s^2 (4:1 thrust-to-weight ratio, hover is at 25% throttle)
  const DRAG = 0.001; // Quadratic drag coefficient
  const MIN_PIPE_SPEED = 180; // pixels/s
  const MAX_PIPE_SPEED = 500; // pixels/s
  const SPEED_ACCEL = 2.5; // horizontal speed acceleration rate
  const PIPE_SPACING = 450;
  const BIRD_RADIUS = 15;
  
  const START_Y = screenHeight - 80; // Starting near the bottom, visually matched

  // Physics State (using Refs for high-frequency updates)
  const posRef = useRef({ y: START_Y, velocity: 0, forwardSpeed: MIN_PIPE_SPEED });
  const [yPos, setYPos] = useState(START_Y); // For rendering
  const pipesRef = useRef<Pipe[]>([]);
  const [pipes, setPipes] = useState<Pipe[]>([]);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Procedural track references
  const pipesSpawnedRef = useRef(0);
  const phaseOffsetRef = useRef(0);

  const spawnPipe = useCallback((x: number, currentScore: number, index: number) => {
    const difficulty = Math.min(1.0, currentScore / 15);
    const currentGapSize = Math.max(120, 160 - difficulty * 40); // gap shrinks from 160 to 120
    const minHeight = 40;
    
    // Multi-frequency fractal sine noise for smooth, wave-like track coordinates
    const t = index * 0.85 + phaseOffsetRef.current;
    const noiseVal = 0.5 * Math.sin(t) +
                     0.3 * Math.sin(t * 2.1 + 1.3) +
                     0.15 * Math.sin(t * 4.3 + 2.7) +
                     0.05 * Math.sin(t * 7.9 + 4.1); // Output range approx [-1.0, 1.0]
    
    const normalizedNoise = noiseVal / 2.0; // Scale to [-0.5, 0.5]

    // Base vertical center of the gap:
    // At difficulty = 0, start near the player's starting Y (START_Y - gap/2)
    // At difficulty = 1, shift the track towards the top-middle (screenHeight * 0.35)
    const startCenter = START_Y - currentGapSize / 2;
    const endCenter = screenHeight * 0.35 + currentGapSize / 2;
    const baseCenter = (1 - difficulty) * startCenter + difficulty * endCenter;

    // Amplitude (vertical range of height variations):
    // Starts very narrow (30px variation) to let the player lift off easily,
    // and scales up to 80% of the total vertical envelope at maximum difficulty.
    const minCenter = minHeight + currentGapSize / 2;
    const maxCenter = screenHeight - 20 - minHeight - currentGapSize / 2;
    const maxAmplitude = (maxCenter - minCenter) * 0.8;
    const amplitude = (1 - difficulty) * 30 + difficulty * maxAmplitude;

    // Calculate gap center using noise
    let gapCenter = baseCenter + normalizedNoise * amplitude;
    
    // Safe clamp to keep obstacles strictly within the screen bounds
    gapCenter = Math.max(minCenter, Math.min(maxCenter, gapCenter));
    
    const topHeight = gapCenter - currentGapSize / 2;
    
    return { x, topHeight, passed: false, gapSize: currentGapSize };
  }, [screenHeight, START_Y]);

  const beginPlaying = useCallback(() => {
    setGameState('PLAYING');
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    const startY = screenHeight - 80;
    posRef.current = { y: startY, velocity: 0, forwardSpeed: MIN_PIPE_SPEED };
    setYPos(startY);
    lastTimeRef.current = null; // Reset time tracking
    phaseOffsetRef.current = Math.random() * 1000; // Random phase seed for the session
    pipesSpawnedRef.current = 0;
    
    // Pre-spawn pipes starting closer to the player to populate the screen immediately
    const initialPipes: Pipe[] = [];
    const firstPipeX = 600; 
    
    for (let i = 0; i < 5; i++) {
        const pipe = spawnPipe(firstPipeX + i * PIPE_SPACING, 0, pipesSpawnedRef.current++);
        initialPipes.push(pipe);
    }
    
    pipesRef.current = initialPipes;
    setPipes(initialPipes);

    setGameState('COUNTDOWN');
    setCountdownValue(2.0); // 2 seconds total (1s Ready, 1s Go)
  }, [spawnPipe, screenHeight]);

  const update = useCallback((time: number) => {
    if (lastTimeRef.current !== null) {
      // Clamp deltaTime to a maximum of 0.1s to prevent numerical instability during lag/suspension
      const deltaTime = Math.min(0.1, (time - lastTimeRef.current) / 1000);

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
        // 1. Physics: Gravity and Thrust using standard downward-positive coordinates
        const thrust = throttleInput * MAX_THRUST;
        const acceleration = GRAVITY - thrust; // positive acceleration is downwards (gravity pulls down, thrust pushes up)
        
        // Update velocity
        posRef.current.velocity += acceleration * deltaTime;
        
        // Apply Quadratic Drag (F_drag = -c * v * |v|), which keeps initial acceleration high but bounds top speed
        const dragForce = DRAG * posRef.current.velocity * Math.abs(posRef.current.velocity);
        posRef.current.velocity -= dragForce * deltaTime;
        
        // Update position (positive velocity moves down)
        posRef.current.y += posRef.current.velocity * deltaTime;
        
        // Bounding check against floor and ceiling
        if (posRef.current.y < BIRD_RADIUS || posRef.current.y > screenHeight - 20 - BIRD_RADIUS) {
          setGameState('GAME_OVER');
        }
        setYPos(posRef.current.y);

        // Calculate dynamic forward speed based on throttle and score (difficulty)
        const difficulty = Math.min(1.0, score / 15);
        const baseMinSpeed = MIN_PIPE_SPEED + difficulty * 100;
        const baseMaxSpeed = MAX_PIPE_SPEED + difficulty * 150;
        const targetSpeed = baseMinSpeed + throttleInput * (baseMaxSpeed - baseMinSpeed);
        
        posRef.current.forwardSpeed += (targetSpeed - posRef.current.forwardSpeed) * SPEED_ACCEL * deltaTime;

        // 2. Pipes and Collision
        const updatedPipes = pipesRef.current
          .map(pipe => ({ ...pipe, x: pipe.x - posRef.current.forwardSpeed * deltaTime }))
          .filter(pipe => pipe.x > -200);

        // Spawn new pipe
        if (updatedPipes.length > 0) {
          const lastPipe = updatedPipes[updatedPipes.length - 1];
          if (lastPipe.x < screenWidth + PIPE_SPACING) {
              updatedPipes.push(spawnPipe(lastPipe.x + PIPE_SPACING, score, pipesSpawnedRef.current++));
          }
        } else {
            updatedPipes.push(spawnPipe(screenWidth + 200, score, pipesSpawnedRef.current++));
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
                posRef.current.y + BIRD_RADIUS > pipe.topHeight + pipe.gapSize) {
              setGameState('GAME_OVER');
            }
          }
        });

        pipesRef.current = updatedPipes;
        setPipes(updatedPipes);
      }
    } else {
      lastTimeRef.current = time;
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(update);
  }, [gameState, throttleInput, beginPlaying, spawnPipe, screenWidth, screenHeight, score]);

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
