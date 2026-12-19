import { useMemo, useState } from 'react';
import { SUBJECTS } from '../constants';
import type { StudySessionLog, SubjectCode } from '../types';

interface ManualLogFormProps {
  initialDate: string;
  initialSubject: SubjectCode;
  /** Latest date that can be picked (today) */
  maxDate: string;
  onSave: (log: Omit<StudySessionLog, 'id' | 'completedAt'>) => void;
  onCancel: () => void;
}

const field =
  'w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 bg-white dark:bg-slate-900 pitch:bg-black text-sm text-slate-900 dark:text-slate-100';
const label = 'block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1';

/** Adds a session that wasn't timed, e.g. study done away from the tablet. Used on the Timer and Stats tabs. */
export default function ManualLogForm({ initialDate, initialSubject, maxDate, onSave, onCancel }: ManualLogFormProps) {
  const [date, setDate] = useState(initialDate);
  const [subject, setSubject] = useState<SubjectCode>(initialSubject);
  const [chapter, setChapter] = useState('');
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(45);

  const subj = SUBJECTS.find((s) => s.id === subject) || SUBJECTS[0];
  const chapters = useMemo(() => subj.data.flatMap((u) => u.chapters), [subj]);
  const total = hours * 3600 + minutes * 60;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (total <= 0) return;
        onSave({ date, subjectId: subject, ...(chapter ? { chapter } : {}), durationSeconds: total, mode: 'manual' });
      }}
      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 pitch:bg-(--bg-inset) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end"
    >
      <div>
        <label className={label} htmlFor="manual-date">
          Date
        </label>
        <input id="manual-date" type="date" value={date} max={maxDate} onChange={(e) => setDate(e.target.value)} className={`${field} font-mono`} />
      </div>

      <div>
        <label className={label} htmlFor="manual-subject">
          Subject
        </label>
        <select
          id="manual-subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value as SubjectCode);
            setChapter('');
          }}
          className={field}
        >
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={label} htmlFor="manual-chapter">
          Chapter (optional)
        </label>
        <select id="manual-chapter" value={chapter} onChange={(e) => setChapter(e.target.value)} className={field}>
          <option value="">{subj.name}</option>
          {chapters.map((ch) => (
            <option key={ch} value={ch}>
              {ch}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label} htmlFor="manual-hours">
            Hours
          </label>
          <input
            id="manual-hours"
            type="number"
            inputMode="numeric"
            min={0}
            max={16}
            value={hours}
            onChange={(e) => setHours(Math.min(16, Math.max(0, Number(e.target.value) || 0)))}
            className={`${field} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className={label} htmlFor="manual-minutes">
            Minutes
          </label>
          <input
            id="manual-minutes"
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            value={minutes}
            onChange={(e) => setMinutes(Math.min(59, Math.max(0, Number(e.target.value) || 0)))}
            className={`${field} font-mono tabular-nums`}
          />
        </div>
      </div>

      <div className="sm:col-span-2 flex gap-2">
        <button
          type="submit"
          disabled={total <= 0}
          className="flex-1 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          Save session
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-sm font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
