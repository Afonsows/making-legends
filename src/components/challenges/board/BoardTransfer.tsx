import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, ClipboardPaste, Copy, Download, FileUp } from 'lucide-react';
import { UserChallenge } from '../../../core/types';
import { BoardFile, boardFileText, parseBoardFile } from '../../../core/boardTransfer';
import { sectionCells } from '../../../core/board';
import { getTodayString } from '../../../core/dateUtils';
import { Sheet } from '../../ui/kit';

/** Exportar: o quadro como texto, para copiar, guardar ou mandar para o Claude ajustar. */
export const BoardExportSheet: React.FC<{ isOpen: boolean; onClose: () => void; challenge: UserChallenge }> = ({ isOpen, onClose, challenge }) => {
  const text = useMemo(() => (isOpen ? boardFileText(challenge) : ''), [isOpen, challenge]);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quadro-${challenge.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').slice(0, 40) || 'making-legends'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Exportar quadro">
      <div className="space-y-3 pt-1">
        <p className="text-[13px] text-ink2">
          A estrutura do quadro (seções, tarefas, fases e datas), sem as marcações. Cole em outro aparelho ou peça para o Claude ajustar e cole de volta em Editar quadro → Importar.
        </p>
        <textarea readOnly value={text} className="field font-mono !text-[11px] h-56" aria-label="Quadro em JSON" onFocus={(e) => e.currentTarget.select()} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={copy} className="btn btn-solid">
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" onClick={download} className="btn btn-ghost">
            <Download className="w-4 h-4" /> Baixar arquivo
          </button>
        </div>
      </div>
    </Sheet>
  );
};

/** Importar: cola o texto (ou abre o arquivo), confere e mostra o resumo antes de usar. */
export const BoardImportPanel: React.FC<{ actionLabel: string; onImport: (file: BoardFile) => void; hint?: string }> = ({ actionLabel, onImport, hint }) => {
  const [text, setText] = useState('');
  const parsed = useMemo(() => (text.trim() ? parseBoardFile(text) : null), [text]);
  const today = getTodayString();

  const paste = async () => {
    try {
      setText(await navigator.clipboard.readText());
    } catch {
      /* sem permissão: a pessoa cola à mão */
    }
  };

  const openFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then(setText).catch(() => undefined);
    e.target.value = '';
  };

  const summary = parsed?.ok
    ? {
        sections: parsed.file.sections.length,
        tasksToday: parsed.file.sections.reduce((acc, s) => acc + sectionCells(s, today).filter((c) => !c.optional).length, 0),
        stages: parsed.file.stages?.length || 0,
      }
    : null;

  return (
    <div className="space-y-3">
      {hint && <p className="text-[13px] text-ink2">{hint}</p>}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='Cole aqui o quadro em JSON ({ "title": ..., "sections": [...] })'
        className="field font-mono !text-[11px] h-44"
        aria-label="Quadro em JSON para importar"
      />
      <div className="flex gap-2">
        <button type="button" onClick={paste} className="btn btn-ghost btn-sm">
          <ClipboardPaste className="w-4 h-4" /> Colar
        </button>
        <label className="btn btn-ghost btn-sm cursor-pointer">
          <FileUp className="w-4 h-4" /> Abrir arquivo
          <input type="file" accept="application/json,.json,.txt" className="hidden" onChange={openFile} />
        </label>
      </div>
      {parsed && !parsed.ok && (
        <p className="text-[13px] text-danger flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> {parsed.error}
        </p>
      )}
      {parsed?.ok && summary && (
        <div className="card p-3.5 space-y-1.5">
          <div className="text-[15px] font-semibold text-ink">
            {parsed.file.icon} {parsed.file.title}
          </div>
          <p className="text-[13px] text-ink2 tabular">
            {summary.sections} {summary.sections === 1 ? 'seção' : 'seções'} · {summary.tasksToday} tarefas obrigatórias hoje · meta {parsed.file.dailyGoalPct}% ·{' '}
            {parsed.file.targetDays} dias{summary.stages ? ` · ${summary.stages} ${summary.stages === 1 ? 'fase' : 'fases'}` : ''}
          </p>
          {parsed.warnings.length > 0 && (
            <ul className="text-[12px] text-warn space-y-0.5">
              {parsed.warnings.slice(0, 6).map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => onImport(parsed.file)} className="btn btn-solid w-full mt-2">
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
};
