import { useStore } from '../hooks/useStore';
import { ProgramDetail } from './ProgramDetail';
import { ProgramsHome } from './ProgramsHome';
import { programsTab } from './programsTab';
import { TemplateEditor } from './TemplateEditor';

interface ProgramRootProps {
  segments: string[];
}

/** Routes under /programs: the list, /program/:id and /template/:id. The tab is in a store so it survives navigation. */
export function ProgramRoot({ segments }: ProgramRootProps) {
  const tab = useStore(programsTab);

  const id = Number(segments[1]);
  const validId = Number.isInteger(id) && id > 0;

  if (segments[0] === 'template' && validId) return <TemplateEditor key={id} id={id} />;
  if (segments[0] === 'program' && validId) return <ProgramDetail key={id} id={id} />;
  return <ProgramsHome tab={tab} onTabChange={programsTab.set} />;
}
