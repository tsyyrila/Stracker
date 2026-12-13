import styles from './SectionHeader.module.css';

interface SectionHeaderProps {
  text: string;
}

/** Small uppercase heading above a group of rows. */
export function SectionHeader({ text }: SectionHeaderProps) {
  return <h2 className={styles.header}>{text}</h2>;
}
