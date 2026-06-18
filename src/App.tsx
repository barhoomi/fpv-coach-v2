import { useState, useEffect } from 'react';
import { useGamepad } from './hooks/useGamepad';
import SettingsView from './components/SettingsView';
import SeesawGame from './components/SeesawGame';
import ThrottleGame from './components/ThrottleGame';
import { DEFAULT_MAPPING } from './utils/mapping';
import type { ControllerMapping } from './utils/mapping';
import './App.css';

const STORAGE_KEY = 'fpv-coach-v2-mapping';
const HIGHSCORE_KEY = 'fpv-coach-v2-highscore';
type View = 'settings' | 'seesaw' | 'throttle';

function App() {
  const gamepad = useGamepad();
  const { connected } = gamepad;
  const [currentView, setCurrentView] = useState<View>('settings');
  
  // Mapping persistence
  const [mapping, setMapping] = useState<ControllerMapping>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    try {
      if (saved) {
        const parsed = JSON.parse(saved);
        // Basic migration check for rates
        if (!parsed.rates) {
          return { ...DEFAULT_MAPPING, ...parsed, rates: DEFAULT_MAPPING.rates };
        }
        return parsed;
      }
    } catch (e) {
      console.error("Failed to parse saved mapping", e);
    }
    return DEFAULT_MAPPING;
  });

  // High score persistence
  const [highScore, setHighScore] = useState<number>(() => {
    const saved = localStorage.getItem(HIGHSCORE_KEY);
    return saved ? parseInt(saved) : 0;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mapping));
  }, [mapping]);

  const handleGameOver = (newScore: number) => {
    if (newScore > highScore) {
      setHighScore(newScore);
      localStorage.setItem(HIGHSCORE_KEY, newScore.toString());
    }
  };

  return (
    <div className="app-container">
      <header>
        <div className="header-left">
          <h1>FPV Coach v2</h1>
          <nav>
            <button 
              className={`nav-btn ${currentView === 'settings' ? 'active' : ''}`}
              onClick={() => setCurrentView('settings')}
            >
              CONTROLLER SETTINGS
            </button>
            <button 
              className={`nav-btn ${currentView === 'seesaw' ? 'active' : ''}`}
              onClick={() => setCurrentView('seesaw')}
            >
              YAW GAME
            </button>
            <button 
              className={`nav-btn ${currentView === 'throttle' ? 'active' : ''}`}
              onClick={() => setCurrentView('throttle')}
            >
              THROTTLE GAME
            </button>
          </nav>
        </div>
        <div className="status-bar">
          Gamepad: {connected ? (
            <span className="status-connected">Connected ({gamepad.id})</span>
          ) : (
            <span className="status-disconnected">Disconnected</span>
          )}
        </div>
      </header>
      
      <main>
        {currentView === 'settings' && (
          <SettingsView 
            gamepad={gamepad} 
            mapping={mapping} 
            onMappingChange={setMapping} 
          />
        )}
        {currentView === 'seesaw' && (
          <SeesawGame 
            gamepad={gamepad} 
            mapping={mapping} 
            highScore={highScore}
            onGameOver={handleGameOver}
          />
        )}
        {currentView === 'throttle' && (
          <ThrottleGame
            gamepad={gamepad}
            mapping={mapping}
          />
        )}
      </main>

      <footer>
        <p>
          {currentView === 'settings' 
            ? "Configure your channels and RC rates. Settings are saved automatically." 
            : currentView === 'seesaw'
            ? "Yaw: Level the horizon! Points are tiered based on accuracy. High Score: " + highScore
            : "Throttle: Fly between the pipes! Control altitude with your throttle stick."}
        </p>
      </footer>
    </div>
  );
}

export default App;
