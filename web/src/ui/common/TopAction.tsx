import { classNames } from './classNames';
import { Icon, type IconName } from './Icon';
import styles from './TopAction.module.css';

interface TopActionProps {
  icon: IconName;
  /** aria-label; there is no visible text. */
  label: string;
  onClick: () => void;
  className?: string;
}

/** 44 px icon button for `TopBar` actions and the back button. */
export function TopAction({ icon, label, onClick, className }: TopActionProps) {
  return (
    <button type="button" className={classNames(styles.action, className)} aria-label={label} onClick={onClick}>
      <Icon name={icon} size={22} />
    </button>
  );
}
