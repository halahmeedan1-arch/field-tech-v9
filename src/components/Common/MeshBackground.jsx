import React, { useMemo } from 'react';

// خلفية متحركة خلف كامل التطبيق: كرات ضوء كبيرة + نقاط ملونة صغيرة تطفو باستمرار.
// جميع الألوان مأخوذة من متغيرات CSS (--orb-1/2/3) التي يتحكم بها المستخدم من الإعدادات.
const DOT_COUNT = 22;

const MeshBackground = () => {
  const dots = useMemo(
    () =>
      Array.from({ length: DOT_COUNT }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        size: 3 + Math.random() * 6,
        duration: 14 + Math.random() * 16,
        delay: -Math.random() * 20,
        colorVar: `var(--orb-${(i % 3) + 1})`,
        opacity: 0.35 + Math.random() * 0.45,
        drift: (Math.random() - 0.5) * 120,
      })),
    []
  );

  return (
    <div className="mesh-bg" aria-hidden="true">
      <div
        className="mesh-orb w-[420px] h-[420px] top-[-120px] right-[-100px] animate-orb-float-1"
        style={{ background: 'var(--orb-1)' }}
      />
      <div
        className="mesh-orb w-[380px] h-[380px] bottom-[-140px] left-[-100px] animate-orb-float-2"
        style={{ background: 'var(--orb-2)' }}
      />
      <div
        className="mesh-orb w-[300px] h-[300px] top-1/3 left-1/3 opacity-20 animate-orb-float-3"
        style={{ background: 'var(--orb-3)' }}
      />

      {dots.map((dot) => (
        <span
          key={dot.id}
          className="floating-dot"
          style={{
            left: `${dot.left}%`,
            width: dot.size,
            height: dot.size,
            background: dot.colorVar,
            opacity: dot.opacity,
            animationDuration: `${dot.duration}s`,
            animationDelay: `${dot.delay}s`,
            '--dot-drift': `${dot.drift}px`,
          }}
        />
      ))}
    </div>
  );
};

export default MeshBackground;
