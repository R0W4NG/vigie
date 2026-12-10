import { useEffect, useState } from 'react';

import { useApp } from '../context/AppContext';

// Recharts dessine en SVG et a besoin de vraies couleurs (pas de variables CSS).
// On lit donc les couleurs du thème actif et on les relit quand le thème change.

const read = () => {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    gain: v('--vigie-gain', '#0f9d6b'),
    loss: v('--vigie-loss', '#d9434f'),
    primary: v('--ion-color-primary', '#0b1f3a'),
    accent: v('--vigie-accent', '#3b82f6'),
    grid: v('--vigie-grid', '#e5e7eb'),
    text: v('--vigie-muted', '#6b7280'),
    surface: v('--vigie-card', '#ffffff'),
    palette: [
      v('--vigie-c1', '#2563eb'),
      v('--vigie-c2', '#0f9d6b'),
      v('--vigie-c3', '#f59e0b'),
      v('--vigie-c4', '#8b5cf6'),
      v('--vigie-c5', '#ec4899'),
      v('--vigie-c6', '#14b8a6'),
      v('--vigie-c7', '#64748b'),
    ],
  };
};

export const useChartColors = () => {
  const { settings } = useApp();
  const [colors, setColors] = useState(read);
  useEffect(() => {
    // On attend que la classe du thème soit appliquée sur <html>
    const frame = requestAnimationFrame(() => setColors(read()));
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setColors(read());
    media.addEventListener('change', onChange);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener('change', onChange);
    };
  }, [settings.theme]);
  return colors;
};
