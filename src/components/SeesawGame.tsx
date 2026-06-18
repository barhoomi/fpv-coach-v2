import type { GamepadState } from '../hooks/useGamepad';
import type { ControllerMapping } from '../utils/mapping';
import { getNormalizedInput } from '../utils/mapping';
import { useSeesawLogic } from '../hooks/useSeesawLogic';
import SeesawGameCanvas from './SeesawCanvas';
import SeesawStats from './SeesawStats';
import { useEffect, useState, useRef } from 'react';

interface SeesawGameProps {
  gamepad: GamepadState;
  mapping: ControllerMapping;
  highScore: number;
  onGameOver: (score: number) => void;
}

export interface GameSession {
  score: number;
  levelsCleared: number;
  precision: number;
  maxCombo: number;
  timestamp: number;
}

const SeesawGame = ({ gamepad, mapping, highScore, onGameOver }: SeesawGameProps) => {
  const [history, setHistory] = useState<GameSession[]>(() => {
    try {
      const saved = localStorage.getItem('seesaw_history');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      
      if (Array.isArray(parsed)) {
        // Migration and Sanitization
        let cleaned: GameSession[] = [];
        
        if (parsed.length > 0 && typeof parsed[0] === 'number') {
          // Legacy format migration
          const uniqueScores = (parsed as number[]).filter((s, i) => s !== parsed[i - 1] && !isNaN(s));
          cleaned = uniqueScores.map(s => ({
            score: s,
            levelsCleared: 0,
            precision: 0,
            maxCombo: 0,
            timestamp: Date.now()
          }));
        } else {
          // Object format sanitization
          cleaned = (parsed as GameSession[]).filter(s => 
            s && 
            !isNaN(s.score) && 
            s.score !== null &&
            // Also filter out the consecutive duplicate bug entries
            (cleaned.length === 0 || s.score !== cleaned[cleaned.length - 1].score)
          );
        }
        
        // Final sanity check for NaN in any session field
        cleaned = cleaned.filter(s => !isNaN(s.score) && !isNaN(s.precision) && !isNaN(s.levelsCleared));
        
        return cleaned.slice(-20);
      }
      return [];
    } catch (e) {
      return [];
    }
  });
  const hasRecordedRef = useRef(false);

  const input = getNormalizedInput(gamepad.axes, mapping);
  const { 
    gameState, 
    score, 
    timeLeft, 
    totalDuration,
    holdTime, 
    holdRequired, 
    currentAngle, 
    startGame, 
    tolerance,
    lastPointsEarned,
    lastScoreTimestamp,
    combo,
    maxCombo,
    countdownValue,
    togglePause,
    telemetry,
    markers,
    offset
  } = useSeesawLogic({
    yawInput: input.yaw,
  });

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'r') {
        startGame();
      } else if (key === 'p' || key === 'escape') {
        togglePause();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [startGame, togglePause]);

  // Reset recording flag when game starts
  useEffect(() => {
    if (gameState === 'PLAYING') {
      hasRecordedRef.current = false;
    }
  }, [gameState]);

  // Notify parent of high score on game over
  useEffect(() => {
    if (gameState === 'GAME_OVER' && !hasRecordedRef.current) {
      hasRecordedRef.current = true;
      onGameOver(score);
      
      const totalLevels = markers.length;
      const perfects = markers.filter(m => m.points >= 3).length;
      const accuracyPct = totalLevels > 0 ? Math.round((perfects / totalLevels) * 100) : 0;

      const session: GameSession = {
        score,
        levelsCleared: totalLevels,
        precision: accuracyPct,
        maxCombo,
        timestamp: Date.now()
      };

      // Update local history stack
      setHistory(prevStack => {
        const newStack = [...prevStack, session].slice(-20); 
        localStorage.setItem('seesaw_history', JSON.stringify(newStack));
        return newStack;
      });
    }
  }, [gameState, score, onGameOver, markers, maxCombo]);

  if (!gamepad.connected) {
    return (
      <div className="canvas-container">
        <div className="game-overlay">
          <h2>Controller Disconnected</h2>
          <p>Please reconnect your FPV controller to play.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="canvas-container game-view">
      <SeesawGameCanvas 
        angle={currentAngle} 
        offset={offset}
        timeLeft={timeLeft} 
        totalDuration={totalDuration}
        holdTime={holdTime}
        holdRequired={holdRequired}
        score={score} 
        gameState={gameState}
        tolerance={tolerance}
        lastPointsEarned={lastPointsEarned}
        lastScoreTimestamp={lastScoreTimestamp}
        combo={combo}
        countdownValue={countdownValue}
      />
      
      {gameState === 'IDLE' && (
        <div className="game-overlay">
          <h2>Seesaw Time Attack</h2>
          <p>Get as many points as you can in <strong>30 seconds</strong>!</p>
          <p>Use your <strong>YAW</strong> stick to level the horizon.</p>
          <button className="start-btn" onClick={startGame}>START 30s CHALLENGE</button>
        </div>
      )}

      {gameState === 'PAUSED' && (
        <div className="game-overlay paused-overlay">
          <h2>GAME PAUSED</h2>
          <p>Take a breath, then get back to it.</p>
          <button className="start-btn" onClick={togglePause}>RESUME GAME</button>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <SeesawStats 
          score={score}
          highScore={highScore}
          telemetry={telemetry}
          markers={markers}
          totalDuration={totalDuration}
          onRestart={startGame}
          history={history}
          maxCombo={maxCombo}
        />
      )}
    </div>
  );
};

export default SeesawGame;
