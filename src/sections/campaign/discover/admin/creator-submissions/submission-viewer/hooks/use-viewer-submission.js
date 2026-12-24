import { useMemo } from 'react';

import { useViewerSource } from '../viewer-source';
import { filterSubmissions } from '../../utils/utils';
import { useCreatorSubmissionsStore } from '../../store/use-creator-submissions-store';

/**
 * The submission open in the viewer, for components deep in the panel. A plain lookup by id
 * (useViewerData regroups every creator, too heavy to call per comment), with the same rule:
 * null when the list filters hide it.
 */
export default function useViewerSubmission() {
  const submissionId = useCreatorSubmissionsStore((s) => s.viewerSubmissionId);
  const search = useCreatorSubmissionsStore((s) => s.search);
  const statusFilter = useCreatorSubmissionsStore((s) => s.statusFilter);
  const typeFilter = useCreatorSubmissionsStore((s) => s.typeFilter);

  // Campaign tab: the card list's query (served from cache). Review link: its one submission.
  const { submissions } = useViewerSource().useSubmissions();

  return useMemo(() => {
    const submission = submissions?.find((item) => item.id === submissionId);
    if (!submission) return null;
    const isShown = filterSubmissions([submission], { search, statusFilter, typeFilter }).length;
    return isShown ? submission : null;
  }, [submissions, submissionId, search, statusFilter, typeFilter]);
}
