import React, { useEffect, useRef, useState } from 'react';

interface RollingNumberProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({
  value,
  formatter,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const [pulseClass, setPulseClass] = useState('');
  const currentRef = useRef(value);
  const rafRef = useRef(0);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = value;
    if (Math.abs(endVal - startVal) < 0.5) {
      currentRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    if (endVal > startVal) {
      setPulseClass('scale-[1.06] brightness-125');
    } else {
      setPulseClass('scale-[0.97]');
    }
    const clearFlash = window.setTimeout(() => setPulseClass(''), 260);

    const startTime = performance.now();
    const duration = 480;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        currentRef.current = endVal;
        setDisplay(endVal);
      }
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(clearFlash);
    };
  }, [value]);

  return (
    <span className={`inline-block transition-transform duration-200 ${pulseClass} ${className}`}>
      {formatter(display)}
    </span>
  );
};
