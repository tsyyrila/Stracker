import { useEffect, useState } from 'react';
import { MonoText } from '../common/MonoText';
import styles from './ElapsedClock.module.css';
import { elapsedText } from './format';

interface ElapsedClockProps {
  /** Epoch ms. */
  startedAt: number;
}

/** Elapsed time since a start instant, ticking on whole seconds. */
export function ElapsedClock({ startedAt }: ElapsedClockProps) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Each timeout is aimed at the next whole second of the elapsed time, so setTimeout drift does not accumulate.
    const tick = () => {
      const current = Date.now();
      setNow(current);
      timer = setTimeout(tick, 1000 - ((((current - startedAt) % 1000) + 1000) % 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [startedAt]);

  return <MonoText text={elapsedText((now - startedAt) / 1000)} className={styles.clock} />;
}
