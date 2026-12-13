import { CsvImportScreen } from './CsvImportScreen';
import { OneRmScreen } from './OneRmScreen';
import { SettingsMain } from './SettingsMain';

export function SettingsRoot({ segments }: { segments: string[] }) {
  if (segments[0] === 'one-rm') return <OneRmScreen />;
  if (segments[0] === 'csv-import') return <CsvImportScreen />;
  return <SettingsMain />;
}
