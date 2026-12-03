import { useMemo, useState } from 'react';
import { BATCH_ID, DEFAULT_THRESHOLDS } from '../utils/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useQueryClient } from '@tanstack/react-query';
import { useCohortMetrics, useCohortStudents, useCohorts, useOutreachLog, useStudentMutations } from '../hooks/useDashboardData.js';
import { useOutreach } from '../hooks/useOutreach.js';
import AppNavbar from './AppNavbar.jsx';
import SummaryCards from './SummaryCards.jsx';
import ChartsPanel from './ChartsPanel.jsx';
import PerformancePanel from './PerformancePanel.jsx';
import LearnerDirectory from './LearnerDirectory.jsx';
import StudentFormModal from './StudentFormModal.jsx';
import StudentDetailModal from './StudentDetailModal.jsx';
import ImportModal from './ImportModal.jsx';
import ConfirmModal from './ConfirmModal.jsx';
import OutreachDrawer from './OutreachDrawer.jsx';
import MetricDictionaryModal from './MetricDictionaryModal.jsx';
import { ErrorState, Loading } from './StateViews.jsx';

export default function Dashboard() {
  const { logout, source } = useAuth();
  const notify = useToast();
  const queryClient = useQueryClient();
  const cohortsQuery = useCohorts();
  const thresholds = cohortsQuery.data?.thresholds || DEFAULT_THRESHOLDS;
  const cohort = cohortsQuery.data?.cohorts?.find((c) => c.id === BATCH_ID);

  const studentsQuery = useCohortStudents(cohort ? BATCH_ID : null);
  const metricsQuery = useCohortMetrics(cohort ? BATCH_ID : null);
  const outreachLog = useOutreachLog();
  const mutations = useStudentMutations();
  const outreach = useOutreach(cohort?.name);

  const [modal, setModal] = useState(null); // { type, studentId? }
  const [drawerOpen, setDrawerOpen] = useState(false);
  const close = () => setModal(null);

  const students = useMemo(() => studentsQuery.data || [], [studentsQuery.data]);
  const atRisk = useMemo(() => students.filter((s) => s.atRisk && s.status === 'ACTIVE'), [students]);
  const pendingAlerts = (outreachLog.data || []).filter((l) => l.status === 'PENDING').length;
  // The detail view always shows the latest saved version of the student.
  const selected = modal?.studentId ? students.find((s) => s.id === modal.studentId) : null;
  const openStudent = (s) => setModal({ type: 'detail', studentId: s.id });

  if (cohortsQuery.isLoading) return <Loading label="Loading batch C101…" />;
  if (cohortsQuery.error || !cohort) {
    return (
      <div className="container py-5">
        <ErrorState
          error={cohortsQuery.error || { message: `Batch ${BATCH_ID} was not found in the data.` }}
          onRetry={() => cohortsQuery.refetch()}
          title="Could not load batch data"
        />
        <button type="button" className="btn btn-link" onClick={() => logout()}>
          Back to login
        </button>
      </div>
    );
  }

  const saveStudent = (id, patch) =>
    mutations.update.mutateAsync({ id, patch }).then((s) => {
      notify(`Saved ${s.name}.`);
      return s;
    });

  return (
    <>
      <AppNavbar
        pendingAlerts={pendingAlerts}
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenRules={() => setModal({ type: 'rules' })}
        onResetData={() => setModal({ type: 'reset' })}
      />

      <main className="container-fluid px-3 px-lg-4 py-4">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
          <div>
            <h1 className="h4 mb-0">{cohort.name}</h1>
            <div className="text-body-secondary small">
              Batch {cohort.id}
              {cohort.startDate ? ` · ${cohort.startDate}${cohort.endDate ? ` to ${cohort.endDate}` : ' onwards'}` : ''}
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
            title="Could not load batch C101"
          />
        )}

        {studentsQuery.isLoading || metricsQuery.isLoading ? (
          <Loading label="Calculating batch metrics…" />
        ) : (
          metricsQuery.data &&
          studentsQuery.data && (
            <div className="d-grid gap-4">
              <section aria-label="Key metrics" className="fade-in-up">
                <SummaryCards metrics={metricsQuery.data} thresholds={thresholds} />
              </section>
              <section aria-label="Overall batch performance" className="fade-in-up">
                <PerformancePanel students={students} onSelectStudent={openStudent} />
              </section>
              <section aria-label="Attendance and standing charts" className="fade-in-up">
                <ChartsPanel metrics={metricsQuery.data} thresholds={thresholds} />
              </section>
              <section aria-label="Learner directory" className="fade-in-up">
                <LearnerDirectory
                  cohort={cohort}
                  students={students}
                  thresholds={thresholds}
                  isLead
                  outreach={outreach}
                  onView={openStudent}
                  onAdd={() => setModal({ type: 'add' })}
                  onImport={() => setModal({ type: 'import' })}
                  onDelete={(s) => setModal({ type: 'delete', student: s })}
                  onSave={saveStudent}
                  onNotifyAll={() => setModal({ type: 'notify' })}
                />
              </section>
            </div>
          )
        )}
      </main>

      <OutreachDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} cohortNames={{ [cohort.id]: cohort.name }} />

      {modal?.type === 'rules' && <MetricDictionaryModal thresholds={thresholds} onClose={close} />}
      {modal?.type === 'detail' && selected && (
        <StudentDetailModal
          student={selected}
          students={students}
          thresholds={thresholds}
          outreach={outreach}
          onSave={(patch) =>
            saveStudent(selected.id, patch).then((s) => {
              // Follow the student if their ID was changed.
              setModal({ type: 'detail', studentId: s.id });
              return s;
            })
          }
          onClose={close}
        />
      )}
      {modal?.type === 'add' && (
        <StudentFormModal
          cohort={cohort}
          onClose={close}
          onSubmit={(data) => mutations.create.mutateAsync(data).then((s) => notify(`Enrolled ${s.name}.`))}
        />
      )}
      {modal?.type === 'import' && (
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
      {modal?.type === 'reset' && (
        <ConfirmModal
          title="Reset to the original sample data?"
          confirmLabel="Reset data"
          onClose={close}
          onConfirm={async () => {
            await source.reset();
            await queryClient.resetQueries();
            notify('Data reset to the original sample.');
          }}
        >
          This removes every edit, new student, import and outreach log entry saved in this browser, and reloads batch C101 from
          the sample file.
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
