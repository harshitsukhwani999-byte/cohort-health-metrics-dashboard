// React Query hooks. Query keys include the session key so that switching
// user or mode never shows cached data from another account.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';

export function useCohorts() {
  const { source, sessionKey } = useAuth();
  return useQuery({ queryKey: [sessionKey, 'cohorts'], queryFn: () => source.listCohorts(), enabled: Boolean(source) });
}

export function useCohortStudents(cohortId) {
  const { source, sessionKey } = useAuth();
  return useQuery({
    queryKey: [sessionKey, 'students', cohortId],
    queryFn: () => source.getStudents(cohortId),
    enabled: Boolean(source && cohortId),
  });
}

export function useCohortMetrics(cohortId) {
  const { source, sessionKey } = useAuth();
  return useQuery({
    queryKey: [sessionKey, 'metrics', cohortId],
    queryFn: () => source.getMetrics(cohortId),
    enabled: Boolean(source && cohortId),
  });
}

export function useStudentHistory(studentId) {
  const { source, sessionKey } = useAuth();
  return useQuery({
    queryKey: [sessionKey, 'history', studentId],
    queryFn: () => source.getStudentHistory(studentId),
    enabled: Boolean(source && studentId),
  });
}

export function useOutreachLog() {
  const { source, sessionKey } = useAuth();
  return useQuery({ queryKey: [sessionKey, 'outreach'], queryFn: () => source.listOutreach(), enabled: Boolean(source) });
}

// Any student change refreshes students, metrics and the cohort list.
function useInvalidateCohortData() {
  const queryClient = useQueryClient();
  const { sessionKey } = useAuth();
  return () =>
    Promise.all(
      ['students', 'metrics', 'cohorts', 'history'].map((k) => queryClient.invalidateQueries({ queryKey: [sessionKey, k] })),
    );
}

export function useStudentMutations() {
  const { source } = useAuth();
  const invalidate = useInvalidateCohortData();
  const opts = { onSuccess: invalidate };
  return {
    create: useMutation({ mutationFn: (data) => source.createStudent(data), ...opts }),
    update: useMutation({ mutationFn: ({ id, patch }) => source.updateStudent(id, patch), ...opts }),
    remove: useMutation({ mutationFn: (id) => source.deleteStudent(id), ...opts }),
    importRows: useMutation({ mutationFn: ({ cohortId, rows }) => source.importStudents(cohortId, rows), ...opts }),
  };
}

export function useOutreachMutations() {
  const { source, sessionKey } = useAuth();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: [sessionKey, 'outreach'] });
  return {
    log: useMutation({ mutationFn: (entries) => source.logOutreach(entries), onSuccess }),
    setStatus: useMutation({ mutationFn: ({ id, status }) => source.updateOutreach(id, status), onSuccess }),
  };
}
