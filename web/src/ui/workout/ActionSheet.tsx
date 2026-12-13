import { LogRow } from '../common/LogRow';
import { Sheet } from '../common/Sheet';
import styles from './ActionSheet.module.css';

export interface SheetAction {
  label: string;
  onClick: () => void;
  danger?: boolean;
}

interface ActionSheetProps {
  open: boolean;
  title: string;
  actions: SheetAction[];
  onClose: () => void;
}

/** Bottom sheet listing actions; choosing one closes the sheet and runs it. */
export function ActionSheet({ open, title, actions, onClose }: ActionSheetProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {actions.map((action) => (
        <LogRow
          key={action.label}
          onClick={() => {
            action.onClick();
            onClose();
          }}
        >
          <span className={action.danger ? styles.danger : undefined}>{action.label}</span>
        </LogRow>
      ))}
    </Sheet>
  );
}
