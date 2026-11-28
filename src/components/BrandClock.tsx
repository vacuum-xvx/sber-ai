import { useEffect, useState } from 'react';
import './BrandClock.css';

const dialMarks = Array.from({ length: 12 }, (_, index) => index);
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const preciseTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function BrandClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: number;
    function tick() {
      const current = new Date();
      setNow(current);
      timer = window.setTimeout(tick, 1000 - current.getMilliseconds());
    }
    function resync() {
      window.clearTimeout(timer);
      tick();
    }
    tick();
    document.addEventListener('visibilitychange', resync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', resync);
    };
  }, []);

  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hands = [
    { name: 'hour', angle: (now.getHours() % 12) * 30 + minutes / 2 },
    { name: 'minute', angle: minutes * 6 },
    { name: 'second', angle: seconds * 6 },
  ];

  return (
    <time className="brand-clock" dateTime={preciseTimeFormat.format(now)} title={`Местное время · ${timeFormat.format(now)}`}>
      <span className="sr-only">Местное время {timeFormat.format(now)}</span>
      <span className="brand-clock__dial" aria-hidden="true">
        {dialMarks.map((mark) => (
          <span className="brand-clock__mark" data-cardinal={mark % 3 === 0} key={mark}
            style={{ transform: `rotate(${mark * 30}deg)` }} />
        ))}
        {hands.map(({ name, angle }) => (
          <span className={`brand-clock__sweep brand-clock__sweep--${name}`} key={name}>
            <span className={`brand-clock__hand brand-clock__hand--${name}`} style={{ transform: `rotate(${angle}deg)` }} />
          </span>
        ))}
        <span className="brand-clock__pin" />
      </span>
    </time>
  );
}
