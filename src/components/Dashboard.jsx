import { useMemo, useState } from 'react';
import { DEFAULT_THRESHOLDS } from '../utils/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useCohortMetrics, useCohortStudents, useCohorts, useOutreachLog, useStudentMutations } from '../hooks/useDashboardData.js';
import { useOutreach } from '../hooks/useOutreach.js';
import AppNavbar from './AppNavbar.jsx';
import SummaryCards from './SummaryCards.jsx';
import ChartsPanel from './ChartsPanel.jsx';
import Leaderboards from './Leaderboards.jsx';
import LearnerDirectory from './LearnerDirectory.jsx';
import CohortComparison from './CohortComparison.jsx';
import StudentFormModal from './StudentFormModal.jsx';
import StudentDetailModal from './StudentDetailModal.jsx';
import ImportModal from './ImportModal.jsx';
import ConfirmModal from './ConfirmModal.jsx';
import OutreachDrawer from './OutreachDrawer.jsx';
import MetricDictionaryModal from './MetricDictionaryModal.jsx';
import { EmptyState, ErrorState, Loading } from './StateViews.jsx';

export default function Dashboard() {
  const { user, isLead, logout } = useAuth();
  const notify = useToast();
  const cohortsQuery = useCohorts();
  const cohorts = useMemo(() => cohortsQuery.data?.cohorts || [], [cohortsQuery.data]);
  const thresholds = cohortsQuery.data?.thresholds || DEFAULT_THRESHOLDS;
  const [chosenCohortId, setCohortId] = useState(null);
  // Fall back to the first permitted cohort if nothing (or a removed cohort) is chosen.
  const cohortId = cohorts.some((c) => c.id === chosenCohortId) ? chosenCohortId : cohorts[0]?.id || null;

  const cohort = cohorts.find((c) => c.id === cohortId);
  const studentsQuery = useCohortStudents(cohortId);
  const metricsQuery = useCohortMetrics(cohortId);
  const outreachLog = useOutreachLog();
  const mutations = useStudentMutations();
  const outreach = useOutreach(cohort?.name);

  const [modal, setModal] = useState(null); // { type, student? }
  const [drawerOpen, setDrawerOpen] = useState(false);
  const close = () => setModal(null);

  const students = useMemo(() => studentsQuery.data || [], [studentsQuery.data]);
  const atRisk = useMemo(() => students.filter((s) => s.atRisk && s.status === 'ACTIVE'), [students]);
  const pendingAlerts = (outreachLog.data || []).filter((l) => l.status === 'PENDING').length;
  const cohortNames = Object.fromEntries(cohorts.map((c) => [c.id, c.name]));
  // Keep the open detail view in sync after edits.
  const selected = modal?.student ? students.find((s) => s.id === modal.student.id) || modal.student : null;

  if (cohortsQuery.isLoading) return <Loading label="Loading cohorts…" />;
  if (cohortsQuery.error) {
    return (
      <div className="container py-5">
        <ErrorState error={cohortsQuery.error} onRetry={() => cohortsQuery.refetch()} title="Could not load cohort data" />
        <button type="button" className="btn btn-link" onClick={() => logout()}>
          Back to login
        </button>
      </div>
    );
  }

  const saveInline = (id, patch) =>
    mutations.update.mutateAsync({ id, patch }).then((s) => {
      notify(`Updated ${s.name}.`);
      return s;
    });

  return (
    <>
      <AppNavbar
        cohorts={cohorts}
        cohortId={cohortId}
        onCohortChange={setCohortId}
        pendingAlerts={pendingAlerts}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenRules={() => setModal({ type: 'rules' })}
      />

      <main className="container-fluid px-3 px-lg-4 py-4">
        {cohorts.length === 0 ? (
          <EmptyState icon="bi-collection" title="No cohorts available">
            Your account ({user.email}) is not assigned to any cohort yet.
          </EmptyState>
        ) : (
          <>
            <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
              <div>
                <h1 className="h4 mb-0">{cohort?.name}</h1>
                <div className="text-body-secondary small">
                  Cohort {cohort?.id}
                  {cohort?.startDate ? ` · ${cohort.startDate}${cohort.endDate ? ` to ${cohort.endDate}` : ' onwards'}` : ''} · Signed in as{' '}
                  {isLead ? 'Program Lead' : 'Mentor'}
                </div>
              </div>
            </div>

            {cohortsQuery.data?.warnings?.length > 0 && (
              <div className="alert alert-warning small">
                <strong>Some sample records were skipped as invalid:</strong> {cohortsQuery.data.warnings.join(' ')}
              </div>
            )}

            {(studentsQuery.error || metricsQuery.error) && (
              <ErrorState
                error={studentsQuery.error || metricsQuery.error}
                onRetry={() => {
                  studentsQuery.refetch();
                  metricsQuery.refetch();
                }}
                title="Could not load this cohort"
              />
            )}

            {studentsQuery.isLoading || metricsQuery.isLoading ? (
              <Loading label="Calculating cohort metrics…" />
            ) : (
              metricsQuery.data &&
              studentsQuery.data && (
                <div className="d-grid gap-4">
                  <section aria-label="Key metrics">
                    <SummaryCards metrics={metricsQuery.data} thresholds={thresholds} />
                  </section>
                  <section aria-label="Charts">
                    <ChartsPanel metrics={metricsQuery.data} thresholds={thresholds} />
                  </section>
                  <section aria-label="Leaderboards">
                    <Leaderboards students={students} outreach={outreach} onSelect={(s) => setModal({ type: 'detail', student: s })} />
                  </section>
                  <section aria-label="Learner directory">
                    <LearnerDirectory
                      key={cohort.id}
                      cohort={cohort}
                      students={students}
                      thresholds={thresholds}
                      isLead={isLead}
                      outreach={outreach}
                      onView={(s) => setModal({ type: 'detail', student: s })}
                      onAdd={() => setModal({ type: 'add' })}
                      onImport={() => setModal({ type: 'import' })}
                      onDelete={(s) => setModal({ type: 'delete', student: s })}
                      onSave={saveInline}
                      onNotifyAll={() => setModal({ type: 'notify' })}
                    />
                  </section>
                  {isLead && (
                    <section aria-label="Cohort comparison">
                      <CohortComparison cohorts={cohorts} thresholds={thresholds} currentId={cohortId} onSelect={setCohortId} />
                    </section>
                  )}
                </div>
              )
            )}
          </>
        )}
      </main>

      <OutreachDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} cohortNames={cohortNames} />

      {modal?.type === 'rules' && <MetricDictionaryModal thresholds={thresholds} onClose={close} />}
      {modal?.type === 'detail' && selected && (
        <StudentDetailModal student={selected} thresholds={thresholds} outreach={outreach} onClose={close} />
      )}
      {modal?.type === 'add' && cohort && (
        <StudentFormModal
          cohort={cohort}
          onClose={close}
          onSubmit={(data) => mutations.create.mutateAsync(data).then((s) => notify(`Enrolled ${s.name}.`))}
        />
      )}
      {modal?.type === 'import' && cohort && (
        <ImportModal
          cohort={cohort}
          onClose={close}
          onImport={(rows) =>
            mutations.importRows.mutateAsync({ cohortId: cohort.id, rows }).then((r) => {
              notify(`Import finished: ${r.created} new, ${r.updated} updated.`);
              return r;
            })
          }
        />
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal
          title="Remove learner?"
          confirmLabel="Remove"
          onClose={close}
          onConfirm={() => mutations.remove.mutateAsync(modal.student.id).then(() => notify(`Removed ${modal.student.name}.`))}
        >
          This permanently removes <strong>{modal.student.name}</strong> ({modal.student.id}) and their attendance and submission records.
          Outreach log entries are kept.
        </ConfirmModal>
      )}
      {modal?.type === 'notify' && (
        <ConfirmModal
          title={`Notify all ${atRisk.length} at-risk learners?`}
          confirmLabel="Open alert email"
          onClose={close}
          onConfirm={async () => outreach.notifyAllAtRisk(atRisk)}
        >
          <p>
            This opens one pre-filled warning email in your mail app, addressed (BCC) to every at-risk learner and their parent. Nothing is
            sent until you press Send in your mail app. Each learner is recorded in the Alerts &amp; Calls log.
          </p>
          <ul className="small mb-0" style={{ maxHeight: 160, overflow: 'auto' }}>
            {atRisk.map((s) => (
              <li key={s.id}>
                {s.name} ({s.id}): {s.reasons.join('; ')}
              </li>
            ))}
          </ul>
        </ConfirmModal>
      )}
    </>
  );
}
