// Lazy wrapper so the 3D engine only downloads on screens that show a character.
import { Suspense, lazy } from 'react';

const Character3D = lazy(() => import('./Character3D.jsx'));

export default function Body3D({ height = 360, ...props }) {
  return (
    <Suspense fallback={<div className="char3d loading" style={{ height }}><div className="spinner" role="status" aria-label="Loading 3D model" /></div>}>
      <Character3D height={height} {...props} />
    </Suspense>
  );
}

export const LEVEL_NAMES = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', professional: 'Professional' };
