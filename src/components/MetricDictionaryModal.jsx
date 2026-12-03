import Modal from './Modal.jsx';

export default function MetricDictionaryModal({ thresholds, onClose }) {
  const rows = [
    ['Total students', 'Count of active (eligible) learners in batch C101. Inactive learners are listed but not counted.'],
    ['Attendance %', 'Present sessions ÷ eligible sessions × 100. Excused sessions are removed from the denominator. Duplicate records for the same day count once.'],
    ['Average attendance', 'Mean of valid learner attendance percentages. Learners with missing attendance are excluded and the number excluded is shown.'],
    ['Submission completion', 'Completed ÷ expected assignments × 100 (late counts as completed and is shown separately). For the batch this is a pooled ratio of all completed over all expected submissions, not an average of percentages. No expected assignments → N/A.'],
    ['Evaluation / Viva', 'Evaluation is out of 100 and viva out of 20. Batch figures are means of recorded scores.'],
    ['Evaluation & viva graph', 'Each active learner with a mark is one point: evaluation out of 100 on the left axis, viva out of 20 on the right. Click the graph to open the separate evaluation and viva views with the batch average, median, range and score bands (80% and above, 60–79%, below 60%).'],
    ['At risk', `Attendance below ${thresholds.attendance}% OR submission completion below ${thresholds.submission}%. Every triggered reason is shown. Missing data is never treated as 0%.`],
    ['Student performance graph', 'In a student\'s details: their evaluation and viva as a % of the maximum marks next to the batch average. It updates as soon as marks are edited.'],
    ['Attendance spread', 'Learners grouped into < 65%, 65–74%, 75–84% and 85%+ attendance brackets.'],
  ];
  return (
    <Modal title="Metric dictionary" onClose={onClose} size="modal-lg">
      <table className="table table-sm">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th className="text-nowrap pe-3">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small text-body-secondary mb-0">
        Thresholds are initial project rules, not validated predictions. A flag is a prompt for human review.
      </p>
    </Modal>
  );
}
