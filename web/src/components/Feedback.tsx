import confetti from 'canvas-confetti';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { Title } from '../api/types';
import { FeedbackContext } from './feedback-context';
import { LevelUpModal } from './LevelUpModal';

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [levelUp, setLevelUp] = useState<{ level: number; title: Title } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const celebrate = useCallback((level: number, title: Title) => {
    setLevelUp({ level, title });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const colors = ['#8B95FF', '#5EE6C8', '#A9B1FF', '#E8EAF2', '#6AA8FF'];
      void confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, colors, zIndex: 1000 });
      setTimeout(() => void confetti({ particleCount: 80, angle: 60, spread: 70, origin: { x: 0 }, colors, zIndex: 1000 }), 250);
      setTimeout(() => void confetti({ particleCount: 80, angle: 120, spread: 70, origin: { x: 1 }, colors, zIndex: 1000 }), 400);
    }
  }, []);

  const toast = useCallback((text: string) => {
    setMessage(text);
    setTimeout(() => setMessage((current) => (current === text ? null : current)), 4000);
  }, []);

  const value = useMemo(() => ({ celebrate, toast }), [celebrate, toast]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {levelUp && <LevelUpModal level={levelUp.level} title={levelUp.title} onClose={() => setLevelUp(null)} />}
      <div className="toast" role="status" aria-live="polite" data-visible={message ? 'true' : 'false'}>
        {message}
      </div>
    </FeedbackContext.Provider>
  );
}
