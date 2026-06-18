import { useState, useEffect, useCallback, useRef } from 'react';

export type GameState = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface SeesawLogicProps {
  yawInput: number;
}

export interface TelemetryPoint {
  time: number;
  angle: number;
}

export interface ScoreMarker {
  time: number;
  points: number;
}

export const useSeesawLogic = ({ yawInput }: SeesawLogicProps) => {
  const [gameState, setGameState] = useState<GameState>('IDLE');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30.0);
  const [offset, setOffset] = useState(0);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [holdTime, setHoldTime] = useState(0);
  
  // Use Refs for performance-sensitive data tracking
  const telemetryRef = useRef<TelemetryPoint[]>([]);
  const markersRef = useRef<ScoreMarker[]>([]);
  
  // States only for the final summary to avoid re-renders during gameplay
  const [finalTelemetry, setFinalTelemetry] = useState<TelemetryPoint[]>([]);
  const [finalMarkers, setFinalMarkers] = useState<ScoreMarker[]>([]);
  const [lastPointsEarned, setLastPointsEarned] = useState<number | null>(null);
  const [lastScoreTimestamp, setLastScoreTimestamp] = useState<number>(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const isTransitioningRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const angleRef = useRef<number>(0);

  const MAX_ANGLE = 90;
  const TOLERANCE = 6;
  const HOLD_REQUIRED = 0.5;
  const GAME_DURATION = 30.0;
  const ROTATION_SPEED = 180;

  const startLevel = useCallback(() => {
    setOffset(0); 
    const direction = Math.random() > 0.5 ? 1 : -1;
    const minTilt = TOLERANCE + 4;
    const maxTilt = 90;
    const tilt = direction * (minTilt + Math.random() * (maxTilt - minTilt));
    
    angleRef.current = tilt;
    setCurrentAngle(tilt);
    setHoldTime(0);
    isTransitioningRef.current = false;
  }, [TOLERANCE]);

  const beginPlaying = useCallback(() => {
    setGameState('PLAYING');
    startTimeRef.current = performance.now();
    startLevel();
  }, [startLevel]);

  const startGame = useCallback(() => {
    setScore(0);
    setTimeLeft(GAME_DURATION);
    telemetryRef.current = [];
    markersRef.current = [];
    setFinalTelemetry([]);
    setFinalMarkers([]);
    setLastPointsEarned(null);
    setLastScoreTimestamp(0);
    setCombo(0);
    setMaxCombo(0);
    
    // Start Countdown
    setGameState('COUNTDOWN');
    setCountdownValue(2.0); // 2 seconds total (1s Ready, 1s Go)
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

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
        const gameTimeElapsed = (time - startTimeRef.current) / 1000;
        
        setTimeLeft((prev) => {
          const next = prev - deltaTime;
          if (next <= 0) {
            setGameState('GAME_OVER');
            // Sync refs to state ONLY when game is over
            setFinalTelemetry([...telemetryRef.current]);
            setFinalMarkers([...markersRef.current]);
            return 0;
          }
          return next;
        });

        const deltaAngle = yawInput * ROTATION_SPEED * deltaTime;
        angleRef.current = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angleRef.current + deltaAngle));
        
        const nextAngle = angleRef.current;
        setCurrentAngle(nextAngle);

        // Record telemetry in Ref (no re-render)
        telemetryRef.current.push({ time: gameTimeElapsed, angle: nextAngle });

        const isInside = Math.abs(nextAngle) < TOLERANCE;

        if (isInside && !isTransitioningRef.current) {
          setHoldTime((prev) => prev + deltaTime);
        } else if (!isInside) {
          setHoldTime(0);
        }
      } else if (gameState === 'PAUSED') {
        // Shift start time by the pause duration to maintain accurate telemetry time
        startTimeRef.current += (time - lastTimeRef.current);
      }
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(update);
  }, [gameState, yawInput, beginPlaying]);

  // Handle Level Completion
  useEffect(() => {
    if (gameState === 'PLAYING' && holdTime >= HOLD_REQUIRED && !isTransitioningRef.current) {
      isTransitioningRef.current = true;
      const gameTimeElapsed = (performance.now() - startTimeRef.current) / 1000;
      
      const finalError = Math.abs(angleRef.current);
      let points = 1;
      let newCombo = 0;

      if (finalError < 1) {
        newCombo = combo + 1;
        points = 3 + (newCombo - 1); // +1 bonus per combo level
        setMaxCombo(prev => Math.max(prev, newCombo));
      } else if (finalError < 3) {
        points = 2;
        newCombo = 0;
      } else {
        points = 1;
        newCombo = 0;
      }
      
      setCombo(newCombo);
      
      // Record marker in Ref (no re-render)
      markersRef.current.push({ time: gameTimeElapsed, points });
      
      setLastPointsEarned(points);
      setLastScoreTimestamp(performance.now());
      setScore((s) => s + points);
      startLevel();
    }
  }, [holdTime, startLevel, combo, gameState]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [update]);

  return {
    gameState,
    score,
    timeLeft,
    totalDuration: GAME_DURATION,
    holdTime,
    holdRequired: HOLD_REQUIRED,
    offset,
    currentAngle,
    startGame,
    tolerance: TOLERANCE,
    lastPointsEarned,
    lastScoreTimestamp,
    combo,
    maxCombo,
    countdownValue,
    togglePause,
    telemetry: finalTelemetry, // Only populated at GAME_OVER
    markers: finalMarkers,     // Only populated at GAME_OVER
  };
};
