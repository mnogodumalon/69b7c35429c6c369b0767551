import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Notizen } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { NotizenDialog } from '@/components/dialogs/NotizenDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { formatDate } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  AlertCircle, Plus, Pencil, Trash2, CheckCircle2, Circle,
  Calendar, Tag, Flag, StickyNote, Search, LayoutGrid, List
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

// Priority config
const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  hoch:   { label: 'Hoch',   color: 'bg-red-100 text-red-700 border-red-200',    dot: 'bg-red-500' },
  mittel: { label: 'Mittel', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  niedrig:{ label: 'Niedrig',color: 'bg-green-100 text-green-700 border-green-200',dot: 'bg-green-500' },
};

// Category color map
const CATEGORY_COLORS: Record<string, string> = {
  allgemein: 'bg-slate-100 text-slate-700 border-slate-200',
  arbeit:    'bg-blue-100 text-blue-700 border-blue-200',
  privat:    'bg-purple-100 text-purple-700 border-purple-200',
  ideen:     'bg-yellow-100 text-yellow-700 border-yellow-200',
  aufgaben:  'bg-orange-100 text-orange-700 border-orange-200',
  sonstiges: 'bg-gray-100 text-gray-600 border-gray-200',
};

function isOverdue(date: string | undefined): boolean {
  if (!date) return false;
  return new Date(date) < new Date(new Date().toISOString().slice(0, 10));
}

export default function DashboardOverview() {
  const { notizen, loading, error, fetchAll } = useDashboardData();

  // ALL hooks before early returns
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<Notizen | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notizen | null>(null);
  const [search, setSearch] = useState('');
  const [filterKategorie, setFilterKategorie] = useState('alle');
  const [filterPrioritaet, setFilterPrioritaet] = useState('alle');
  const [filterErledigt, setFilterErledigt] = useState('alle');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');

  const kategorieOptions = LOOKUP_OPTIONS.notizen?.kategorie ?? [];
  const prioritaetOptions = LOOKUP_OPTIONS.notizen?.prioritaet ?? [];

  const filteredNotizen = useMemo(() => {
    return notizen.filter(n => {
      const s = search.toLowerCase();
      if (s) {
        const matchTitle = n.fields.titel?.toLowerCase().includes(s);
        const matchContent = n.fields.inhalt?.toLowerCase().includes(s);
        if (!matchTitle && !matchContent) return false;
      }
      if (filterKategorie !== 'alle' && n.fields.kategorie?.key !== filterKategorie) return false;
      if (filterPrioritaet !== 'alle' && n.fields.prioritaet?.key !== filterPrioritaet) return false;
      if (filterErledigt === 'offen' && n.fields.erledigt) return false;
      if (filterErledigt === 'erledigt' && !n.fields.erledigt) return false;
      return true;
    });
  }, [notizen, search, filterKategorie, filterPrioritaet, filterErledigt]);

  const stats = useMemo(() => ({
    gesamt: notizen.length,
    offen: notizen.filter(n => !n.fields.erledigt).length,
    erledigt: notizen.filter(n => n.fields.erledigt).length,
    faellig: notizen.filter(n => !n.fields.erledigt && isOverdue(n.fields.faelligkeitsdatum)).length,
  }), [notizen]);

  // Group by category for kanban
  const kanbanGroups = useMemo(() => {
    const groups: Record<string, { label: string; items: Notizen[] }> = {};
    for (const opt of kategorieOptions) {
      const items = filteredNotizen.filter(n => n.fields.kategorie?.key === opt.key);
      if (items.length > 0) {
        groups[opt.key] = { label: opt.label, items };
      }
    }
    // Uncategorized
    const uncategorized = filteredNotizen.filter(n => !n.fields.kategorie);
    if (uncategorized.length > 0) {
      groups['__none__'] = { label: 'Ohne Kategorie', items: uncategorized };
    }
    return groups;
  }, [filteredNotizen, kategorieOptions]);

  const handleToggleErledigt = useCallback(async (note: Notizen) => {
    await LivingAppsService.updateNotizenEntry(note.record_id, {
      erledigt: !note.fields.erledigt,
    });
    fetchAll();
  }, [fetchAll]);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteNotizenEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  }, [deleteTarget, fetchAll]);

  const openCreate = useCallback(() => {
    setEditRecord(null);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((note: Notizen) => {
    setEditRecord(note);
    setDialogOpen(true);
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meine Notizen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {stats.offen} offen · {stats.erledigt} erledigt
            {stats.faellig > 0 && <span className="text-red-600 font-medium"> · {stats.faellig} überfällig</span>}
          </p>
        </div>
        <Button onClick={openCreate} className="shrink-0">
          <Plus size={16} className="mr-2 shrink-0" />
          Neue Notiz
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-card border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gesamt</span>
            <StickyNote size={16} className="text-muted-foreground" />
          </div>
          <p className="text-2xl font-bold">{stats.gesamt}</p>
        </div>
        <div className="rounded-2xl bg-card border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Offen</span>
            <Circle size={16} className="text-blue-500" />
          </div>
          <p className="text-2xl font-bold text-blue-600">{stats.offen}</p>
        </div>
        <div className="rounded-2xl bg-card border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Erledigt</span>
            <CheckCircle2 size={16} className="text-green-500" />
          </div>
          <p className="text-2xl font-bold text-green-600">{stats.erledigt}</p>
        </div>
        <div className="rounded-2xl bg-card border p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Überfällig</span>
            <Calendar size={16} className="text-red-500" />
          </div>
          <p className="text-2xl font-bold text-red-600">{stats.faellig}</p>
        </div>
      </div>

      {/* Filters + View Toggle */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Suchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>
        <Select value={filterKategorie} onValueChange={setFilterKategorie}>
          <SelectTrigger className="h-9 w-36 text-sm">
            <Tag size={13} className="mr-1.5 text-muted-foreground shrink-0" />
            <SelectValue placeholder="Kategorie" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle Kategorien</SelectItem>
            {kategorieOptions.map(o => (
              <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterPrioritaet} onValueChange={setFilterPrioritaet}>
          <SelectTrigger className="h-9 w-36 text-sm">
            <Flag size={13} className="mr-1.5 text-muted-foreground shrink-0" />
            <SelectValue placeholder="Priorität" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle Prioritäten</SelectItem>
            {prioritaetOptions.map(o => (
              <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterErledigt} onValueChange={setFilterErledigt}>
          <SelectTrigger className="h-9 w-32 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle</SelectItem>
            <SelectItem value="offen">Offen</SelectItem>
            <SelectItem value="erledigt">Erledigt</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1 ml-auto">
          <Button
            variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-9 w-9"
            onClick={() => setViewMode('kanban')}
            title="Karten-Ansicht"
          >
            <LayoutGrid size={15} />
          </Button>
          <Button
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            className="h-9 w-9"
            onClick={() => setViewMode('list')}
            title="Listen-Ansicht"
          >
            <List size={15} />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      {filteredNotizen.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <StickyNote size={48} className="text-muted-foreground/30" />
          <div>
            <p className="text-base font-medium text-muted-foreground">Keine Notizen gefunden</p>
            <p className="text-sm text-muted-foreground/70 mt-1">Erstelle deine erste Notiz oder passe die Filter an</p>
          </div>
          <Button variant="outline" onClick={openCreate}>
            <Plus size={15} className="mr-2" /> Notiz erstellen
          </Button>
        </div>
      ) : viewMode === 'kanban' ? (
        <KanbanView
          groups={kanbanGroups}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
          onToggle={handleToggleErledigt}
          onCreateInCategory={() => {
            setEditRecord(null);
            setDialogOpen(true);
          }}
        />
      ) : (
        <ListView
          notes={filteredNotizen}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
          onToggle={handleToggleErledigt}
        />
      )}

      {/* Dialogs */}
      <NotizenDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditRecord(null); }}
        onSubmit={async (fields) => {
          if (editRecord) {
            await LivingAppsService.updateNotizenEntry(editRecord.record_id, fields);
          } else {
            await LivingAppsService.createNotizenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editRecord?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Notizen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Notizen']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Notiz löschen"
        description={`Möchtest du "${deleteTarget?.fields.titel ?? 'diese Notiz'}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ---- Kanban View ----
interface KanbanViewProps {
  groups: Record<string, { label: string; items: Notizen[] }>;
  onEdit: (n: Notizen) => void;
  onDelete: (n: Notizen) => void;
  onToggle: (n: Notizen) => void;
  onCreateInCategory: (catKey: string) => void;
}

function KanbanView({ groups, onEdit, onDelete, onToggle }: KanbanViewProps) {
  const groupKeys = Object.keys(groups);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {groupKeys.map(catKey => {
        const { label, items } = groups[catKey];
        const colorClass = CATEGORY_COLORS[catKey] ?? 'bg-gray-100 text-gray-600 border-gray-200';
        return (
          <div key={catKey} className="rounded-2xl bg-card border shadow-sm overflow-hidden flex flex-col">
            {/* Column Header */}
            <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClass}`}>
                  {label}
                </span>
                <span className="text-xs text-muted-foreground font-medium shrink-0">{items.length}</span>
              </div>
            </div>
            {/* Notes Stack */}
            <div className="flex flex-col gap-2 p-3 flex-1">
              {items.map(note => (
                <NoteCard
                  key={note.record_id}
                  note={note}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onToggle={onToggle}
                />
              ))}
              {items.length === 0 && (
                <p className="text-xs text-muted-foreground/50 text-center py-4">Leer</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- List View ----
interface ListViewProps {
  notes: Notizen[];
  onEdit: (n: Notizen) => void;
  onDelete: (n: Notizen) => void;
  onToggle: (n: Notizen) => void;
}

function ListView({ notes, onEdit, onDelete, onToggle }: ListViewProps) {
  return (
    <div className="rounded-2xl bg-card border shadow-sm overflow-hidden">
      <div className="divide-y">
        {notes.map(note => (
          <ListNoteRow
            key={note.record_id}
            note={note}
            onEdit={onEdit}
            onDelete={onDelete}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

function ListNoteRow({ note, onEdit, onDelete, onToggle }: {
  note: Notizen;
  onEdit: (n: Notizen) => void;
  onDelete: (n: Notizen) => void;
  onToggle: (n: Notizen) => void;
}) {
  const prio = note.fields.prioritaet?.key;
  const prioConf = prio ? PRIORITY_CONFIG[prio] : null;
  const overdue = !note.fields.erledigt && isOverdue(note.fields.faelligkeitsdatum);
  const catKey = note.fields.kategorie?.key ?? '';
  const catColor = CATEGORY_COLORS[catKey] ?? 'bg-gray-100 text-gray-600 border-gray-200';

  return (
    <div className={`flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors group ${note.fields.erledigt ? 'opacity-60' : ''}`}>
      {/* Toggle */}
      <button
        onClick={() => onToggle(note)}
        className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
        title={note.fields.erledigt ? 'Als offen markieren' : 'Als erledigt markieren'}
      >
        {note.fields.erledigt
          ? <CheckCircle2 size={18} className="text-green-500" />
          : <Circle size={18} />
        }
      </button>
      {/* Priority dot */}
      {prioConf && (
        <span className={`w-2 h-2 rounded-full shrink-0 ${prioConf.dot}`} title={prioConf.label} />
      )}
      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium truncate ${note.fields.erledigt ? 'line-through text-muted-foreground' : ''}`}>
          {note.fields.titel ?? '(Ohne Titel)'}
        </p>
        {note.fields.inhalt && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{note.fields.inhalt}</p>
        )}
      </div>
      {/* Category */}
      {note.fields.kategorie && (
        <span className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border shrink-0 ${catColor}`}>
          {note.fields.kategorie.label}
        </span>
      )}
      {/* Due date */}
      {note.fields.faelligkeitsdatum && (
        <span className={`hidden sm:flex items-center gap-1 text-xs shrink-0 ${overdue ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>
          <Calendar size={12} />
          {formatDate(note.fields.faelligkeitsdatum)}
        </span>
      )}
      {/* Actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(note)}>
          <Pencil size={13} />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => onDelete(note)}>
          <Trash2 size={13} />
        </Button>
      </div>
    </div>
  );
}

// ---- Note Card (Kanban) ----
function NoteCard({ note, onEdit, onDelete, onToggle }: {
  note: Notizen;
  onEdit: (n: Notizen) => void;
  onDelete: (n: Notizen) => void;
  onToggle: (n: Notizen) => void;
}) {
  const prio = note.fields.prioritaet?.key;
  const prioConf = prio ? PRIORITY_CONFIG[prio] : null;
  const overdue = !note.fields.erledigt && isOverdue(note.fields.faelligkeitsdatum);

  return (
    <div
      className={`rounded-xl border bg-background p-3 shadow-sm hover:shadow-md transition-all cursor-pointer group relative ${
        note.fields.erledigt ? 'opacity-60' : ''
      }`}
      onClick={() => onEdit(note)}
    >
      {/* Top row: toggle + title */}
      <div className="flex items-start gap-2">
        <button
          className="shrink-0 mt-0.5 text-muted-foreground hover:text-primary transition-colors"
          onClick={(e) => { e.stopPropagation(); onToggle(note); }}
          title={note.fields.erledigt ? 'Als offen markieren' : 'Als erledigt markieren'}
        >
          {note.fields.erledigt
            ? <CheckCircle2 size={16} className="text-green-500" />
            : <Circle size={16} />
          }
        </button>
        <p className={`flex-1 min-w-0 text-sm font-semibold leading-snug line-clamp-2 ${
          note.fields.erledigt ? 'line-through text-muted-foreground' : 'text-foreground'
        }`}>
          {note.fields.titel ?? '(Ohne Titel)'}
        </p>
      </div>

      {/* Content preview */}
      {note.fields.inhalt && (
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5 ml-6">
          {note.fields.inhalt}
        </p>
      )}

      {/* Footer */}
      <div className="flex items-center gap-2 mt-2.5 ml-6 flex-wrap">
        {prioConf && (
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium border ${prioConf.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${prioConf.dot}`} />
            {prioConf.label}
          </span>
        )}
        {note.fields.faelligkeitsdatum && (
          <span className={`inline-flex items-center gap-1 text-xs ${overdue ? 'text-red-600 font-semibold' : 'text-muted-foreground'}`}>
            <Calendar size={11} />
            {formatDate(note.fields.faelligkeitsdatum)}
          </span>
        )}
        {note.fields.anhang && (
          <span className="text-xs text-muted-foreground">📎</span>
        )}
      </div>

      {/* Action buttons (hover) */}
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button
          variant="ghost" size="icon" className="h-6 w-6"
          onClick={(e) => { e.stopPropagation(); onEdit(note); }}
        >
          <Pencil size={11} />
        </Button>
        <Button
          variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive"
          onClick={(e) => { e.stopPropagation(); onDelete(note); }}
        >
          <Trash2 size={11} />
        </Button>
      </div>
    </div>
  );
}

// ---- Skeleton / Error ----
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <AlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
