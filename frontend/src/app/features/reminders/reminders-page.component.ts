import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  LucideAngularModule,
  Mail,
  Paperclip,
  Radar,
  Save,
  Send,
  Sparkles,
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import {
  OverdueScanSummary,
  Reminder,
  ReminderLevel,
  ReminderStatus,
  extractApiErrorMessage,
} from '../../core/models/api.models';
import { NotificationsService } from '../../core/services/notifications.service';
import { RemindersService } from '../../core/services/reminders.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface ReminderDraftEdit {
  subject: string;
  content: string;
}

@Component({
  selector: 'app-reminders-page',
  imports: [RouterLink, FormsModule, DatePipe, LucideAngularModule, StatusBadgeComponent],
  template: `
    <div class="max-w-6xl mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
            Relances Impayés &amp; IA
          </h1>
          <p class="mt-1 text-sm text-slate-500">
            Validation humaine avant envoi · Escalade graduée J+3, J+15 et J+30
            · <span class="money font-medium">{{ totalCount() }}</span> relance{{ totalCount() > 1 ? 's' : '' }}.
          </p>
        </div>

        @if (authService.isAdmin()) {
          <button
            type="button"
            (click)="onRunOverdueScan()"
            [disabled]="scanning()"
            class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
          >
            <lucide-icon [img]="RadarIcon" class="w-4 h-4" [class.animate-spin]="scanning()" />
            <span>{{ scanning() ? 'Analyse des impayés...' : 'Scanner les impayés maintenant' }}</span>
          </button>
        }
      </div>

      @if (scanSummary(); as scan) {
        <div class="rounded-2xl bg-emerald-50/90 p-4 ring-1 ring-emerald-200 flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-900 animate-fade-up">
          <div class="flex items-center gap-2.5">
            <lucide-icon [img]="CheckCircle2Icon" class="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Scan terminé :
              <strong class="money">{{ scan.invoicesMarkedOverdue }}</strong> facture(s) en retard,
              <strong class="money">{{ scan.remindersDrafted }}</strong> brouillon(s) généré(s),
              <strong class="money">{{ scan.quotesMarkedExpired }}</strong> devis expiré(s).
            </span>
          </div>
          <button
            type="button"
            (click)="scanSummary.set(null)"
            class="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      }

      @if (errorMessage()) {
        <div class="flex items-start gap-2.5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
          <lucide-icon [img]="AlertCircleIcon" class="w-4 h-4 mt-0.5 shrink-0" />
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <!-- Filters -->
      <div class="card-fintech rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div class="flex flex-wrap gap-1.5">
          @for (opt of statusOptions; track opt.value) {
            <button
              type="button"
              (click)="selectStatus(opt.value)"
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer"
              [class]="
                selectedStatus() === opt.value
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              "
            >
              {{ opt.label }}
            </button>
          }
        </div>

        <div class="flex flex-wrap gap-1.5">
          @for (lvl of levelOptions; track lvl.value) {
            <button
              type="button"
              (click)="selectLevel(lvl.value)"
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer"
              [class]="
                selectedLevel() === lvl.value
                  ? 'bg-[#0b1120] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              "
            >
              {{ lvl.label }}
            </button>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="space-y-4">
          @for (item of [1, 2]; track item) {
            <div class="card-fintech rounded-2xl p-6 space-y-4">
              <div class="h-5 w-60 rounded skeleton-shimmer"></div>
              <div class="h-10 w-full rounded-xl skeleton-shimmer"></div>
              <div class="h-28 w-full rounded-xl skeleton-shimmer"></div>
            </div>
          }
        </div>
      } @else if (reminders().length === 0) {
        <div class="card-fintech rounded-2xl p-14 text-center">
          <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-500 ring-1 ring-indigo-100 flex items-center justify-center">
            <lucide-icon [img]="BellRingIcon" class="w-6 h-6" />
          </div>
          <h3 class="mt-3 text-sm font-bold text-slate-900">Aucune relance pour ces critères</h3>
          <p class="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Lancez un scan des impayés ou générez une relance depuis le détail d'une facture en retard.
          </p>
        </div>
      } @else {
        <div class="space-y-5">
          @for (rem of reminders(); track rem.id; let idx = $index) {
            <article
              class="card-fintech rounded-2xl overflow-hidden animate-fade-up"
              [style.animation-delay.ms]="idx * 60"
            >
              <!-- Visual Escalation Bar (J+3 → J+15 → J+30) -->
              <div class="bg-slate-50/90 px-6 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-2 text-[11px] font-semibold">
                  <span
                    class="rounded-full px-2.5 py-0.5 transition-colors"
                    [class]="
                      rem.level === 'Friendly'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70'
                    "
                  >
                    1. Amiable (J+3)
                  </span>
                  <span class="text-slate-300">→</span>
                  <span
                    class="rounded-full px-2.5 py-0.5 transition-colors"
                    [class]="
                      rem.level === 'Formal'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : rem.level === 'FinalNotice'
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70'
                          : 'bg-slate-100 text-slate-400'
                    "
                  >
                    2. Formelle (J+15)
                  </span>
                  <span class="text-slate-300">→</span>
                  <span
                    class="rounded-full px-2.5 py-0.5 transition-colors"
                    [class]="
                      rem.level === 'FinalNotice'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-400'
                    "
                  >
                    3. Mise en demeure (J+30)
                  </span>
                </div>

                <div class="flex items-center gap-2">
                  <app-status-badge kind="reminderStatus" [value]="rem.status" />
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset"
                    [class]="
                      rem.isAiGenerated
                        ? 'bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-500/20 dark:to-indigo-500/20 text-violet-700 dark:text-violet-300 ring-violet-200 dark:ring-violet-500/35'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 ring-slate-200 dark:ring-slate-700'
                    "
                  >
                    <lucide-icon [img]="rem.isAiGenerated ? SparklesIcon : FileTextIcon" class="w-3 h-3" />
                    <span>{{ rem.isAiGenerated ? 'Assisté par IA' : 'Modèle gradué' }}</span>
                  </span>
                </div>
              </div>

              <!-- Email-Style Metadata Header -->
              <div class="p-6 space-y-4">
                <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-xl bg-slate-50/70 p-4 ring-1 ring-slate-200/70">
                  <div class="space-y-1.5 text-xs">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Destinataire</span>
                      <span class="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <lucide-icon [img]="MailIcon" class="w-3.5 h-3.5 text-indigo-500" />
                        <span>{{ rem.clientName }} &lt;{{ rem.recipientEmail }}&gt;</span>
                      </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Document</span>
                      <a
                        [routerLink]="['/app/invoices', rem.invoiceId]"
                        class="font-mono font-bold text-indigo-700 hover:underline"
                      >
                        {{ rem.invoiceNumber }}
                      </a>
                      <span class="rounded-md bg-rose-100 px-2 py-0.5 font-bold text-rose-700 money">
                        Retard J+{{ rem.daysOverdue }}
                      </span>
                      <span class="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 ring-1 ring-slate-200">
                        <lucide-icon [img]="PaperclipIcon" class="w-3 h-3 text-slate-400" />
                        <span>{{ rem.invoiceNumber }}.pdf</span>
                      </span>
                    </div>
                  </div>

                  <div class="text-xs text-slate-500 shrink-0 money">
                    @if (rem.sentAt) {
                      <span class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 font-semibold ring-1 ring-emerald-200/70">
                        <lucide-icon [img]="CheckCircle2Icon" class="w-3.5 h-3.5" />
                        <span>Envoyée le {{ rem.sentAt | date: 'dd/MM/yyyy HH:mm' }}</span>
                      </span>
                    } @else {
                      <span>Générée le {{ rem.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span>
                    }
                  </div>
                </div>

                @if (rem.errorMessage) {
                  <div class="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-rose-200">
                    Dernière erreur d'envoi : {{ rem.errorMessage }}
                  </div>
                }

                <!-- Editable Email Composer or Read-Only Sent View -->
                @if (rem.status !== 'Sent') {
                  <div class="space-y-3">
                    <div>
                      <label class="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Objet de l'e-mail
                      </label>
                      <input
                        type="text"
                        [ngModel]="getDraft(rem).subject"
                        (ngModelChange)="updateDraft(rem.id, 'subject', $event)"
                        class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/40 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                      />
                    </div>
                    <div>
                      <label class="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Corps du message (modifiable avant validation)
                      </label>
                      <textarea
                        rows="6"
                        [ngModel]="getDraft(rem).content"
                        (ngModelChange)="updateDraft(rem.id, 'content', $event)"
                        class="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50/40 px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 transition-all"
                      ></textarea>
                    </div>

                    <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        (click)="onSaveDraft(rem)"
                        [disabled]="busyId() === rem.id"
                        class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        <lucide-icon [img]="SaveIcon" class="w-3.5 h-3.5" />
                        <span>Enregistrer le texte</span>
                      </button>
                      <button
                        type="button"
                        (click)="onValidateAndSend(rem)"
                        [disabled]="busyId() === rem.id"
                        class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                      >
                        <lucide-icon [img]="SendIcon" class="w-3.5 h-3.5" />
                        <span>
                          {{ busyId() === rem.id ? 'Envoi en cours...' : 'Valider & Envoyer (+ PDF joint)' }}
                        </span>
                      </button>
                    </div>
                  </div>
                } @else {
                  <div class="rounded-xl bg-white p-4 ring-1 ring-slate-200/80 space-y-2">
                    <p class="text-sm font-bold text-slate-900">{{ rem.subject }}</p>
                    <p class="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {{ rem.generatedContent }}
                    </p>
                  </div>
                }
              </div>
            </article>
          }
        </div>

        @if (totalPages() > 1) {
          <div class="flex items-center justify-between text-xs text-slate-600">
            <span class="money">Page {{ page() }} sur {{ totalPages() }} · {{ totalCount() }} relances</span>
            <div class="flex items-center gap-2">
              <button
                type="button"
                [disabled]="page() <= 1"
                (click)="goToPage(page() - 1)"
                class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <lucide-icon [img]="ChevronLeftIcon" class="w-3.5 h-3.5" />
                <span>Précédent</span>
              </button>
              <button
                type="button"
                [disabled]="page() >= totalPages()"
                (click)="goToPage(page() + 1)"
                class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>Suivant</span>
                <lucide-icon [img]="ChevronRightIcon" class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class RemindersPageComponent implements OnInit {
  protected readonly authService = inject(AuthService);
  private readonly remindersService = inject(RemindersService);
  private readonly notifications = inject(NotificationsService);

  protected readonly RadarIcon = Radar;
  protected readonly BellRingIcon = BellRing;
  protected readonly SparklesIcon = Sparkles;
  protected readonly FileTextIcon = FileText;
  protected readonly MailIcon = Mail;
  protected readonly PaperclipIcon = Paperclip;
  protected readonly SaveIcon = Save;
  protected readonly SendIcon = Send;
  protected readonly CheckCircle2Icon = CheckCircle2;
  protected readonly AlertCircleIcon = AlertCircle;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  protected readonly statusOptions: { label: string; value: ReminderStatus | '' }[] = [
    { label: 'Toutes', value: '' },
    { label: 'À valider', value: 'Draft' },
    { label: 'Envoyées', value: 'Sent' },
    { label: 'Échecs', value: 'Failed' },
  ];

  protected readonly levelOptions: { label: string; value: ReminderLevel | '' }[] = [
    { label: 'Tous niveaux', value: '' },
    { label: 'J+3 Amiable', value: 'Friendly' },
    { label: 'J+15 Formelle', value: 'Formal' },
    { label: 'J+30 Mise en demeure', value: 'FinalNotice' },
  ];

  protected readonly reminders = signal<Reminder[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly selectedStatus = signal<ReminderStatus | ''>('');
  protected readonly selectedLevel = signal<ReminderLevel | ''>('');
  protected readonly loading = signal(false);
  protected readonly scanning = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly scanSummary = signal<OverdueScanSummary | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  private readonly drafts = new Map<string, ReminderDraftEdit>();

  ngOnInit(): void {
    this.loadReminders();
  }

  protected selectStatus(status: ReminderStatus | ''): void {
    this.selectedStatus.set(status);
    this.page.set(1);
    this.loadReminders();
  }

  protected selectLevel(level: ReminderLevel | ''): void {
    this.selectedLevel.set(level);
    this.page.set(1);
    this.loadReminders();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages()) return;
    this.page.set(target);
    this.loadReminders();
  }

  protected loadReminders(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.remindersService
      .getAll({
        status: this.selectedStatus(),
        level: this.selectedLevel(),
        page: this.page(),
        pageSize: 15,
      })
      .subscribe({
        next: (res) => {
          this.reminders.set(res.items);
          this.totalCount.set(res.totalCount);
          this.totalPages.set(Math.max(1, res.totalPages));
          for (const rem of res.items) {
            this.drafts.set(rem.id, {
              subject: rem.subject,
              content: rem.generatedContent,
            });
          }
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
  }

  protected getDraft(rem: Reminder): ReminderDraftEdit {
    return (
      this.drafts.get(rem.id) ?? {
        subject: rem.subject,
        content: rem.generatedContent,
      }
    );
  }

  protected updateDraft(id: string, field: keyof ReminderDraftEdit, value: string): void {
    const existing = this.drafts.get(id) ?? { subject: '', content: '' };
    this.drafts.set(id, { ...existing, [field]: value });
  }

  protected onRunOverdueScan(): void {
    this.scanning.set(true);
    this.errorMessage.set(null);

    this.remindersService.runOverdueScan().subscribe({
      next: (summary) => {
        this.scanning.set(false);
        this.scanSummary.set(summary);
        this.loadReminders();
      },
      error: (err) => {
        this.scanning.set(false);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onSaveDraft(rem: Reminder): void {
    const draft = this.getDraft(rem);
    this.busyId.set(rem.id);
    this.errorMessage.set(null);

    this.remindersService.update(rem.id, draft.subject.trim(), draft.content.trim()).subscribe({
      next: (updated) => {
        this.replaceReminder(updated);
        this.busyId.set(null);
        this.notifications.notifyLocal(
          'Brouillon mis à jour',
          `Le texte de relance pour ${updated.invoiceNumber} a été sauvegardé.`,
        );
      },
      error: (err) => {
        this.busyId.set(null);
        this.errorMessage.set(extractApiErrorMessage(err));
      },
    });
  }

  protected onValidateAndSend(rem: Reminder): void {
    const draft = this.getDraft(rem);
    const isDirty =
      draft.subject.trim() !== rem.subject || draft.content.trim() !== rem.generatedContent;

    this.busyId.set(rem.id);
    this.errorMessage.set(null);

    const sendNow = () => {
      this.remindersService.send(rem.id).subscribe({
        next: (sent) => {
          this.replaceReminder(sent);
          this.busyId.set(null);
          this.notifications.notifyLocal(
            'Relance envoyée avec PDF',
            `E-mail transmis à ${sent.recipientEmail} (visible dans Mailpit).`,
            'QuoteAccepted',
          );
        },
        error: (err) => {
          this.busyId.set(null);
          this.errorMessage.set(extractApiErrorMessage(err));
          this.loadReminders();
        },
      });
    };

    if (isDirty) {
      this.remindersService.update(rem.id, draft.subject.trim(), draft.content.trim()).subscribe({
        next: () => sendNow(),
        error: (err) => {
          this.busyId.set(null);
          this.errorMessage.set(extractApiErrorMessage(err));
        },
      });
    } else {
      sendNow();
    }
  }

  private replaceReminder(updated: Reminder): void {
    this.reminders.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
    this.drafts.set(updated.id, {
      subject: updated.subject,
      content: updated.generatedContent,
    });
  }
}
