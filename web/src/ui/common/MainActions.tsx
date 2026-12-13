import { navigate } from '../../router';
import { TopAction } from './TopAction';

/** Library and Settings buttons for the `TopBar` actions of the four main tabs. */
export function MainActions() {
  return (
    <>
      <TopAction icon="library" label="Library" onClick={() => navigate('/library')} />
      <TopAction icon="settings" label="Settings" onClick={() => navigate('/settings')} />
    </>
  );
}
