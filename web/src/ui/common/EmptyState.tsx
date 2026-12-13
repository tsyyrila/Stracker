import styles from './EmptyState.module.css';

interface EmptyStateProps {
  text: string;
}

/** Centered grey message for empty lists. */
export function EmptyState({ text }: EmptyStateProps) {
  return <p className={styles.empty}>{text}</p>;
}
