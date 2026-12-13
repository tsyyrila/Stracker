import { classNames } from '../common/classNames';
import { Icon } from '../common/Icon';
import { LogRow } from '../common/LogRow';
import styles from './LinkRow.module.css';

interface LinkRowProps {
  label: string;
  hint: string;
  onClick: () => void;
  disabled?: boolean;
}

/** Row that opens another screen: stacked label and hint, chevron on the right. */
export function LinkRow({ label, hint, onClick, disabled = false }: LinkRowProps) {
  return (
    <LogRow onClick={disabled ? () => {} : onClick} className={classNames(disabled && styles.disabled)}>
      <span className={styles.text}>
        <span>{label}</span>
        <span className={styles.hint}>{hint}</span>
      </span>
      <Icon name="chevron-right" size={20} />
    </LogRow>
  );
}
