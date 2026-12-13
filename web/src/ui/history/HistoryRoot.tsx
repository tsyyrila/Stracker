import { useEffect } from 'react';
import { navigate } from '../../router';
import { HistoryList } from './HistoryList';
import { SessionDetail } from './SessionDetail';

interface HistoryRootProps {
  segments: string[];
}

export function HistoryRoot({ segments }: HistoryRootProps) {
  const id = segments.length > 0 ? Number(segments[0]) : null;
  const valid = id !== null && Number.isInteger(id) && id > 0;
  const invalid = segments.length > 0 && !valid;

  useEffect(() => {
    if (invalid) navigate('/history', { replace: true });
  }, [invalid]);

  if (segments.length === 0) return <HistoryList />;
  if (valid) return <SessionDetail key={id} id={id} />;
  return null;
}
