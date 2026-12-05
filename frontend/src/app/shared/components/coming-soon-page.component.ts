import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArrowLeft, Construction, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-coming-soon-page',
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="max-w-3xl mx-auto py-12">
      <div class="bg-white rounded-2xl p-8 shadow-sm ring-1 ring-slate-200/80 text-center space-y-4">
        <div class="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <lucide-icon [img]="ConstructionIcon" class="w-6 h-6" />
        </div>
        <h1 class="text-xl font-bold text-slate-900">{{ title }}</h1>
        <p class="text-sm text-slate-600 max-w-md mx-auto">
          {{ description }}
        </p>
        <div class="pt-2">
          <a
            routerLink="/app/dashboard"
            class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            <lucide-icon [img]="ArrowLeftIcon" class="w-4 h-4" />
            <span>Retour au Dashboard</span>
          </a>
        </div>
      </div>
    </div>
  `,
})
export class ComingSoonPageComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly ConstructionIcon = Construction;
  protected readonly ArrowLeftIcon = ArrowLeft;

  protected readonly title =
    (this.route.snapshot.data['title'] as string | undefined) ?? 'Module en cours de déploiement';
  protected readonly description =
    (this.route.snapshot.data['description'] as string | undefined) ??
    'Les services API correspondants sont prêts ; cet écran sera activé dans le prochain bloc du Sprint 4.';
}
