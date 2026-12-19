import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { useLar } from '../context/LarContext';
import { ACADEMY_COURSES } from '../data/seedData';
import { callAI } from '../services/aiService';
import type { AcademyCourse, AcademyQuizQuestion, AcademyTopic } from '../types/lar';

export const AcademyPage: React.FC = () => {
  const { activeProfile, appState, isOnline, recordAcademyCompletion, addAcademyCourse } = useLar();

  const allCourses = useMemo(
    () => [...(appState.customAcademyCourses ?? []), ...ACADEMY_COURSES],
    [appState.customAcademyCourses]
  );

  const roleOptions = useMemo(() => {
    const roles = new Set<string>();
    allCourses.forEach((course) => {
      (course.targetRoles ?? []).forEach((role) => roles.add(role));
    });
    return ['ALL', ...Array.from(roles)];
  }, [allCourses]);

  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');

  const filteredCourses = useMemo(() => {
    if (selectedRoleFilter === 'ALL') return allCourses;
    return allCourses.filter(
      (c) =>
        (c.targetRoles ?? []).includes(selectedRoleFilter) ||
        (c.manualSections ?? []).some((s) =>
          s.roleFocus.toLowerCase().includes(selectedRoleFilter.toLowerCase())
        )
    );
  }, [allCourses, selectedRoleFilter]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(allCourses[0]?.id ?? 'CRS-ACC');
  const selectedCourse = useMemo(
    () =>
      filteredCourses.find((c) => c.id === selectedCourseId) ??
      filteredCourses[0] ??
      allCourses[0],
    [filteredCourses, allCourses, selectedCourseId]
  );

  const [quizQuestions, setQuizQuestions] = useState<AcademyQuizQuestion[] | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [quizNotice, setQuizNotice] = useState<string | null>(null);

  // Creazione nuovo manuale operativo + materiale per quiz AI (Proprietario / Cotitolare / Admin)
  const canCreateManual = activeProfile.role === 'member' || activeProfile.role === 'admin';
  const [showBuilder, setShowBuilder] = useState(false);
  const [newTopic, setNewTopic] = useState<AcademyTopic>('Accoglienza');
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState(10);
  const [newSummary, setNewSummary] = useState('');
  const [newKeyPointsText, setNewKeyPointsText] = useState('');
  const [newSectionHeading, setNewSectionHeading] = useState('1. Procedura Operativa Standard');
  const [newSectionRole, setNewSectionRole] = useState('Accoglienza & Reception');
  const [newSectionContent, setNewSectionContent] = useState('');
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const handleSelectCourse = (course: AcademyCourse) => {
    setSelectedCourseId(course.id);
    setQuizQuestions(null);
    setSelectedAnswers({});
    setSubmittedScore(null);
    setQuizNotice(null);
  };

  const handleCreateManual = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newTitle.trim() || !newSummary.trim() || !newSectionContent.trim()) return;

    const keyPoints = newKeyPointsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const roleLabel = newSectionRole.trim() || 'Tutto lo Staff';
    const created = addAcademyCourse({
      topic: newTopic,
      title: newTitle.trim(),
      targetRoles: [roleLabel],
      durationMinutes: newDuration,
      summary: newSummary.trim(),
      keyPoints: keyPoints.length > 0 ? keyPoints : [newSummary.trim()],
      manualSections: [
        {
          heading: newSectionHeading.trim() || '1. Procedura Operativa',
          roleFocus: roleLabel,
          content: newSectionContent.trim(),
        },
      ],
    });

    setSelectedRoleFilter('ALL');
    setSelectedCourseId(created.id);
    setQuizQuestions(null);
    setSelectedAnswers({});
    setSubmittedScore(null);
    setCreatedNotice(
      `Manuale "${created.title}" salvato a sistema: è subito visibile in elenco e pronto per generare quiz AI sui tuoi contenuti.`
    );
    setNewTitle('');
    setNewSummary('');
    setNewKeyPointsText('');
    setNewSectionContent('');
    setShowBuilder(false);
  };

  const handleDownloadCourseManual = () => {
    const sections = selectedCourse.manualSections ?? [];
    const mdLines = [
      `# Manuale Operativo L.A.R. — ${selectedCourse.title}`,
      `Ambito: ${selectedCourse.topic} · Durata stimata: ${selectedCourse.durationMinutes} min`,
      '',
      `## Obiettivo del Modulo`,
      selectedCourse.summary,
      '',
      `## Punti Chiave`,
      ...selectedCourse.keyPoints.map((pt) => `- ${pt}`),
      '',
      ...sections.flatMap((sec) => [
        `## ${sec.heading}`,
        `**Destinatari:** ${sec.roleFocus}`,
        '',
        sec.content,
        '',
      ]),
    ].join('\n');

    const blob = new Blob([mdLines], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `manuale-academy-${selectedCourse.id.toLowerCase()}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateQuiz = async () => {
    setLoadingQuiz(true);
    setQuizNotice(null);
    setSelectedAnswers({});
    setSubmittedScore(null);

    const sectionsText = (selectedCourse.manualSections ?? [])
      .map((s) => `${s.heading} (${s.roleFocus}): ${s.content}`)
      .join('\n');

    const result = await callAI({
      prompt: `Manuale operativo L.A.R.: "${selectedCourse.title}" (tema: ${selectedCourse.topic}).
Sintesi: ${selectedCourse.summary}
Punti chiave: ${selectedCourse.keyPoints.join('; ')}.
Testo completo del manuale aziendale:
${sectionsText}

Genera ESCLUSIVAMENTE un array JSON di 3 domande a scelta multipla basate strettamente sui contenuti di questo manuale per formare il personale dell'agriturismo. Ogni oggetto deve avere chiavi: question (string), options (array di 3 stringhe), correctIndex (numero 0, 1 o 2), explanation (string).`,
      systemInstruction:
        'Sei il formatore dell’Academy Interna L.A.R. Genera domande fedeli al testo del manuale caricato. Rispondi esclusivamente con un array JSON valido.',
      isOnline,
      responseMimeType: 'application/json',
      fallbackGenerator: () => JSON.stringify(selectedCourse.fallbackQuiz),
    });

    try {
      const parsed = JSON.parse(result.text) as AcademyQuizQuestion[];
      if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0].options)) {
        setQuizQuestions(parsed);
      } else {
        setQuizQuestions(selectedCourse.fallbackQuiz);
      }
    } catch {
      setQuizQuestions(selectedCourse.fallbackQuiz);
    }

    setQuizNotice(result.notice);
    setLoadingQuiz(false);
  };

  const handleSubmitQuiz = (event: React.FormEvent) => {
    event.preventDefault();
    if (!quizQuestions) return;
    let score = 0;
    quizQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) score += 1;
    });
    setSubmittedScore(score);
    recordAcademyCompletion(selectedCourse.id, score, quizQuestions.length);
  };

  const manualSections = selectedCourse.manualSections ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#e4dfd5] pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#b85d3b]">
            Formazione Interna &amp; Procedure Agriturismo
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1f261e]">
            Academy Interna · Manuali Operativi &amp; Quiz AI
          </h1>
          <p className="mt-1 text-sm text-[#596157]">
            Crea i tuoi manuali operativi aziendali, consulta i protocolli di rete aggiornati e genera quiz AI basati direttamente sui tuoi materiali.
          </p>
        </div>

        {canCreateManual && (
          <button
            type="button"
            onClick={() => setShowBuilder((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-4 w-4" />
            {showBuilder ? 'Chiudi Editor Manuale' : 'Crea Manuale Operativo'}
          </button>
        )}
      </div>

      {createdNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-3.5 text-xs text-[#2e5a27]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{createdNotice}</span>
        </div>
      )}

      {canCreateManual && showBuilder && (
        <form
          onSubmit={handleCreateManual}
          className="space-y-4 rounded-2xl border border-[#2e5a27]/35 bg-white p-6"
        >
          <div className="border-b border-[#e4dfd5] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#1f261e]">
              Nuovo Manuale Operativo Aziendale (per Quiz AI immediato)
            </h2>
            <p className="text-xs text-[#596157]">
              Una volta salvato, il manuale resta nel sistema accanto ai moduli L.A.R. e l’AI genera le verifiche direttamente dal testo inserito.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1f261e]">Titolo Manuale</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Es. Procedura Apertura Sala Colazioni & Degustazione"
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Ambito</label>
              <select
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value as AcademyTopic)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
              >
                <option value="Accoglienza">Accoglienza</option>
                <option value="Sicurezza">Sicurezza / HACCP</option>
                <option value="ISO">ISO Qualità / Sostenibilità</option>
                <option value="Lingue">Lingue Ospitalità</option>
                <option value="NIS2">NIS2 &amp; Digitale</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">Durata (min)</label>
              <input
                type="number"
                min={3}
                max={90}
                required
                value={newDuration}
                onChange={(e) => setNewDuration(Number(e.target.value) || 8)}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1f261e]">Obiettivo e sintesi</label>
            <input
              type="text"
              required
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Breve descrizione dello scopo del manuale..."
              className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#1f261e]">
                Punti chiave (uno per riga)
              </label>
              <textarea
                rows={4}
                value={newKeyPointsText}
                onChange={(e) => setNewKeyPointsText(e.target.value)}
                placeholder={'Controllare temperatura banco frigo alle 07:30\nEsporre QR allergeni su ogni tavolo'}
                className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
              />
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Titolo Capitolo</label>
                  <input
                    type="text"
                    required
                    value={newSectionHeading}
                    onChange={(e) => setNewSectionHeading(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f261e]">Ruolo Target</label>
                  <input
                    type="text"
                    required
                    list="academy-role-suggestions"
                    value={newSectionRole}
                    onChange={(e) => setNewSectionRole(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3 py-1.5 text-xs"
                  />
                  <datalist id="academy-role-suggestions">
                    {roleOptions
                      .filter((r) => r !== 'ALL')
                      .map((r) => (
                        <option key={r} value={r} />
                      ))}
                  </datalist>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1f261e]">
                  Contenuto dettagliato del manuale (usato dall’AI per i quiz)
                </label>
                <textarea
                  rows={3}
                  required
                  value={newSectionContent}
                  onChange={(e) => setNewSectionContent(e.target.value)}
                  placeholder="Inserisci istruzioni operative, regole e controlli..."
                  className="mt-1 w-full rounded-lg border border-[#e4dfd5] bg-[#faf8f5] p-3 text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2e5a27] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c]"
          >
            <PlusCircle className="h-4 w-4" />
            Salva Manuale nel Sistema
          </button>
        </form>
      )}

      {/* Filtro per Ruolo in Agriturismo */}
      <div className="rounded-2xl border border-[#e4dfd5] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <p className="text-xs font-semibold text-[#1f261e]">
            Filtra manuali per ruolo aziendale ({filteredCourses.length} disponibili)
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {roleOptions.map((role) => {
            const active = selectedRoleFilter === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => {
                  setSelectedRoleFilter(role);
                  setQuizQuestions(null);
                  setSelectedAnswers({});
                  setSubmittedScore(null);
                  setQuizNotice(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#2e5a27] text-[#faf8f5]'
                    : 'border border-[#e4dfd5] bg-[#faf8f5] text-[#596157] hover:text-[#1f261e]'
                }`}
              >
                {role === 'ALL' ? `Tutti i ruoli (${allCourses.length})` : role}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Lista Micro-Corsi */}
        <div className="space-y-3 lg:col-span-4">
          {filteredCourses.map((course) => {
            const completion = appState.academyCompletions.find((c) => c.courseId === course.id);
            const isSelected = selectedCourse.id === course.id;
            const isCustom = course.id.startsWith('CRS-OWN-');
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => handleSelectCourse(course)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[#2e5a27] bg-[#eef3ec]/70'
                    : 'border-[#e4dfd5] bg-white hover:bg-[#faf8f5]'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-[#596157]">
                  <span className="font-semibold text-[#b85d3b]">
                    {course.topic}
                    {isCustom ? ' · Manuale Aziendale' : ''}
                  </span>
                  <span className="font-mono tabular-nums">{course.durationMinutes} min</span>
                </div>
                <h2 className="mt-1 font-serif text-base font-semibold text-[#1f261e]">
                  {course.title}
                </h2>
                {course.targetRoles && course.targetRoles.length > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#2e5a27]">
                    Ruoli: {course.targetRoles.join(' · ')}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-[#596157]">
                  {(course.manualSections?.length ?? 0)} capitoli operativi · Quiz AI
                </p>
                {completion && (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#2e5a27]">
                    <Award className="h-3.5 w-3.5" />
                    Completato ({completion.score}/{completion.total})
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Dettaglio Corso, Manuale Operativo e Quiz AI */}
        <div className="space-y-6 rounded-2xl border border-[#e4dfd5] bg-white p-6 lg:col-span-8">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#b85d3b]">
                  <BookOpen className="h-4 w-4" />
                  <span>
                    {selectedCourse.topic} · {selectedCourse.durationMinutes} minuti
                    {selectedCourse.targetRoles && selectedCourse.targetRoles.length > 0
                      ? ` · ${selectedCourse.targetRoles.join(', ')}`
                      : ''}
                  </span>
                </div>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1f261e]">
                  {selectedCourse.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={handleDownloadCourseManual}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd5] bg-[#faf8f5] px-3.5 py-2 text-xs font-medium text-[#1f261e] hover:bg-[#f3efe8] whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-[#2e5a27]" />
                Scarica Manuale (.md)
              </button>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#596157]">
              {selectedCourse.summary}
            </p>

            <div className="mt-4 rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4">
              <p className="text-xs font-semibold text-[#1f261e]">Punti chiave del modulo:</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#596157]">
                {selectedCourse.keyPoints.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Capitoli Manuale Operativo Completo */}
          {manualSections.length > 0 && (
            <div className="space-y-3 border-t border-[#e4dfd5] pt-5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#2e5a27]" />
                <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                  Manuale Operativo di Riferimento ({manualSections.length} sezioni)
                </h3>
              </div>

              <div className="space-y-3">
                {manualSections.map((section) => (
                  <article
                    key={section.heading}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-serif text-base font-semibold text-[#1f261e]">
                        {section.heading}
                      </h4>
                      <span className="text-[11px] font-medium text-[#2e5a27]">
                        Target: {section.roleFocus}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#596157] whitespace-pre-line">
                      {section.content}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Quiz Finale */}
          <div className="border-t border-[#e4dfd5] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-serif text-lg font-semibold text-[#1f261e]">
                Verifica delle competenze
              </h3>
              <button
                type="button"
                onClick={() => void handleGenerateQuiz()}
                disabled={loadingQuiz}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2e5a27] px-4 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#22441c] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {loadingQuiz ? 'Generazione quiz...' : 'Genera Quiz Interattivo con AI'}
              </button>
            </div>

            {quizNotice && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#b85d3b]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{quizNotice}</span>
              </p>
            )}

            {quizQuestions && (
              <form onSubmit={handleSubmitQuiz} className="mt-5 space-y-5">
                {quizQuestions.map((q, qIdx) => (
                  <div
                    key={q.question}
                    className="rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-4"
                  >
                    <p className="text-sm font-semibold text-[#1f261e]">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = selectedAnswers[qIdx] === optIdx;
                        return (
                          <label
                            key={opt}
                            className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                              isPicked
                                ? 'border-[#2e5a27] bg-[#eef3ec] font-medium text-[#1f261e]'
                                : 'border-[#e4dfd5] bg-white text-[#596157]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q-${qIdx}`}
                              checked={isPicked}
                              onChange={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className="accent-[#2e5a27]"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>

                    {submittedScore !== null && (
                      <p
                        className={`mt-3 text-xs ${
                          selectedAnswers[qIdx] === q.correctIndex
                            ? 'text-[#2e5a27]'
                            : 'text-[#b85d3b]'
                        }`}
                      >
                        {selectedAnswers[qIdx] === q.correctIndex
                          ? 'Risposta esatta: '
                          : 'Risposta corretta n. ' + (q.correctIndex + 1) + ': '}
                        {q.explanation}
                      </p>
                    )}
                  </div>
                ))}

                {submittedScore !== null ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#2e5a27]/30 bg-[#eef3ec] p-4 text-sm font-semibold text-[#2e5a27]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>
                      Punteggio registrato: {submittedScore} / {quizQuestions.length}
                    </span>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="rounded-lg bg-[#b85d3b] px-5 py-2.5 text-xs font-medium text-[#faf8f5] hover:bg-[#94482c]"
                  >
                    Verifica risposte
                  </button>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
