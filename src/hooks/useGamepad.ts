import { useState, useEffect, useCallback, useRef } from 'react';

export interface GamepadState {
  connected: boolean;
  id: string;
  axes: number[];
  buttons: boolean[];
  lastMovedAxis: number | null;
}

export const useGamepad = () => {
  const [gamepadState, setGamepadState] = useState<GamepadState>({
    connected: false,
    id: '',
    axes: [],
    buttons: [],
    lastMovedAxis: null,
  });

  const requestRef = useRef<number | null>(null);
  const prevAxesRef = useRef<number[]>([]);

  const updateGamepad = useCallback(() => {
    const gamepads = navigator.getGamepads();
    let gp: Gamepad | null = null;
    
    // Traditional loop is more robust across browsers than Array.from
    for (let i = 0; i < gamepads.length; i++) {
      if (gamepads[i]) {
        gp = gamepads[i];
        break;
      }
    }

    if (gp) {
      let movedAxis = null;
      const currentAxes = [...gp.axes];
      
      for (let i = 0; i < currentAxes.length; i++) {
        const diff = Math.abs(currentAxes[i] - (prevAxesRef.current[i] ?? 0));
        if (diff > 0.2) {
          movedAxis = i;
          break;
        }
      }
      
      prevAxesRef.current = currentAxes;

      // Only update state if something actually changed to save React performance
      // (Optimization: In a real flight sim, we'd use a ref for axes too, 
      // but for now, let's keep it simple and just ensure detection is robust)
      setGamepadState({
        connected: true,
        id: gp.id,
        axes: currentAxes,
        buttons: gp.buttons.map((b) => b.pressed),
        lastMovedAxis: movedAxis,
      });
    } else {
      setGamepadState((prev) => (prev.connected ? { ...prev, connected: false, lastMovedAxis: null } : prev));
    }

    requestRef.current = requestAnimationFrame(updateGamepad);
  }, []);

  useEffect(() => {
    const handleConnected = () => {
      console.log('Gamepad connection event triggered');
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      requestRef.current = requestAnimationFrame(updateGamepad);
    };

    const handleDisconnected = () => {
      console.log('Gamepad disconnection event triggered');
      setGamepadState({
        connected: false,
        id: '',
        axes: [],
        buttons: [],
        lastMovedAxis: null,
      });
    };

    window.addEventListener('gamepadconnected', handleConnected);
    window.addEventListener('gamepaddisconnected', handleDisconnected);

    // Initial check and keep loop running as some browsers are finicky with events
    requestRef.current = requestAnimationFrame(updateGamepad);

    return () => {
      window.removeEventListener('gamepadconnected', handleConnected);
      window.removeEventListener('gamepaddisconnected', handleDisconnected);
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [updateGamepad]);

  return gamepadState;
};
