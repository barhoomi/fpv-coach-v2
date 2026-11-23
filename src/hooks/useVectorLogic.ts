import { useState, useEffect, useCallback, useRef } from 'react';

export type GameState = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface VectorLogicProps {
  throttleInput: number; // 0 to 1
  pitchInput: number; // -1 to 1 (controls pitch angle)
  screenWidth: number;
  screenHeight: number;
}

interface Pipe {
  worldX: number;
  topHeight: number;
  passed: boolean;
  gapSize: number;
  type: 'PIPE' | 'KEYHOLE' | 'WIND_TUNNEL';
  keyholeAngle?: number; // For KEYHOLE type
  length?: number; // For WIND_TUNNEL type
}

export const useVectorLogic = ({ throttleInput, pitchInput, screenWidth, screenHeight }: VectorLogicProps) => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  
  // Constants
  const GRAVITY = 600; // pixels/s^2 (downward gravity pull)
  const MAX_THRUST = 2000; // pixels/s^2 (hover is around 30% throttle)
  const DRAG = 0.0012; // Quadratic drag coefficient
  const BASE_ROTATION_SPEED = 240 * Math.PI / 180; // Rad/s (maximum angular velocity at stick full deflection)
  
  const PIPE_SPACING = 450;
  const BIRD_RADIUS = 15;
  const START_Y = screenHeight - 80;

  // Physics State Refs
  const posRef = useRef({ 
    y: START_Y, 
    worldX: 180, // Start aligned with the camera target
    vx: 120, // Start with a gentle initial forward velocity
    vy: 0, 
    angle: 0 
  });
  
  // Rendering positions
  const [yPos, setYPos] = useState(START_Y);
  const [droneX, setDroneX] = useState(100);
  const [cameraX, setCameraX] = useState(0);
  
  const pipesRef = useRef<Pipe[]>([]);
  const [pipes, setPipes] = useState<Pipe[]>([]);

  const cameraRef = useRef(0);
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Procedural references
  const pipesSpawnedRef = useRef(0);
  const phaseOffsetRef = useRef(0);

  const spawnPipe = useCallback((
    worldX: number, 
    currentScore: number, 
    index: number,
    overrideType?: 'LOW' | 'HIGH' | 'KEYHOLE' | 'WIND_TUNNEL' | 'PIPE'
  ): Pipe => {
    const difficulty = Math.min(1.0, currentScore / 20);
    const currentGapSize = Math.max(120, 160 - difficulty * 40); // gap shrinks from 160 to 120
    const minHeight = 40;
    
    let type: 'PIPE' | 'KEYHOLE' | 'WIND_TUNNEL' = 'PIPE';
    let topHeight = 0;
    let gapSize = currentGapSize;
    let keyholeAngle: number | undefined;
    let length: number | undefined;

    // Determine obstacle type layout
    const actualType = overrideType || 'PIPE';

    if (actualType === 'LOW') {
      type = 'PIPE';
      topHeight = screenHeight - 20 - 40 - 120; // Low opening gate
      gapSize = 120;
    } else if (actualType === 'HIGH') {
      type = 'PIPE';
      topHeight = 40; // High opening gate
      gapSize = 120;
    } else if (actualType === 'KEYHOLE') {
      type = 'KEYHOLE';
      // Tilted slot angle between 20 and 40 degrees (positive or negative)
      keyholeAngle = (Math.random() > 0.5 ? 1 : -1) * (20 + Math.random() * 20) * Math.PI / 180;
      const minCenter = minHeight + gapSize / 2;
      const maxCenter = screenHeight - 20 - minHeight - gapSize / 2;
      const gapCenter = minCenter + Math.random() * (maxCenter - minCenter);
      topHeight = gapCenter - gapSize / 2;
    } else if (actualType === 'WIND_TUNNEL') {
      type = 'WIND_TUNNEL';
      topHeight = 80;
      gapSize = screenHeight - 100; // Tall tunnel corridor
      length = 350; // Tunnel length in pixels
    } else {
      // Standard smooth pipe track using fractal sine wave
      type = 'PIPE';
      const t = index * 0.85 + phaseOffsetRef.current;
      const noiseVal = 0.5 * Math.sin(t) +
                       0.3 * Math.sin(t * 2.1 + 1.3) +
                       0.15 * Math.sin(t * 4.3 + 2.7) +
                       0.05 * Math.sin(t * 7.9 + 4.1);
      
      const normalizedNoise = noiseVal / 2.0; // [-0.5, 0.5]
      
      const minCenter = minHeight + gapSize / 2;
      const maxCenter = screenHeight - 20 - minHeight - gapSize / 2;
      const baseCenter = screenHeight / 2;
      
      const maxAmplitude = (maxCenter - minCenter) * 0.75;
      const amplitude = (1 - difficulty) * 50 + difficulty * maxAmplitude;
      
      let gapCenter = baseCenter + normalizedNoise * amplitude;
      gapCenter = Math.max(minCenter, Math.min(maxCenter, gapCenter));
      topHeight = gapCenter - gapSize / 2;
    }
    
    return { worldX, topHeight, gapSize, type, keyholeAngle, length, passed: false };
  }, [screenHeight, START_Y]);

  const beginPlaying = useCallback(() => {
    setGameState('PLAYING');
  }, []);

  const startGame = useCallback(() => {
    setScore(0);
    const startY = screenHeight - 80;
    posRef.current = { 
      y: startY, 
      worldX: 180, 
      vx: 120, 
      vy: 0, 
      angle: 0 
    };
    setYPos(startY);
    setDroneX(180);
    cameraRef.current = 0;
    setCameraX(0);
    lastTimeRef.current = null;
    phaseOffsetRef.current = Math.random() * 1000;
    pipesSpawnedRef.current = 0;
    
    // Pre-spawn initial pipes starting at worldX = 600 (Easy start with standard pipes)
    const initialPipes: Pipe[] = [];
    const firstPipeWorldX = 600;
    
    for (let i = 0; i < 4; i++) {
        const pipe = spawnPipe(firstPipeWorldX + i * PIPE_SPACING, 0, pipesSpawnedRef.current++);
        initialPipes.push(pipe);
    }
    
    pipesRef.current = initialPipes;
    setPipes(initialPipes);

    setGameState('COUNTDOWN');
    setCountdownValue(2.0); // 2 seconds total (1s Ready, 1s Go)
  }, [spawnPipe, screenHeight, START_Y]);

  const update = useCallback((time: number) => {
    if (lastTimeRef.current !== null) {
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
        // 1. Acro Mode (Rate Control) pitch dynamics
        const rotationRate = pitchInput * BASE_ROTATION_SPEED;
        posRef.current.angle += rotationRate * deltaTime;
        
        // Wrap angle between [-PI, PI] to keep rotation state clean
        if (posRef.current.angle > Math.PI) {
          posRef.current.angle -= 2 * Math.PI;
        } else if (posRef.current.angle < -Math.PI) {
          posRef.current.angle += 2 * Math.PI;
        }
        
        // 2. Vector Thrust components
        const thrustMagnitude = throttleInput * MAX_THRUST;
        const thrustX = thrustMagnitude * Math.sin(posRef.current.angle); // pushes forward
        const thrustY = -thrustMagnitude * Math.cos(posRef.current.angle); // pushes upward (negative Y)
        
        // 3. Accelerations (downward-positive coordinate system)
        let ax = thrustX;
        let ay = GRAVITY + thrustY;
        
        // Apply wind tunnel force if drone is inside a headwind tunnel
        let inWindTunnel = false;
        pipesRef.current.forEach(obs => {
          if (obs.type === 'WIND_TUNNEL') {
            const droneWorldX = posRef.current.worldX;
            if (droneWorldX >= obs.worldX && droneWorldX <= obs.worldX + (obs.length || 0)) {
              inWindTunnel = true;
            }
          }
        });

        if (inWindTunnel) {
          ax -= 380; // Apply 380px/s^2 headwind decelerating the drone horizontally!
        }

        // 4. Update velocity vector
        posRef.current.vx += ax * deltaTime;
        posRef.current.vy += ay * deltaTime;
        
        // 5. Quadratic Drag acting against the composite speed direction
        const speed = Math.sqrt(posRef.current.vx * posRef.current.vx + posRef.current.vy * posRef.current.vy);
        if (speed > 0) {
          posRef.current.vx -= DRAG * posRef.current.vx * speed * deltaTime;
          posRef.current.vy -= DRAG * posRef.current.vy * speed * deltaTime;
        }
        
        // 6. Update position coordinates
        posRef.current.worldX += posRef.current.vx * deltaTime;
        posRef.current.y += posRef.current.vy * deltaTime;
        
        // 7. Scroll Camera
        // Camera smoothly follows the drone horizontally (no auto-scroll force, removing death wall)
        cameraRef.current += (posRef.current.worldX - 180 - cameraRef.current) * 3.5 * deltaTime;
        setCameraX(cameraRef.current);
        
        // 8. Bounding checks (colliding with ceiling or floor, no scroll-lock crash)
        if (posRef.current.y < BIRD_RADIUS || posRef.current.y > screenHeight - 20 - BIRD_RADIUS) {
          setGameState('GAME_OVER');
        }
        
        setYPos(posRef.current.y);
        const visualX = posRef.current.worldX - cameraRef.current;
        setDroneX(visualX);

        // 9. Pipes layout updates
        // Filter out pipes that scrolled far off screen left
        const updatedPipes = pipesRef.current
          .filter(pipe => pipe.worldX + (pipe.length || 0) - cameraRef.current > -200);

        // Spawning new pipes ahead
        if (updatedPipes.length > 0) {
          const lastPipe = updatedPipes[updatedPipes.length - 1];
          const lastPipeEndX = lastPipe.worldX + (lastPipe.length || 0);
          
          if (lastPipeEndX - cameraRef.current < screenWidth + PIPE_SPACING) {
              const nextIndex = pipesSpawnedRef.current++;
              
              if (score >= 3 && Math.random() < 0.28) {
                // Spawn Power Loop (Close proximity Low-High sequence)
                updatedPipes.push(spawnPipe(lastPipeEndX + PIPE_SPACING, score, nextIndex, 'LOW'));
                updatedPipes.push(spawnPipe(lastPipeEndX + PIPE_SPACING + 220, score, nextIndex + 1, 'HIGH'));
                pipesSpawnedRef.current++;
              } else {
                // Spawn standard procedural pipe, tilted keyhole, or wind tunnel
                const r = Math.random();
                let typeToSpawn: 'PIPE' | 'KEYHOLE' | 'WIND_TUNNEL' = 'PIPE';
                
                if (score >= 3) {
                  if (r < 0.45) typeToSpawn = 'KEYHOLE';
                  else if (r < 0.75) typeToSpawn = 'WIND_TUNNEL';
                }
                updatedPipes.push(spawnPipe(lastPipeEndX + PIPE_SPACING, score, nextIndex, typeToSpawn));
              }
          }
        } else {
            updatedPipes.push(spawnPipe(cameraRef.current + screenWidth + 200, score, pipesSpawnedRef.current++));
        }

        // Collision & Scoring
        updatedPipes.forEach(pipe => {
          // Score detection: drone worldX passes pipe worldX
          if (!pipe.passed && pipe.worldX < posRef.current.worldX) {
            pipe.passed = true;
            setScore(s => s + 1);
          }

          // Collision detection
          if (Math.abs(pipe.worldX - posRef.current.worldX) < (BIRD_RADIUS + 30)) { 
            if (pipe.type === 'KEYHOLE') {
              const gapCenter = pipe.topHeight + pipe.gapSize / 2;
              const angleTolerance = 20 * Math.PI / 180; // Must align within 20 degrees
              const heightTolerance = pipe.gapSize / 2 - BIRD_RADIUS - 8; // Narrow slot tolerance
              
              const verticalDist = Math.abs(posRef.current.y - gapCenter);
              
              let angleDiff = Math.abs(posRef.current.angle - (pipe.keyholeAngle ?? 0));
              if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff; // Shortest rotation path
              
              if (verticalDist > heightTolerance || angleDiff > angleTolerance) {
                setGameState('GAME_OVER');
              }
            } else {
              // Standard PIPE or WIND_TUNNEL slot bounding collision
              if (posRef.current.y - BIRD_RADIUS < pipe.topHeight || 
                  posRef.current.y + BIRD_RADIUS > pipe.topHeight + pipe.gapSize) {
                setGameState('GAME_OVER');
              }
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
  }, [gameState, throttleInput, pitchInput, beginPlaying, spawnPipe, screenWidth, screenHeight, score, START_Y]);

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
    droneX,
    cameraX,
    pipes,
    countdownValue,
    droneAngle: posRef.current.angle,
    startGame,
  };
};
